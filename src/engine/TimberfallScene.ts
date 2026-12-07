import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import {
  BEAVER_CREW_COST,
  CHARACTERS,
  CHARACTER_MAP,
  CREW_UPGRADE_MAP,
  getUpgradeCost,
  getZoneUnlockCost,
  SAVE_KEY,
  SAWMILL_UPGRADE_MAP,
  SKILL_MAP,
  TOOL_MAP,
  TOTAL_ZONES,
  TREE_KIND_META,
  UPGRADE_MAP,
  xpNeededForLevel,
} from '../data/gameData';
import {
  CharacterId,
  CrewUpgradeId,
  GameStatsSnapshot,
  LoggingContractSnapshot,
  PovMode,
  RelicInstance,
  SawmillUpgradeId,
  TargetTreeInfo,
  ToastItem,
  ToolId,
  TreeKind,
  UpgradeId,
} from '../types/game';
import { BeaverCrew, CrewState } from './BeaverCrew';
import { getDifficultyProfile } from './difficultyCurve';
import { GrizzlyHazard } from './wildlifeHazard';
import {
  ForestField,
  generateRelics,
  getVisibleZones,
  getZoneBounds,
  RIVER_HALF_WIDTH,
  SAWMILL_INTERACT_RADIUS,
  SAWMILL_POS,
  ZoneForestData,
} from './forestField';
import { buildForestEnvironment, ForestEnvironmentProps, LumberjackRig } from './lumberProps';
import {
  createForestGrassTexture,
  createPineBarkTexture,
  createPineNeedleTexture,
  createRiverWaterTexture,
} from './proceduralTextures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface SaveState {
  version: number;
  cash: number;
  totalEarned: number;
  totalLogsDelivered: number;
  carriedLogs: number;
  currentZone: number;
  pendingZoneUnlock: boolean;
  allZonesCleared: boolean;
  level: number;
  xp: number;
  skillPoints: number;
  characterId?: CharacterId;
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  sawmillUpgrades?: Record<SawmillUpgradeId, number>;
  hasBeaverCrew: boolean;
  crewUpgrades: Record<CrewUpgradeId, number>;
  crewCycles: number;
  crewState: CrewState;
  crewCarryLogs: number;
  crewTripsInCycle: number;
  crewCarriedInCycle: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  revealedRelicIds: string[];
  bestDominoChain: number;
  zoneHp: Record<number, number[]>;
}

interface FallingTreeAnim {
  x: number;
  z: number;
  scale: number;
  treeKind: TreeKind;
  dirX: number;
  dirZ: number;
  progress: number;
  logsYield: number;
  valueMult: number;
}

interface RiverLogjam {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
}

interface ActiveContractState extends LoggingContractSnapshot {
  kind: 'fell' | 'deliver' | 'toss';
}

interface TimberLog {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  valueMult: number;
  dominoMult: number;
  pickupCooldown: number;
  fromFallenTree: boolean;
}

interface ChipParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface RenderedZoneSlot {
  trunkMesh: THREE.InstancedMesh;
  crownMesh: THREE.InstancedMesh;
}

function disposeObjectTree(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      if (obj.geometry) geos.add(obj.geometry);
      if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
      else if (obj.material) mats.add(obj.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export class TimberfallScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private animFrameId = 0;
  private clock = new THREE.Clock();

  private readonly isTouchDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      ('ontouchstart' in window && window.innerWidth < 1024));
  private readonly isLowPowerMobile =
    typeof window !== 'undefined' && (window.innerWidth < 768 || this.isTouchDevice);

  // World & Data
  private field: ForestField;
  private currentZone = 1;
  private pendingZoneUnlock = false;
  private allZonesCleared = false;
  private relics: RelicInstance[] = [];
  private relicMeshes = new Map<string, { group: THREE.Group; beacon: THREE.Mesh }>();
  private envProps!: ForestEnvironmentProps;
  private boundaryGroup = new THREE.Group();
  private groundMesh!: THREE.Mesh;
  private riverMesh!: THREE.Mesh;
  private riverMat!: THREE.MeshPhongMaterial | THREE.MeshLambertMaterial;
  private riverTex!: THREE.CanvasTexture;
  private barkTex!: THREE.CanvasTexture;
  private needleTex!: THREE.CanvasTexture;
  private grassTex!: THREE.CanvasTexture;
  private skyMesh!: THREE.Mesh;
  private sunLight!: THREE.DirectionalLight;

  // Shared tree assets + 3-zone render window
  private trunkGeo!: THREE.BufferGeometry;
  private crownGeo!: THREE.BufferGeometry;
  private trunkMat!: THREE.MeshLambertMaterial;
  private crownMat!: THREE.MeshLambertMaterial;
  private renderedZones = new Map<number, RenderedZoneSlot>();
  private windUniforms = { uTime: { value: 0 } };
  private dummy = new THREE.Object3D();

  // Falling trees & River Logs
  private fallingTrees: FallingTreeAnim[] = [];
  private fallingTrunkMesh!: THREE.InstancedMesh;
  private fallingCrownMesh!: THREE.InstancedMesh;
  private dangerZoneMesh!: THREE.InstancedMesh;
  private readonly MAX_FALLING = 48;

  private logs: TimberLog[] = [];
  private logMesh!: THREE.InstancedMesh;
  private readonly MAX_LOGS = 120;

  // Particles
  private particles: ChipParticle[] = [];
  private particleCount = 0;
  private particleMesh!: THREE.InstancedMesh;
  private readonly MAX_PARTICLES = 180;

  // Scratch vectors
  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _desiredLook = new THREE.Vector3();
  private readonly _pColor = new THREE.Color();

  // Player, Crew, Bear & Camera
  private playerRig = new LumberjackRig();
  private crew = new BeaverCrew();
  private bear = new GrizzlyHazard();
  private bearAnnounced = false;
  private povMode: PovMode = 'third';
  private playerPos = new THREE.Vector3(-8.5, 0, 6);
  private camYaw = Math.PI * 0.15;
  private camPitch = -0.24;
  private playerYaw = Math.PI * 0.15;
  private camPosSmooth = new THREE.Vector3(-8.5, 5.0, 14);
  private camLookSmooth = new THREE.Vector3(-8.5, 1.0, 6);

  // Inputs & Lifecycle
  private keys = new Set<string>();
  private pointerLocked = false;
  private touchPlayActive = false;
  private modalOpen = false;
  private contextLost = false;
  private isChoppingInput = false;
  private autoChop = false;
  private dragOrbitActive = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchBoost = false;
  private touchChopping = false;
  private verticalVel = 0;
  private grounded = true;
  private isMovingNow = false;
  private isBoostingNow = false;
  private isChoppingNow = false;
  private hasInteracted = false;

  // Economy & Progression
  private cash = 0;
  private totalEarned = 0;
  private totalLogsDelivered = 0;
  private carriedLogs = 0;
  private level = 1;
  private xp = 0;
  private skillPoints = 0;
  private characterId: CharacterId = 'classic_logger';
  private equippedTool: ToolId = 'hatchet';
  private unlockedTools: Set<ToolId> = new Set(['hatchet']);
  private upgrades: Record<UpgradeId, number> = {
    edge: 0,
    reach: 0,
    carry: 0,
    bounty: 0,
    boots: 0,
  };
  private sawmillUpgrades: Record<SawmillUpgradeId, number> = {
    sorterChute: 0,
    dryingKiln: 0,
    millWagon: 0,
  };
  private hasBeaverCrew = false;
  private crewUpgrades: Record<CrewUpgradeId, number> = {
    crewSpeed: 0,
    crewStrength: 0,
    crewBonus: 0,
  };
  private skills: Record<string, number> = {};
  private foundRelicIds = new Set<string>();

  // Timers & Combos
  private surgeActive = 0;
  private surgeCooldown = 0;
  private stunnedTimer = 0;
  private feverMult = 1.0;
  private feverTimer = 0;
  private sessionPlaySeconds = 0;
  private logjamSpawnTimer = 45;
  private logjams: RiverLogjam[] = [];
  private logjamGroup = new THREE.Group();
  private targetLockRing!: THREE.Mesh;
  private currentTargetTree: TargetTreeInfo | null = null;
  private activeContract: ActiveContractState | null = null;
  private contractCooldown = 3.0;
  private contractCounter = 0;
  private coopAccum = 0;
  private dominoCombo = 0;
  private dominoTimer = 0;
  private bestDominoChain = 1;
  private lastShadowX = Number.NaN;
  private lastShadowZ = Number.NaN;
  private saveTimer = 0;
  private uiSyncTimer = 0;
  private relicCheckTimer = 0;
  private mobileFrameAccum = 0;
  private clearedPctCache = 0;
  private lastEmittedActive = false;
  private lastQuotaToastAt = 0;
  private resizeObserver: ResizeObserver | null = null;

  private readonly _rigOpts = {
    speedNorm: 0,
    isChopping: false,
    carriedLogs: 0,
    reachRadius: 2.3,
    surgeActive: false,
    firstPerson: false,
    stunned: false,
  };

  private readonly _crewOpts = {
    enabled: false,
    speed: 6.5,
    perTripLogs: 1,
    findNearestFallenLog: (bx: number, bz: number) => {
      let best: { x: number; z: number } | null = null;
      let bestD = Infinity;
      for (let i = 0; i < this.logs.length; i++) {
        const l = this.logs[i];
        if (
          !l.active ||
          !l.fromFallenTree ||
          Math.abs(l.x) <= RIVER_HALF_WIDTH ||
          l.y > 0.45 ||
          l.z >= SAWMILL_POS.z - 2.5
        ) {
          continue;
        }
        const d = Math.hypot(l.x - bx, l.z - bz);
        if (d < bestD) {
          bestD = d;
          best = { x: l.x, z: l.z };
        }
      }
      return best;
    },
    onPickupFallenLog: (tx: number, tz: number, req: number) => {
      let picked = 0;
      for (let i = 0; i < this.logs.length && picked < req; i++) {
        const l = this.logs[i];
        if (
          !l.active ||
          !l.fromFallenTree ||
          Math.abs(l.x) <= RIVER_HALF_WIDTH ||
          l.y > 0.45 ||
          l.z >= SAWMILL_POS.z - 2.5
        ) {
          continue;
        }
        if (Math.hypot(l.x - tx, l.z - tz) <= 4.2) {
          l.active = false;
          picked++;
        }
      }
      return picked;
    },
    onDeliverToMill: (logs: number) => {
      const earned = logs * this.getEffectiveLogValue() * this.feverMult;
      this.cash += earned;
      this.totalEarned += earned;
      this.totalLogsDelivered += logs;
      this.advanceContract('deliver', logs);
      this.grantXp(logs * 4.5);
      soundEngine.playSawmillCash();
      this.checkZoneCompletion();
    },
    onCycleBonus: () => {
      const bonus = 25 + (this.crewUpgrades.crewBonus || 0) * 18;
      this.cash += bonus;
      this.totalEarned += bonus;
      this.grantXp(16);
      soundEngine.playRelic();
      this.onToast({
        title: 'Beaver Dam Bonus!',
        subtitle: `2-trip timber haul complete • +$${bonus}`,
        tone: 'cyan',
      });
      this.checkZoneCompletion();
    },
  };

  private onStatsUpdate: (stats: GameStatsSnapshot) => void;
  private onToast: (toast: Omit<ToastItem, 'id'>) => void;
  private onOpenModal: (modal: 'shop' | 'journal' | null) => void;
  private onToggleMute?: () => void;
  private onContextLostChange?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onStatsUpdate: (stats: GameStatsSnapshot) => void;
      onToast: (toast: Omit<ToastItem, 'id'>) => void;
      onOpenModal: (modal: 'shop' | 'journal' | null) => void;
      onToggleMute?: () => void;
      onContextLostChange?: (lost: boolean) => void;
    },
  ) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onToast = callbacks.onToast;
    this.onOpenModal = callbacks.onOpenModal;
    this.onToggleMute = callbacks.onToggleMute;
    this.onContextLostChange = callbacks.onContextLostChange;

    const saved = this.loadSave();
    let revealedIds: string[] = [];
    if (saved) {
      this.cash = saved.cash;
      this.totalEarned = saved.totalEarned;
      this.totalLogsDelivered = saved.totalLogsDelivered;
      this.carriedLogs = saved.carriedLogs;
      this.currentZone = saved.currentZone;
      this.pendingZoneUnlock = saved.pendingZoneUnlock;
      this.allZonesCleared = saved.allZonesCleared;
      this.level = saved.level;
      this.xp = saved.xp;
      this.skillPoints = saved.skillPoints;
      this.equippedTool = saved.equippedTool;
      this.unlockedTools = new Set(saved.unlockedTools);
      this.upgrades = saved.upgrades;
      if (saved.sawmillUpgrades) this.sawmillUpgrades = saved.sawmillUpgrades;
      this.hasBeaverCrew = saved.hasBeaverCrew;
      this.crewUpgrades = saved.crewUpgrades;
      this.crew.restoreState(
        saved.crewState,
        saved.crewCarryLogs,
        saved.crewTripsInCycle,
        saved.crewCycles,
        saved.crewCarriedInCycle,
      );
      this.skills = saved.skills;
      this.characterId = saved.characterId ?? 'classic_logger';
      this.foundRelicIds = new Set(saved.foundRelicIds);
      revealedIds = saved.revealedRelicIds;
      this.bestDominoChain = saved.bestDominoChain;
      this.field = new ForestField(saved.zoneHp);
    } else {
      this.field = new ForestField();
    }

    this.relics = generateRelics(Array.from(this.foundRelicIds), revealedIds, this.field);
    this.clearedPctCache = this.field.getZoneClearedPct(this.currentZone);

    const w = container.clientWidth || window.innerWidth || 360;
    const h = container.clientHeight || window.innerHeight || 640;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isLowPowerMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.isLowPowerMobile ? 1.15 : 1.5),
    );
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.0034);

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.2, 560);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.buildSkyLightsGroundAndRiver();
    this.envProps = buildForestEnvironment(this.scene);
    this.initTreeAndLogAssets();
    this.clearCompletedZonesUpTo(this.allZonesCleared ? TOTAL_ZONES : this.currentZone - 1);
    this.syncRenderedZones();
    this.rebuildZoneMarkers();
    this.buildRelicMeshes();
    this.buildParticlePool();

    this.playerRig.setCharacter(this.characterId);
    this.playerRig.setTool(this.equippedTool);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);
    this.scene.add(this.crew.root);
    this.scene.add(this.bear.root);
    this.scene.add(this.logjamGroup);
    this.scene.add(this.boundaryGroup);

    const lockGeo = new THREE.RingGeometry(0.75, 0.96, 28);
    lockGeo.rotateX(-Math.PI / 2);
    this.targetLockRing = new THREE.Mesh(
      lockGeo,
      new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetLockRing.position.y = 0.08;
    this.targetLockRing.visible = false;
    this.scene.add(this.targetLockRing);

    this.envProps.updateYardTier(
      this.sawmillUpgrades.sorterChute,
      this.sawmillUpgrades.dryingKiln,
      this.sawmillUpgrades.millWagon,
    );
    this.bear.reset(getZoneBounds(this.currentZone).outerRadius);
    this.rollNewContract();

    this.bindEvents();
    this.checkZoneCompletion();
    this.emitStats();
    this.animate();
  }

  private sanitizeFinite(val: unknown, fallback: number, min = 0, max = 1e12): number {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
  }

  private loadSave(): SaveState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Record<string, unknown>;
      if (!p || typeof p !== 'object' || Array.isArray(p)) return null;

      const equippedTool: ToolId =
        typeof p.equippedTool === 'string' &&
        Object.prototype.hasOwnProperty.call(TOOL_MAP, p.equippedTool)
          ? (p.equippedTool as ToolId)
          : 'hatchet';

      const unlockedSet = new Set<ToolId>(['hatchet', equippedTool]);
      if (Array.isArray(p.unlockedTools)) {
        for (const t of p.unlockedTools) {
          if (typeof t === 'string' && Object.prototype.hasOwnProperty.call(TOOL_MAP, t)) {
            unlockedSet.add(t as ToolId);
          }
        }
      }

      const upgrades: Record<UpgradeId, number> = {
        edge: 0,
        reach: 0,
        carry: 0,
        bounty: 0,
        boots: 0,
      };
      if (p.upgrades && typeof p.upgrades === 'object') {
        const rawU = p.upgrades as Record<string, unknown>;
        for (const id of Object.keys(upgrades) as UpgradeId[]) {
          upgrades[id] = Math.floor(this.sanitizeFinite(rawU[id], 0, 0, UPGRADE_MAP[id].maxLevel));
        }
      }

      const sawmillUpgrades: Record<SawmillUpgradeId, number> = {
        sorterChute: 0,
        dryingKiln: 0,
        millWagon: 0,
      };
      if (p.sawmillUpgrades && typeof p.sawmillUpgrades === 'object') {
        const rawM = p.sawmillUpgrades as Record<string, unknown>;
        for (const id of Object.keys(sawmillUpgrades) as SawmillUpgradeId[]) {
          sawmillUpgrades[id] = Math.floor(
            this.sanitizeFinite(rawM[id], 0, 0, SAWMILL_UPGRADE_MAP[id].maxLevel),
          );
        }
      }

      const crewUpgrades: Record<CrewUpgradeId, number> = {
        crewSpeed: 0,
        crewStrength: 0,
        crewBonus: 0,
      };
      if (p.crewUpgrades && typeof p.crewUpgrades === 'object') {
        const rawC = p.crewUpgrades as Record<string, unknown>;
        for (const id of Object.keys(crewUpgrades) as CrewUpgradeId[]) {
          crewUpgrades[id] = Math.floor(
            this.sanitizeFinite(rawC[id], 0, 0, CREW_UPGRADE_MAP[id].maxLevel),
          );
        }
      }

      const skills: Record<string, number> = {};
      if (p.skills && typeof p.skills === 'object') {
        const rawS = p.skills as Record<string, unknown>;
        for (const id of Object.keys(SKILL_MAP)) {
          if (Object.prototype.hasOwnProperty.call(rawS, id)) {
            const rank = Math.floor(this.sanitizeFinite(rawS[id], 0, 0, SKILL_MAP[id].maxRank));
            if (rank > 0) skills[id] = rank;
          }
        }
      }

      const zoneHp: Record<number, number[]> = {};
      if (p.zoneHp && typeof p.zoneHp === 'object') {
        const rawZ = p.zoneHp as Record<string, unknown>;
        for (let z = 1; z <= TOTAL_ZONES; z++) {
          const arr = rawZ[String(z)];
          if (Array.isArray(arr)) zoneHp[z] = arr.map((v) => this.sanitizeFinite(v, 0, 0, 1e6));
        }
      }

      const crewState: CrewState =
        p.crewState === 'to_fallen_log' || p.crewState === 'to_mill' || p.crewState === 'sorting_bonus'
          ? p.crewState
          : 'idle';

      return {
        version: 1,
        cash: this.sanitizeFinite(p.cash, 0),
        totalEarned: this.sanitizeFinite(p.totalEarned, 0),
        totalLogsDelivered: Math.floor(this.sanitizeFinite(p.totalLogsDelivered, 0)),
        carriedLogs: Math.floor(this.sanitizeFinite(p.carriedLogs, 0)),
        currentZone: Math.floor(this.sanitizeFinite(p.currentZone, 1, 1, TOTAL_ZONES)),
        pendingZoneUnlock: Boolean(p.pendingZoneUnlock),
        allZonesCleared: Boolean(p.allZonesCleared),
        level: Math.floor(this.sanitizeFinite(p.level, 1, 1, 500)),
        xp: this.sanitizeFinite(p.xp, 0),
        skillPoints: Math.floor(this.sanitizeFinite(p.skillPoints, 0)),
        characterId:
          typeof p.characterId === 'string' &&
          Object.prototype.hasOwnProperty.call(CHARACTER_MAP, p.characterId)
            ? (p.characterId as CharacterId)
            : 'classic_logger',
        equippedTool,
        unlockedTools: Array.from(unlockedSet),
        upgrades,
        sawmillUpgrades,
        hasBeaverCrew: Boolean(p.hasBeaverCrew),
        crewUpgrades,
        crewCycles: Math.floor(this.sanitizeFinite(p.crewCycles, 0)),
        crewState,
        crewCarryLogs: Math.floor(this.sanitizeFinite(p.crewCarryLogs, 0)),
        crewTripsInCycle: Math.floor(this.sanitizeFinite(p.crewTripsInCycle, 0, 0, 2)),
        crewCarriedInCycle: Math.floor(this.sanitizeFinite(p.crewCarriedInCycle, 0)),
        skills,
        foundRelicIds: Array.isArray(p.foundRelicIds)
          ? p.foundRelicIds.filter((x): x is string => typeof x === 'string')
          : [],
        revealedRelicIds: Array.isArray(p.revealedRelicIds)
          ? p.revealedRelicIds.filter((x): x is string => typeof x === 'string')
          : [],
        bestDominoChain: Math.floor(this.sanitizeFinite(p.bestDominoChain, 1, 1, 99)),
        zoneHp,
      };
    } catch {
      return null;
    }
  }

  public saveGame() {
    this.hasInteracted = true;
    try {
      const zoneHp: Record<number, number[]> = {};
      for (const [z, data] of this.field.zones.entries()) {
        const arr = new Array<number>(data.hp.length);
        for (let i = 0; i < data.hp.length; i++) arr[i] = Math.round(data.hp[i] * 1000) / 1000;
        zoneHp[z] = arr;
      }
      const state: SaveState = {
        version: 1,
        cash: Math.round(this.cash * 100) / 100,
        totalEarned: Math.round(this.totalEarned * 100) / 100,
        totalLogsDelivered: this.totalLogsDelivered,
        carriedLogs: this.carriedLogs,
        currentZone: this.currentZone,
        pendingZoneUnlock: this.pendingZoneUnlock,
        allZonesCleared: this.allZonesCleared,
        level: this.level,
        xp: Math.round(this.xp * 100) / 100,
        skillPoints: this.skillPoints,
        characterId: this.characterId,
        equippedTool: this.equippedTool,
        unlockedTools: Array.from(this.unlockedTools),
        upgrades: { ...this.upgrades },
        sawmillUpgrades: { ...this.sawmillUpgrades },
        hasBeaverCrew: this.hasBeaverCrew,
        crewUpgrades: { ...this.crewUpgrades },
        crewCycles: this.crew.cyclesCompleted,
        crewState: this.crew.state,
        crewCarryLogs: this.crew.carryLogs,
        crewTripsInCycle: this.crew.tripsInCycle,
        crewCarriedInCycle: this.crew.getCarriedInCycle(),
        skills: { ...this.skills },
        foundRelicIds: Array.from(this.foundRelicIds),
        revealedRelicIds: this.relics
          .filter((r) => r.revealed && !r.collected)
          .map((r) => r.def.id),
        bestDominoChain: this.bestDominoChain,
        zoneHp,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      const now = performance.now();
      if (now - this.lastQuotaToastAt > 30000) {
        this.lastQuotaToastAt = now;
        this.onToast({
          title: 'Auto-Save Skipped',
          subtitle: 'Browser storage is full or restricted.',
          tone: 'rose',
        });
      }
    }
  }

  public resetSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.cash = 0;
    this.totalEarned = 0;
    this.totalLogsDelivered = 0;
    this.carriedLogs = 0;
    this.currentZone = 1;
    this.pendingZoneUnlock = false;
    this.allZonesCleared = false;
    this.level = 1;
    this.xp = 0;
    this.skillPoints = 0;
    this.equippedTool = 'hatchet';
    this.unlockedTools = new Set(['hatchet']);
    this.upgrades = { edge: 0, reach: 0, carry: 0, bounty: 0, boots: 0 };
    this.sawmillUpgrades = { sorterChute: 0, dryingKiln: 0, millWagon: 0 };
    this.envProps?.updateYardTier(0, 0, 0);
    this.hasBeaverCrew = false;
    this.crewUpgrades = { crewSpeed: 0, crewStrength: 0, crewBonus: 0 };
    this.crew.reset();
    this.bear.reset(getZoneBounds(1).outerRadius);
    this.bearAnnounced = false;
    this.clearAllLogjams();
    this.skills = {};
    this.foundRelicIds.clear();
    this.surgeActive = 0;
    this.surgeCooldown = 0;
    this.stunnedTimer = 0;
    this.feverMult = 1.0;
    this.feverTimer = 0;
    this.sessionPlaySeconds = 0;
    this.logjamSpawnTimer = 45;
    this.rollNewContract();
    this.coopAccum = 0;
    this.dominoCombo = 0;
    this.dominoTimer = 0;
    this.bestDominoChain = 1;
    this.keys.clear();
    this.isChoppingInput = false;
    this.autoChop = false;
    this.dragOrbitActive = false;
    this.isChoppingNow = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchBoost = false;
    this.touchChopping = false;
    this.hasInteracted = true;
    this.fallingTrees.length = 0;
    for (const l of this.logs) l.active = false;
    this.particleCount = 0;
    if (this.particleMesh) this.particleMesh.count = 0;

    this.field = new ForestField();
    this.relics = generateRelics([], [], this.field);
    this.clearedPctCache = 0;

    this.playerPos.set(-8.5, 0, 6);
    this.playerYaw = Math.PI * 0.15;
    this.camYaw = Math.PI * 0.15;
    this.camPitch = -0.24;
    this.camPosSmooth.set(-8.5, 5.0, 14);
    this.camLookSmooth.set(-8.5, 1.0, 6);

    this.playerRig.setTool(this.equippedTool);
    for (const { group, beacon } of this.relicMeshes.values()) {
      this.scene.remove(group, beacon);
      disposeObjectTree(group);
      disposeObjectTree(beacon);
    }
    this.relicMeshes.clear();
    this.buildRelicMeshes();

    for (const slot of this.renderedZones.values()) {
      this.scene.remove(slot.trunkMesh, slot.crownMesh);
      slot.trunkMesh.dispose();
      slot.crownMesh.dispose();
    }
    this.renderedZones.clear();
    this.syncRenderedZones();
    this.rebuildZoneMarkers();

    this.emitStats();
    this.onToast({
      title: 'Fresh Pine Valley',
      subtitle: 'Aim your chop toward neighboring trees for domino combos!',
      tone: 'amber',
    });
  }

  private buildSkyLightsGroundAndRiver() {
    const sunDir = new THREE.Vector3(52, 48, 36).normalize();
    const skyGeo = new THREE.SphereGeometry(360, 28, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sunDir: { value: sunDir } },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 sunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 horizon = vec3(0.76, 0.90, 0.98);
          vec3 zenith = vec3(0.14, 0.44, 0.78);
          vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.72, h));
          float sun = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.92, 0.74) * pow(sun, 42.0) * 0.6;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.999, sun) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    this.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x14532d, 1.15));

    const coolFill = new THREE.DirectionalLight(0x93c5fd, 0.42);
    coolFill.position.set(-35, 18, -28);
    this.scene.add(coolFill);

    const sun = new THREE.DirectionalLight(0xfff7ed, 2.05);
    sun.position.copy(sunDir).multiplyScalar(64);
    sun.castShadow = true;
    const shadowSize = this.isLowPowerMobile ? 512 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 8;
    sun.shadow.camera.far = 160;
    const d = this.isLowPowerMobile ? 24 : 32;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

    // Forest floor with Hytale/Minecraft pixel-art grass, moss, wet riverbank & dappled sun-glint shader
    const groundGeo = new THREE.PlaneGeometry(860, 860, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    this.grassTex = createForestGrassTexture();
    const groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.grassTex });
    groundMat.customProgramCacheKey = () => 'tf-forest-ground-v2';
    groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vGroundWorldPos;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vGroundWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          varying vec3 vGroundWorldPos;`,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `vec2 gXZ = vGroundWorldPos.xz;
          float n1 = sin(gXZ.x * 0.28) * cos(gXZ.y * 0.28);
          float n2 = sin(gXZ.x * 0.85 + 1.3) * sin(gXZ.y * 0.78 - 0.9);
          float moss = smoothstep(-0.4, 0.7, n1 * 0.65 + n2 * 0.35);
          vec3 lushMoss = gl_FragColor.rgb * 1.18 + vec3(0.02, 0.05, 0.01);
          vec3 richSoil = gl_FragColor.rgb * 0.78 + vec3(0.05, 0.03, 0.01);
          gl_FragColor.rgb = mix(richSoil, lushMoss, moss);
          float bankMask = 1.0 - smoothstep(4.2, 6.2, abs(gXZ.x));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.24, 0.16, 0.09), bankMask * 0.72);
          float dapple = smoothstep(0.3, 0.9, sin(gXZ.x * 0.42 + uTime * 0.35) * cos(gXZ.y * 0.42 - uTime * 0.28));
          gl_FragColor.rgb += vec3(0.04, 0.05, 0.02) * dapple;
          #include <tonemapping_fragment>`,
        );
    };
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Rushing River Channel flowing South (+Z) along X=0
    const riverGeo = new THREE.PlaneGeometry(RIVER_HALF_WIDTH * 2, 860, 1, 1);
    riverGeo.rotateX(-Math.PI / 2);
    this.riverTex = createRiverWaterTexture();
    const riverOpts = {
      color: 0x0284c7,
      map: this.riverTex,
    };
    this.riverMat = this.isLowPowerMobile
      ? new THREE.MeshLambertMaterial(riverOpts)
      : new THREE.MeshPhongMaterial({
          ...riverOpts,
          specular: 0xbae6fd,
          shininess: 85,
        });

    this.riverMat.customProgramCacheKey = () =>
      this.isLowPowerMobile ? 'tf-river-mob-v2' : 'tf-river-hq-v2';
    this.riverMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windUniforms.uTime;
      shader.uniforms.uSunDir = { value: sunDir };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vRivWorldPos;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vRivWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform vec3 uSunDir;
          varying vec3 vRivWorldPos;`,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `vec2 rXZ = vRivWorldPos.xz;
          float bankEdge = smoothstep(3.3, 4.2, abs(rXZ.x));
          float w1 = sin(rXZ.x * 2.5 + sin(rXZ.z * 0.4 - uTime * 3.8));
          float w2 = cos(rXZ.z * 0.65 - uTime * 4.6);
          float foam = smoothstep(0.45, 0.95, w1 * w2) * 0.28 + bankEdge * 0.46;
          vec3 viewDirW = normalize(cameraPosition - vRivWorldPos);
          float fresnel = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.76, 0.96), fresnel * 0.36);
          vec3 waveN = normalize(vec3(w1 * 0.16, 1.0, w2 * 0.16));
          vec3 halfV = normalize(uSunDir + viewDirW);
          float glint = pow(max(dot(waveN, halfV), 0.0), 42.0);
          gl_FragColor.rgb += vec3(1.0, 0.95, 0.8) * glint * 0.48;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.97, 1.0), clamp(foam, 0.0, 0.68));
          #include <tonemapping_fragment>`,
        );
    };

    this.riverMesh = new THREE.Mesh(riverGeo, this.riverMat);
    this.riverMesh.position.y = 0.03;
    this.riverMesh.receiveShadow = true;
    this.scene.add(this.riverMesh);
  }

  private initTreeAndLogAssets() {
    this.barkTex = createPineBarkTexture();
    this.needleTex = createPineNeedleTexture();

    // Real-life timber pine trunk (5.2m trunk, base radius 0.42m; scales 8.7m-13.8m tall)
    this.trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 5.2, 8);
    this.trunkGeo.translate(0, 2.6, 0);

    // 4-tier lush Hytale/Minecraft layered evergreen crown reaching y ~ 9.6m
    const c1 = new THREE.ConeGeometry(2.18, 2.85, 8);
    c1.translate(0, 3.85, 0);
    const c2 = new THREE.ConeGeometry(1.78, 2.7, 8);
    c2.translate(0, 5.45, 0);
    const c3 = new THREE.ConeGeometry(1.34, 2.5, 8);
    c3.translate(0, 6.95, 0);
    const c4 = new THREE.ConeGeometry(0.86, 2.2, 8);
    c4.translate(0, 8.45, 0);
    this.crownGeo = mergeGeometries([c1, c2, c3, c4])!;
    c1.dispose();
    c2.dispose();
    c3.dispose();
    c4.dispose();

    this.trunkMat = new THREE.MeshLambertMaterial({ map: this.barkTex });
    this.crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.needleTex });
    this.crownMat.customProgramCacheKey = () => 'tf-pine-wind-v2';
    this.crownMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = vec3( position );
          #ifdef USE_INSTANCING
            vec3 tPos = instanceMatrix[3].xyz;
            float hFrac = clamp((transformed.y - 2.6) / 6.8, 0.0, 1.0);
            transformed.x += sin(uTime * 1.9 + tPos.x * 0.35 + tPos.z * 0.25) * 0.24 * hFrac;
          #endif`,
        );
    };

    // Falling tree animation pool + ground danger warning strips
    this.fallingTrunkMesh = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, this.MAX_FALLING);
    this.fallingCrownMesh = new THREE.InstancedMesh(this.crownGeo, this.crownMat, this.MAX_FALLING);
    this.fallingTrunkMesh.frustumCulled = false;
    this.fallingCrownMesh.frustumCulled = false;
    this._pColor.setHex(0xecfdf5);
    for (let i = 0; i < this.MAX_FALLING; i++) {
      this.fallingCrownMesh.setColorAt(i, this._pColor);
    }
    if (this.fallingCrownMesh.instanceColor) this.fallingCrownMesh.instanceColor.needsUpdate = true;
    this.fallingTrunkMesh.count = 0;
    this.fallingCrownMesh.count = 0;

    const dangerGeo = new THREE.PlaneGeometry(2.15, 1.0);
    dangerGeo.rotateX(-Math.PI / 2);
    dangerGeo.translate(0, 0, 0.5);
    const dangerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.dangerZoneMesh = new THREE.InstancedMesh(dangerGeo, dangerMat, this.MAX_FALLING);
    this.dangerZoneMesh.frustumCulled = false;
    this._pColor.setHex(0xf59e0b);
    for (let i = 0; i < this.MAX_FALLING; i++) {
      this.dangerZoneMesh.setColorAt(i, this._pColor);
    }
    if (this.dangerZoneMesh.instanceColor) this.dangerZoneMesh.instanceColor.needsUpdate = true;
    this.dangerZoneMesh.count = 0;
    this.scene.add(this.fallingTrunkMesh, this.fallingCrownMesh, this.dangerZoneMesh);

    // Timber Logs pool (stationary on land until carried/tossed into rushing river!)
    const logGeo = new THREE.CylinderGeometry(0.25, 0.27, 1.9, 8);
    logGeo.rotateX(Math.PI / 2);
    const logMat = new THREE.MeshLambertMaterial({ color: 0xc2783a, map: this.barkTex });
    this.logMesh = new THREE.InstancedMesh(logGeo, logMat, this.MAX_LOGS);
    this.logMesh.frustumCulled = false;
    this.logMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.logMesh.count = 0;
    for (let i = 0; i < this.MAX_LOGS; i++) {
      this.logs.push({
        active: false,
        x: 0,
        y: 0.25,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        valueMult: 1,
        dominoMult: 1,
        pickupCooldown: 0,
        fromFallenTree: false,
      });
    }
    this.scene.add(this.logMesh);
  }

  private syncRenderedZones() {
    const visible = getVisibleZones(this.currentZone);
    const visSet = new Set(visible);

    for (const [z, slot] of this.renderedZones.entries()) {
      if (!visSet.has(z)) {
        this.scene.remove(slot.trunkMesh, slot.crownMesh);
        slot.trunkMesh.dispose();
        slot.crownMesh.dispose();
        this.renderedZones.delete(z);
      }
    }

    for (const z of visible) {
      if (this.renderedZones.has(z)) continue;
      const data = this.field.zones.get(z);
      if (!data || data.count === 0) continue;

      const trunkMesh = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, data.count);
      const crownMesh = new THREE.InstancedMesh(this.crownGeo, this.crownMat, data.count);
      trunkMesh.frustumCulled = false;
      crownMesh.frustumCulled = false;
      trunkMesh.castShadow = !this.isLowPowerMobile;
      crownMesh.castShadow = !this.isLowPowerMobile;

      const c = new THREE.Color();
      const shades = [0xffffff, 0xeefcf3, 0xd1fae5, 0xdcfce7];
      for (let i = 0; i < data.count; i++) {
        const kind = data.treeKind[i] as TreeKind;
        c.setHex(kind === 0 ? shades[(i + z) % shades.length] : TREE_KIND_META[kind].colorHex);
        crownMesh.setColorAt(i, c);
      }
      if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;

      const slot: RenderedZoneSlot = { trunkMesh, crownMesh };
      this.renderedZones.set(z, slot);
      this.updateAllTreesForZone(data, slot);
      this.scene.add(trunkMesh, crownMesh);
    }
  }

  private updateSingleTree(data: ZoneForestData, slot: RenderedZoneSlot, idx: number) {
    const hp = data.hp[idx];
    const sc = data.scale[idx];
    if (hp <= 0.001) {
      // Short stump left behind
      this.dummy.position.set(data.posX[idx], 0, data.posZ[idx]);
      this.dummy.rotation.set(0, data.yaw[idx], 0);
      this.dummy.scale.set(sc * 1.1, 0.14, sc * 1.1);
      this.dummy.updateMatrix();
      slot.trunkMesh.setMatrixAt(idx, this.dummy.matrix);

      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      slot.crownMesh.setMatrixAt(idx, this.dummy.matrix);
      return;
    }

    const damageTilt = (1 - hp / data.initialHp[idx]) * 0.14;
    this.dummy.position.set(data.posX[idx], 0, data.posZ[idx]);
    this.dummy.rotation.set(damageTilt, data.yaw[idx], 0);
    this.dummy.scale.set(sc, sc, sc);
    this.dummy.updateMatrix();
    slot.trunkMesh.setMatrixAt(idx, this.dummy.matrix);
    slot.crownMesh.setMatrixAt(idx, this.dummy.matrix);
  }

  private updateAllTreesForZone(data: ZoneForestData, slot: RenderedZoneSlot) {
    for (let i = 0; i < data.count; i++) this.updateSingleTree(data, slot, i);
    slot.trunkMesh.instanceMatrix.needsUpdate = true;
    slot.crownMesh.instanceMatrix.needsUpdate = true;
  }

  private rebuildZoneMarkers() {
    disposeObjectTree(this.boundaryGroup);
    while (this.boundaryGroup.children.length > 0) {
      this.boundaryGroup.remove(this.boundaryGroup.children[0]);
    }
    const { outerRadius } = getZoneBounds(this.currentZone);
    const count = Math.min(48, Math.max(20, Math.round((outerRadius * 2 * Math.PI) / 9)));
    const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.3, 6);
    const postMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const mesh = new THREE.InstancedMesh(postGeo, postMat, count);
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.dummy.position.set(Math.cos(a) * outerRadius, 0.65, Math.sin(a) * outerRadius);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.boundaryGroup.add(mesh);
  }

  private buildRelicMeshes() {
    for (const r of this.relics) {
      if (r.collected) continue;
      const group = new THREE.Group();
      group.position.set(r.x, 0.55, r.z);

      const geo =
        r.def.shape === 'compass'
          ? new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16)
          : r.def.shape === 'axehead'
            ? new THREE.BoxGeometry(0.45, 0.34, 0.2)
            : r.def.shape === 'lantern'
              ? new THREE.CylinderGeometry(0.22, 0.26, 0.45, 8)
              : new THREE.OctahedronGeometry(0.34, 0);

      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({
          color: r.def.color,
          emissive: r.def.color,
          emissiveIntensity: 0.45,
        }),
      );
      group.add(mesh);
      group.visible = r.revealed;
      this.scene.add(group);

      const beaconGeo = new THREE.CylinderGeometry(0.08, 0.25, 16, 10, 1, true);
      beaconGeo.translate(0, 8, 0);
      const beacon = new THREE.Mesh(
        beaconGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beacon.position.set(r.x, 0, r.z);
      beacon.visible = false;
      this.scene.add(beacon);

      this.relicMeshes.set(r.def.id, { group, beacon });
    }
  }

  private buildParticlePool() {
    const geo = new THREE.BoxGeometry(0.14, 0.1, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._pColor.setHex(0xffffff);
    this.particles = [];
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        colorHex: 0xffffff,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this._pColor);
    }
    this.particleCount = 0;
    this.particleMesh.count = 0;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  // --- Computed Stats ---

  public getCarryCapacity(): number {
    return 3 + (this.upgrades.carry || 0) * 2;
  }

  public getEffectiveChopPower(): number {
    const base = TOOL_MAP[this.equippedTool].chopPower;
    const upg = 1 + (this.upgrades.edge || 0) * 0.25;
    const sk = 1 + (this.skills.fell_torque || 0) * 0.18;
    const surge = this.surgeActive > 0 ? 2.6 : 1.0;
    return base * upg * sk * surge;
  }

  public getEffectiveReach(): number {
    const base = TOOL_MAP[this.equippedTool].chopRadius;
    const upg = 1 + (this.upgrades.reach || 0) * 0.12;
    const surge = this.surgeActive > 0 ? 1.4 : 1.0;
    return base * upg * surge;
  }

  public getEffectiveLogValue(): number {
    const base = 12 + (this.upgrades.bounty || 0) * 4.5;
    const sk = 1 + (this.skills.mill_grade || 0) * 0.15;
    const sorter = 1 + (this.sawmillUpgrades.sorterChute || 0) * 0.2;
    const wagon = 1 + (this.sawmillUpgrades.millWagon || 0) * 0.18;
    return base * sk * sorter * wagon;
  }

  public getEffectiveSpeed(): number {
    const base = TOOL_MAP[this.equippedTool].moveSpeed;
    return base * (1 + (this.upgrades.boots || 0) * 0.1);
  }

  private clearCompletedZonesUpTo(maxClearedZone: number) {
    for (let z = 1; z <= maxClearedZone; z++) {
      if (this.field.clearZone(z)) {
        const data = this.field.zones.get(z);
        const slot = this.renderedZones.get(z);
        if (data && slot) this.updateAllTreesForZone(data, slot);
      }
    }
  }

  private checkZoneCompletion() {
    if (this.currentZone >= TOTAL_ZONES) {
      if (!this.allZonesCleared && this.field.snapTinyRemainderIfComplete(this.currentZone)) {
        this.clearCompletedZonesUpTo(TOTAL_ZONES - 1);
        const data = this.field.zones.get(this.currentZone);
        const slot = this.renderedZones.get(this.currentZone);
        if (data && slot) this.updateAllTreesForZone(data, slot);
        this.clearedPctCache = 100;
        this.allZonesCleared = true;
        soundEngine.playRelic();
        this.onToast({
          title: 'All 15 Timber Ridges Cleared!',
          subtitle: 'You are the undisputed Legend of Pine Valley!',
          tone: 'emerald',
        });
        this.saveGame();
        this.emitStats();
      }
      return;
    }

    if (!this.pendingZoneUnlock) {
      if (!this.field.snapTinyRemainderIfComplete(this.currentZone)) return;
      this.clearCompletedZonesUpTo(this.currentZone - 1);
      const data = this.field.zones.get(this.currentZone);
      const slot = this.renderedZones.get(this.currentZone);
      if (data && slot) this.updateAllTreesForZone(data, slot);
      this.clearedPctCache = 100;
      this.pendingZoneUnlock = true;
      this.saveGame();
    }

    const unlockCost = getZoneUnlockCost(this.currentZone);
    if (this.pendingZoneUnlock && this.cash >= unlockCost) {
      this.cash -= unlockCost;
      this.pendingZoneUnlock = false;
      this.clearCompletedZonesUpTo(this.currentZone);
      this.currentZone += 1;
      this.syncRenderedZones();
      this.rebuildZoneMarkers();
      this.bear.reset(getZoneBounds(this.currentZone).outerRadius);
      this.clearedPctCache = this.field.getZoneClearedPct(this.currentZone);
      soundEngine.playRelic();
      this.onToast({
        title: `Ridge ${this.currentZone} Opened!`,
        subtitle: 'Trail markers expanded into deeper old-growth timber.',
        tone: 'emerald',
      });
      this.saveGame();
      this.emitStats();
      return;
    }

    // Softlock prevention
    const hasActiveRiverLogs = this.logs.some((l) => l.active);
    if (
      this.pendingZoneUnlock &&
      this.cash < unlockCost &&
      this.carriedLogs <= 0 &&
      !hasActiveRiverLogs &&
      this.crew.carryLogs <= 0 &&
      (this.skills.mill_coop || 0) < 1 &&
      !this.field.hasRemainingTreesUpTo(this.currentZone)
    ) {
      const { outerRadius } = getZoneBounds(this.currentZone);
      const hasRelic = this.relics.some(
        (r) => !r.collected && Math.hypot(r.x, r.z) <= outerRadius,
      );
      if (!hasRelic) {
        this.pendingZoneUnlock = false;
        this.clearCompletedZonesUpTo(this.currentZone);
        this.currentZone += 1;
        this.syncRenderedZones();
        this.rebuildZoneMarkers();
        this.clearedPctCache = this.field.getZoneClearedPct(this.currentZone);
        soundEngine.playRelic();
        this.onToast({
          title: 'Valley Grant: Next Ridge Opened!',
          subtitle: 'Sawmill guild waived the trail expansion fee.',
          tone: 'emerald',
        });
        this.saveGame();
        this.emitStats();
      }
    }
  }

  // --- UI Actions ---

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.isChoppingInput = false;
      this.autoChop = false;
      this.dragOrbitActive = false;
      this.touchBoost = false;
      this.touchChopping = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
    this.emitStats();
  }

  public setPovMode(mode: PovMode) {
    this.povMode = mode;
    this.emitStats();
  }

  public setCharacter(id: CharacterId) {
    if (!Object.prototype.hasOwnProperty.call(CHARACTER_MAP, id)) return;
    if (this.characterId === id) return;
    this.characterId = id;
    this.playerRig.setCharacter(id);
    const meta = CHARACTER_MAP[id];
    this.onToast({
      title: `Character: ${meta.name}`,
      subtitle: meta.tagline,
      tone: 'amber',
    });
    this.saveGame();
    this.emitStats();
  }

  public cycleCharacter() {
    const idx = CHARACTERS.findIndex((c) => c.id === this.characterId);
    const next = CHARACTERS[(idx + 1) % CHARACTERS.length];
    this.setCharacter(next.id);
  }

  public requestPlay(preferTouch = false) {
    soundEngine.unlock();
    this.hasInteracted = true;
    if (
      preferTouch ||
      this.isTouchDevice ||
      typeof this.renderer.domElement.requestPointerLock !== 'function'
    ) {
      this.touchPlayActive = true;
      this.emitStats();
      return;
    }
    try {
      const res = this.renderer.domElement.requestPointerLock() as unknown;
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {
          this.touchPlayActive = true;
          this.emitStats();
        });
      }
    } catch {
      this.touchPlayActive = true;
      this.emitStats();
    }
  }

  public exitPlay() {
    this.touchPlayActive = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchBoost = false;
    this.touchChopping = false;
    this.isChoppingInput = false;
    this.autoChop = false;
    this.dragOrbitActive = false;
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitStats();
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addTouchLook(dx: number, dy: number) {
    if (!this.isActivePlay()) return;
    this.camYaw -= dx * 0.0042;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * 0.0032, -0.78, 0.28);
  }

  public setTouchBoost(active: boolean) {
    this.touchBoost = active;
  }

  public setTouchChop(active: boolean) {
    this.touchChopping = active;
  }

  public triggerJump() {
    if (this.stunnedTimer > 0) return;
    if (this.grounded && this.isActivePlay()) {
      this.verticalVel = 5.8;
      this.grounded = false;
    }
  }

  public tossLogs() {
    if (!this.isActivePlay() || this.stunnedTimer > 0 || this.carriedLogs <= 0) return;
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    let tossed = 0;
    const toToss = this.carriedLogs;

    for (let k = 0; k < toToss; k++) {
      let slot: TimberLog | null = null;
      for (let i = 0; i < this.logs.length; i++) {
        if (!this.logs[i].active) {
          slot = this.logs[i];
          break;
        }
      }
      if (!slot) break;
      const spread = (k - (toToss - 1) * 0.5) * 0.28;
      const cosS = Math.cos(spread * 0.35);
      const sinS = Math.sin(spread * 0.35);
      const dirX = fwdX * cosS - fwdZ * sinS;
      const dirZ = fwdX * sinS + fwdZ * cosS;
      slot.active = true;
      slot.x = this.playerPos.x + dirX * 1.15;
      slot.z = this.playerPos.z + dirZ * 1.15;
      slot.y = 1.15;
      slot.vx = dirX * (9.8 + (k % 3) * 0.7);
      slot.vy = 3.8 + (k % 2) * 0.6;
      slot.vz = dirZ * (9.8 + (k % 3) * 0.7);
      slot.yaw = Math.atan2(dirX, dirZ);
      slot.valueMult = this.field.zones.get(this.currentZone)?.logValueMult ?? 1;
      slot.dominoMult = 1 + Math.max(0, this.dominoCombo - 1) * 0.2;
      slot.pickupCooldown = 0.85;
      tossed += 1;
    }

    if (tossed > 0) {
      this.carriedLogs -= tossed;
      this.advanceContract('toss', tossed);
      soundEngine.playChopTick(false);
      this.spawnParticles(this.playerPos.x + fwdX * 1.2, this.playerPos.z + fwdZ * 1.2, 3, 0xd97706);
      this.emitStats();
    }
  }

  public buyOrEquipTool(id: ToolId) {
    if (this.unlockedTools.has(id)) {
      this.equippedTool = id;
      this.playerRig.setTool(id);
      soundEngine.playUpgrade();
      this.saveGame();
      this.emitStats();
      return;
    }
    const def = TOOL_MAP[id];
    if (!def || this.cash < def.cost) return;
    this.cash -= def.cost;
    this.unlockedTools.add(id);
    this.equippedTool = id;
    this.playerRig.setTool(id);
    soundEngine.playRelic();
    this.onToast({
      title: `Equipped ${def.name}!`,
      subtitle: def.tagline,
      tone: 'amber',
    });
    this.saveGame();
    this.emitStats();
  }

  public buyUpgrade(id: UpgradeId) {
    const def = UPGRADE_MAP[id];
    if (!def) return;
    const cur = this.upgrades[id] || 0;
    const cost = getUpgradeCost(def, cur);
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.upgrades[id] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public buyBeaverCrew() {
    if (this.hasBeaverCrew || this.cash < BEAVER_CREW_COST) return;
    this.cash -= BEAVER_CREW_COST;
    this.hasBeaverCrew = true;
    soundEngine.playRelic();
    this.onToast({
      title: 'Beaver Log-Driving Crew Hired!',
      subtitle: 'Shuttles felled logs from your sling straight to the Sawmill.',
      tone: 'cyan',
    });
    this.saveGame();
    this.emitStats();
  }

  public buySawmillUpgrade(id: SawmillUpgradeId) {
    const def = SAWMILL_UPGRADE_MAP[id];
    if (!def) return;
    const cur = this.sawmillUpgrades[id] || 0;
    const cost = getUpgradeCost(def, cur);
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.sawmillUpgrades[id] = cur + 1;
    this.envProps.updateYardTier(
      this.sawmillUpgrades.sorterChute,
      this.sawmillUpgrades.dryingKiln,
      this.sawmillUpgrades.millWagon,
    );
    soundEngine.playRelic();
    this.onToast({
      title: `${def.name} Lv ${cur + 1}!`,
      subtitle: 'Sawmill complex upgraded on the river bridge.',
      tone: 'emerald',
    });
    this.saveGame();
    this.emitStats();
  }

  public buyCrewUpgrade(id: CrewUpgradeId) {
    if (!this.hasBeaverCrew) return;
    const def = CREW_UPGRADE_MAP[id];
    if (!def) return;
    const cur = this.crewUpgrades[id] || 0;
    const cost = getUpgradeCost(def, cur);
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.crewUpgrades[id] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public buySkill(skillId: string) {
    const def = SKILL_MAP[skillId];
    if (!def) return;
    const cur = this.skills[skillId] || 0;
    if (cur >= def.maxRank || this.skillPoints < def.costPerRank) return;
    if (def.requires && (this.skills[def.requires] || 0) < 1) return;
    this.skillPoints -= def.costPerRank;
    this.skills[skillId] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public respecSkills() {
    if (this.carriedLogs > 0) {
      this.onToast({
        title: 'Deliver Logs First',
        subtitle: 'Unload carried logs at the Sawmill before resetting skills.',
        tone: 'rose',
      });
      return;
    }
    let refund = 0;
    for (const [id, rank] of Object.entries(this.skills)) {
      const def = SKILL_MAP[id];
      refund += rank * (def ? def.costPerRank : 1);
    }
    this.skills = {};
    this.skillPoints += refund;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public deliverAtSawmill() {
    const dist = Math.hypot(
      this.playerPos.x - SAWMILL_POS.x,
      this.playerPos.z - SAWMILL_POS.z,
    );
    if (dist > SAWMILL_INTERACT_RADIUS || this.carriedLogs <= 0) return;
    const count = this.carriedLogs;
    const kilnBonus = (this.sawmillUpgrades.dryingKiln || 0) * 14;
    const earned = count * this.getEffectiveLogValue() * this.feverMult + kilnBonus;
    this.carriedLogs = 0;
    this.cash += earned;
    this.totalEarned += earned;
    this.totalLogsDelivered += count;
    this.boostFever(Math.min(0.45, count * 0.12));
    this.advanceContract('deliver', count);
    this.grantXp(count * 4.5);
    soundEngine.playSawmillCash();
    this.onToast({
      title: `Milled ${count} Log${count === 1 ? '' : 's'}!`,
      subtitle: `+$${earned.toFixed(2)} timber payout`,
      tone: 'emerald',
    });
    this.checkZoneCompletion();
    this.saveGame();
    this.emitStats();
  }

  public triggerSurge() {
    if ((this.skills.fell_surge || 0) < 1) return;
    if (this.surgeCooldown > 0 || this.surgeActive > 0) return;
    this.surgeActive = 12;
    this.surgeCooldown = 32;
    soundEngine.playSurge();
    this.onToast({
      title: 'TIMBER SURGE!',
      subtitle: '2.6x chop speed & +40% domino reach for 12s',
      tone: 'cyan',
    });
    this.emitStats();
  }

  private grantXp(rawXp: number) {
    if (!Number.isFinite(rawXp) || rawXp <= 0) return;
    const mult = 1 + (this.skills.trail_xp || 0) * 0.3;
    this.xp += rawXp * mult;
    let up = false;
    let guard = 0;
    while (guard < 50 && this.xp >= xpNeededForLevel(this.level)) {
      this.xp -= xpNeededForLevel(this.level);
      this.level += 1;
      this.skillPoints += 1;
      up = true;
      guard++;
    }
    if (up) {
      soundEngine.playRelic();
      this.onToast({
        title: `Woodsman Level ${this.level}!`,
        subtitle: '+1 Skill Point earned (Open Trail Log [J])',
        tone: 'amber',
      });
    }
  }

  private isActivePlay(): boolean {
    return !this.modalOpen && !this.contextLost && (this.pointerLocked || this.touchPlayActive);
  }

  // --- Events ---

  private onKeyDown = (e: KeyboardEvent) => {
    soundEngine.unlock();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    if (e.code === 'KeyB') {
      this.exitPlay();
      this.onOpenModal('shop');
      return;
    }
    if (e.code === 'KeyJ') {
      this.exitPlay();
      this.onOpenModal('journal');
      return;
    }
    if (this.modalOpen) return;

    if (e.code === 'Escape' && this.touchPlayActive) {
      this.exitPlay();
      return;
    }
    if (e.code === 'KeyM') {
      this.onToggleMute?.();
      return;
    }
    if (e.code === 'KeyV') {
      const next: PovMode =
        this.povMode === 'third' ? 'first' : this.povMode === 'first' ? 'second' : 'third';
      this.setPovMode(next);
      return;
    }
    if (e.code === 'KeyC') {
      this.cycleCharacter();
      return;
    }
    if (e.code === 'Digit1') {
      this.setPovMode('first');
      return;
    }
    if (e.code === 'Digit2') {
      this.setPovMode('second');
      return;
    }
    if (e.code === 'Digit3') {
      this.setPovMode('third');
      return;
    }

    this.keys.add(e.code);
    if (!this.isActivePlay()) return;

    if (e.code === 'KeyF') this.deliverAtSawmill();
    else if (e.code === 'KeyG') this.tossLogs();
    else if (e.code === 'KeyQ') this.triggerSurge();
    else if (e.code === 'Space') this.triggerJump();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (e.button !== 0 || this.modalOpen) return;
    if (this.pointerLocked) {
      this.isChoppingInput = true;
    } else if (
      this.touchPlayActive &&
      !this.isTouchDevice &&
      e.target === this.renderer.domElement
    ) {
      this.isChoppingInput = true;
      this.dragOrbitActive = true;
    }
  };

  private onDblClick = (e: MouseEvent) => {
    if (this.modalOpen || this.isTouchDevice || !this.isActivePlay()) return;
    if (!this.pointerLocked && e.target !== this.renderer.domElement) return;
    this.autoChop = !this.autoChop;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isChoppingInput = false;
      this.dragOrbitActive = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.modalOpen) return;
    if (!this.pointerLocked && !this.dragOrbitActive) return;
    this.camYaw -= e.movementX * 0.0024;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - e.movementY * 0.002, -0.78, 0.25);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.isChoppingInput = false;
      this.keys.clear();
    }
    this.emitStats();
  };

  private onPointerLockError = () => {
    if (!this.modalOpen) {
      this.touchPlayActive = true;
      this.emitStats();
    }
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.isChoppingInput = false;
    this.autoChop = false;
    this.dragOrbitActive = false;
    this.touchBoost = false;
    this.touchChopping = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onWindowBlur();
      if (this.hasInteracted) this.saveGame();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onWindowBlur();
    this.onContextLostChange?.(true);
    this.emitStats();
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.riverTex.needsUpdate = true;
    this.barkTex.needsUpdate = true;
    this.needleTex.needsUpdate = true;
    this.grassTex.needsUpdate = true;
    this.playerRig.restoreTextures();
    this.envProps.restoreTextures();
    this.onContextLostChange?.(false);
    this.onResize();
    this.emitStats();
  };

  private onResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth || 360;
    const h = this.container.clientHeight || window.innerHeight || 640;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('dblclick', this.onDblClick);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('dblclick', this.onDblClick);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    if (this.hasInteracted) this.saveGame();
    for (const slot of this.renderedZones.values()) {
      slot.trunkMesh.dispose();
      slot.crownMesh.dispose();
    }
    this.renderedZones.clear();
    this.trunkGeo?.dispose();
    this.crownGeo?.dispose();
    this.trunkMat?.dispose();
    this.crownMat?.dispose();
    this.fallingTrunkMesh?.dispose();
    this.fallingCrownMesh?.dispose();
    if (this.dangerZoneMesh) {
      this.dangerZoneMesh.geometry.dispose();
      (this.dangerZoneMesh.material as THREE.Material).dispose();
      this.dangerZoneMesh.dispose();
    }
    if (this.logMesh) {
      this.logMesh.geometry.dispose();
      (this.logMesh.material as THREE.Material).dispose();
      this.logMesh.dispose();
    }
    disposeObjectTree(this.boundaryGroup);
    disposeObjectTree(this.groundMesh);
    disposeObjectTree(this.riverMesh);
    this.riverTex?.dispose();
    this.barkTex?.dispose();
    this.needleTex?.dispose();
    this.grassTex?.dispose();
    disposeObjectTree(this.skyMesh);
    if (this.particleMesh) {
      this.particleMesh.geometry.dispose();
      (this.particleMesh.material as THREE.Material).dispose();
      this.particleMesh.dispose();
    }
    for (const { group, beacon } of this.relicMeshes.values()) {
      disposeObjectTree(group);
      disposeObjectTree(beacon);
    }
    this.relicMeshes.clear();
    this.playerRig.dispose();
    this.crew.dispose();
    this.bear.dispose();
    this.clearAllLogjams();
    if (this.targetLockRing) {
      this.targetLockRing.geometry.dispose();
      (this.targetLockRing.material as THREE.Material).dispose();
    }
    this.envProps?.dispose();
    this.sunLight?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // --- Main Loop ---

  private animate = () => {
    this.animFrameId = requestAnimationFrame(this.animate);
    if (this.contextLost) return;

    const rawDt = Math.min(0.05, this.clock.getDelta());
    if (this.isLowPowerMobile) {
      this.mobileFrameAccum += rawDt;
      if (this.mobileFrameAccum < 0.0135) return;
    }
    const dt = this.isLowPowerMobile ? Math.min(0.05, this.mobileFrameAccum) : rawDt;
    this.mobileFrameAccum = 0;

    const elapsed = this.clock.elapsedTime;
    const active = this.isActivePlay();
    this.windUniforms.uTime.value = elapsed;

    if (active) {
      this.updateTimers(dt);
      this.updateContracts(dt);
      this.updateLogjamSpawns(dt);
      this.updateRelics(dt, elapsed);
      this.updateChopping(dt);
      this.updateTargetLock(elapsed);
      if (this.hasBeaverCrew) this.updateCrew(dt, elapsed);
      const diff = getDifficultyProfile(this.sessionPlaySeconds);
      const bearActive =
        diff.hazardsEnabled && (this.currentZone >= 2 || this.clearedPctCache >= 18);
      if (bearActive && !this.bearAnnounced) {
        this.bearAnnounced = true;
        this.onToast({
          title: 'GRIZZLY SIGHTED IN WEST WOODS!',
          subtitle: 'Watch out or swing your axe to repel the bear for bonus cash!',
          tone: 'rose',
        });
      }
      this.bear.update(dt, elapsed, {
        active: bearActive,
        zoneRadius: getZoneBounds(this.currentZone).outerRadius,
        currentZone: this.currentZone,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerChopping:
          this.stunnedTimer <= 0 &&
          (this.isChoppingInput || this.autoChop || this.keys.has('KeyE') || this.touchChopping),
        playerReach: this.getEffectiveReach(),
        playerDamagePerSec: this.getEffectiveChopPower(),
        stunned: this.stunnedTimer > 0,
        onWindupRoar: () => {
          soundEngine.playTreeFall(1);
          this.onToast({
            title: 'GRIZZLY ROAR!',
            subtitle: 'Swing your tool or dodge aside before it charges!',
            tone: 'rose',
          });
        },
        onRepelBear: (bx, bz) => {
          const reward = 28 * this.currentZone;
          this.cash += reward;
          this.totalEarned += reward;
          this.grantXp(18);
          this.boostFever(0.35);
          soundEngine.playRelic();
          this.spawnParticles(bx, bz, 8, 0xfbbf24);
          this.onToast({
            title: `GRIZZLY REPELLED! +$${reward}`,
            subtitle: 'Bear fled deeper into the valley • +18 XP & Fever boost!',
            tone: 'emerald',
          });
          this.checkZoneCompletion();
        },
        onSwipePlayer: (pushX, pushZ) => {
          const maxR = getZoneBounds(this.currentZone).outerRadius - 1.2;
          this.playerPos.x += pushX * 2.6;
          this.playerPos.z += pushZ * 2.6;
          const pDist = Math.hypot(this.playerPos.x, this.playerPos.z);
          if (pDist > maxR) {
            this.playerPos.x = (this.playerPos.x / pDist) * maxR;
            this.playerPos.z = (this.playerPos.z / pDist) * maxR;
          }
          if (this.carriedLogs > 0) {
            this.carriedLogs -= 1;
            this.dropSingleLog(this.playerPos.x - pushX, this.playerPos.z - pushZ, 1, 1.4);
          }
          this.stunnedTimer = Math.max(this.stunnedTimer, 1.5);
          this.feverMult = 1.0;
          this.feverTimer = 0;
          soundEngine.playTreeFall(2);
          this.spawnParticles(this.playerPos.x, this.playerPos.z, 9, 0xef4444);
          this.onToast({
            title: 'GRIZZLY SWIPE!',
            subtitle: 'Stunned 1.5s, lost Fever multiplier & dropped 1 log!',
            tone: 'rose',
          });
        },
      });
    } else {
      this.targetLockRing.visible = false;
    }
    this.updateFallingTrees(dt);
    this.updateRiverLogs(dt);
    this.updatePlayerMovement(dt);
    this.updateCamera(dt);
    this.updateShadowFrustum();

    const rOpts = this._rigOpts;
    rOpts.speedNorm = this.isMovingNow ? (this.isBoostingNow ? 1.35 : 1.0) : 0;
    rOpts.isChopping = this.isChoppingNow;
    rOpts.carriedLogs = this.carriedLogs;
    rOpts.reachRadius = this.getEffectiveReach();
    rOpts.surgeActive = this.surgeActive > 0;
    rOpts.firstPerson = this.povMode === 'first';
    rOpts.stunned = this.stunnedTimer > 0;
    this.playerRig.update(dt, elapsed, rOpts);

    this.updateEnvironment(dt, elapsed);
    this.updateParticles(dt);

    if (active) {
      this.saveTimer += dt;
      if (this.saveTimer > 5) {
        this.saveTimer = 0;
        this.saveGame();
      }
    }

    this.uiSyncTimer += dt;
    if (active !== this.lastEmittedActive || (active && this.uiSyncTimer > 0.15)) {
      this.uiSyncTimer = 0;
      this.lastEmittedActive = active;
      this.emitStats();
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateTimers(dt: number) {
    this.sessionPlaySeconds += dt;
    if (this.stunnedTimer > 0) this.stunnedTimer = Math.max(0, this.stunnedTimer - dt);
    if (this.surgeActive > 0) this.surgeActive = Math.max(0, this.surgeActive - dt);
    if (this.surgeCooldown > 0) this.surgeCooldown = Math.max(0, this.surgeCooldown - dt);
    if (this.feverTimer > 0) {
      this.feverTimer -= dt;
      if (this.feverTimer <= 0) {
        this.feverTimer = 0;
        this.feverMult = 1.0;
      }
    }
    if (this.dominoTimer > 0) {
      this.dominoTimer -= dt;
      if (this.dominoTimer <= 0) this.dominoCombo = 0;
    }

    if ((this.skills.mill_coop || 0) >= 1) {
      const forestPct = this.field.getForestClearedPct();
      if (forestPct > 0.5) {
        this.coopAccum += dt;
        if (this.coopAccum >= 1.0) {
          const grant = (forestPct / 100) * 32.0;
          this.cash += grant;
          this.totalEarned += grant;
          this.coopAccum -= 1.0;
          this.checkZoneCompletion();
        }
      }
    }
  }

  private updatePlayerMovement(dt: number) {
    const fwd = this._fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = this._right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const move = this._move.set(0, 0, 0);

    if (this.isActivePlay() && this.stunnedTimer <= 0) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

      if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
        move.addScaledVector(fwd, this.touchMoveY);
        move.addScaledVector(right, this.touchMoveX);
      }
    }

    const boost =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBoost ||
      Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85;
    this.isBoostingNow = boost;
    this.isMovingNow = move.lengthSq() > 0;

    // Check if riding a floating river log!
    let ridingLog = false;
    if (Math.abs(this.playerPos.x) < RIVER_HALF_WIDTH) {
      for (let i = 0; i < this.logs.length; i++) {
        const l = this.logs[i];
        if (!l.active) continue;
        if (Math.hypot(l.x - this.playerPos.x, l.z - this.playerPos.z) < 1.35) {
          ridingLog = true;
          this.playerPos.z += l.vz * dt * 0.9;
          break;
        }
      }
    }

    if (this.isMovingNow) {
      move.normalize();
      const targetYaw = Math.atan2(-move.x, -move.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-10 * dt));

      const spd = this.getEffectiveSpeed() * (boost ? 1.4 : 1.0) * (ridingLog ? 1.2 : 1.0);
      this.playerPos.x += move.x * spd * dt;
      this.playerPos.z += move.z * spd * dt;
    }

    // Gentle river push if wading in rapids without a log
    if (!ridingLog && Math.abs(this.playerPos.x) < RIVER_HALF_WIDTH - 0.3 && this.playerPos.z < SAWMILL_POS.z - 2) {
      this.playerPos.z += 1.6 * dt;
    }

    // Clamp to active zone perimeter
    const maxR = getZoneBounds(this.currentZone).outerRadius - 1.2;
    const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (dist > maxR) {
      this.playerPos.x = (this.playerPos.x / dist) * maxR;
      this.playerPos.z = (this.playerPos.z / dist) * maxR;
    }

    // Vertical jump physics
    if (!this.grounded) {
      this.verticalVel -= 16 * dt;
      this.playerPos.y += this.verticalVel * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.verticalVel = 0;
        this.grounded = true;
      }
    } else if (ridingLog) {
      this.playerPos.y = 0.25;
    } else {
      this.playerPos.y = 0;
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
  }

  private updateCamera(dt: number) {
    const fwd = this._fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    if (this.povMode === 'first') {
      this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.68, this.playerPos.z);
      this.camera.rotation.y = this.camYaw;
      this.camera.rotation.x = THREE.MathUtils.clamp(this.camPitch + 0.08, -0.55, 0.35);
      this.camPosSmooth.copy(this.camera.position);
      this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      this.camera.updateMatrixWorld();
      return;
    }

    const alpha = 1 - Math.exp(-10 * dt);
    const desiredPos = this._desiredPos;
    const desiredLook = this._desiredLook;

    if (this.povMode === 'second') {
      const right = this._right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      desiredPos
        .copy(this.playerPos)
        .addScaledVector(fwd, 5.2)
        .addScaledVector(right, 2.4)
        .setY(this.playerPos.y + Math.max(2.4, 3.8 - this.camPitch * 2.4));
      desiredLook.copy(this.playerPos).addScaledVector(fwd, 1.2).setY(this.playerPos.y + 1.1);
    } else {
      desiredPos
        .copy(this.playerPos)
        .addScaledVector(fwd, -7.2)
        .setY(this.playerPos.y + Math.max(2.2, 4.4 - this.camPitch * 4.2));
      desiredLook.copy(this.playerPos).addScaledVector(fwd, 2.8).setY(this.playerPos.y + 1.0);
    }

    this.camPosSmooth.lerp(desiredPos, alpha);
    this.camLookSmooth.lerp(desiredLook, alpha);
    this.camera.position.set(this.camPosSmooth.x, this.camPosSmooth.y, this.camPosSmooth.z);
    this.camera.lookAt(this.camLookSmooth);
    this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.camera.updateMatrixWorld();
  }

  private updateShadowFrustum() {
    if (!this.sunLight) return;
    const frustumW = (this.isLowPowerMobile ? 24 : 32) * 2;
    const size = this.isLowPowerMobile ? 512 : 1024;
    const texel = frustumW / size;
    const sx = Math.round(this.playerPos.x / texel) * texel;
    const sz = Math.round(this.playerPos.z / texel) * texel;
    if (sx === this.lastShadowX && sz === this.lastShadowZ) return;
    this.lastShadowX = sx;
    this.lastShadowZ = sz;
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(sx + 42, 36, sz + 32);
  }

  private updateTargetLock(elapsed: number) {
    const reach = this.getEffectiveReach();
    const target = this.field.findNearestTarget(
      this.currentZone,
      this.playerPos.x,
      this.playerPos.z,
      reach + 0.35,
    );
    if (!target) {
      this.currentTargetTree = null;
      this.targetLockRing.visible = false;
      return;
    }
    this.currentTargetTree = {
      name: TREE_KIND_META[target.kind].name,
      kind: target.kind,
      hp: target.hp,
      maxHp: target.initialHp,
    };
    this.targetLockRing.visible = true;
    this.targetLockRing.position.set(target.x, 0.08, target.z);
    const pulse = (target.scale * 0.95) * (1 + Math.sin(elapsed * 5.2) * 0.06);
    this.targetLockRing.scale.set(pulse, 1, pulse);
    const ringColor =
      target.kind === 1
        ? 0xfacc15
        : target.kind === 2
          ? 0xfb923c
          : target.kind === 3
            ? 0x818cf8
            : 0xa3e635;
    (this.targetLockRing.material as THREE.MeshBasicMaterial).color.setHex(ringColor);
  }

  private boostFever(delta: number) {
    this.feverTimer = 10.0;
    this.feverMult = Math.min(3.0, Math.round((this.feverMult + delta) * 100) / 100);
  }

  private rollNewContract() {
    this.contractCounter += 1;
    const roll = this.contractCounter % 3;
    const wagonMult = 1 + (this.sawmillUpgrades.millWagon || 0) * 0.18;
    const rewardScale = (1 + (this.currentZone - 1) * 0.4) * wagonMult;
    if (roll === 1) {
      this.activeContract = {
        id: `c_${this.contractCounter}`,
        kind: 'fell',
        title: 'Clear Timber Rush: Fell 8 Pines',
        progress: 0,
        target: 8,
        timeRemaining: 55,
        rewardCash: Math.round(65 * rewardScale),
        rewardXp: 26,
      };
    } else if (roll === 2) {
      this.activeContract = {
        id: `c_${this.contractCounter}`,
        kind: 'toss',
        title: 'River Rapids Blitz: Toss 5 Logs ([G] / Toss)',
        progress: 0,
        target: 5,
        timeRemaining: 50,
        rewardCash: Math.round(70 * rewardScale),
        rewardXp: 28,
      };
    } else {
      this.activeContract = {
        id: `c_${this.contractCounter}`,
        kind: 'deliver',
        title: 'Mill Quota: Mill or Float 6 Logs',
        progress: 0,
        target: 6,
        timeRemaining: 60,
        rewardCash: Math.round(85 * rewardScale),
        rewardXp: 32,
      };
    }
  }

  private advanceContract(kind: 'fell' | 'deliver' | 'toss', amount: number) {
    if (!this.activeContract || this.activeContract.kind !== kind) return;
    this.activeContract.progress = Math.min(
      this.activeContract.target,
      this.activeContract.progress + amount,
    );
    if (this.activeContract.progress >= this.activeContract.target) {
      const bonusCash = this.activeContract.rewardCash;
      const bonusXp = this.activeContract.rewardXp;
      this.cash += bonusCash;
      this.totalEarned += bonusCash;
      this.grantXp(bonusXp);
      this.boostFever(0.4);
      soundEngine.playRelic();
      this.onToast({
        title: `CONTRACT COMPLETE! +$${bonusCash}`,
        subtitle: `+${bonusXp} XP & Fever Multiplier boosted to x${this.feverMult.toFixed(2)}`,
        tone: 'emerald',
      });
      this.activeContract = null;
      this.contractCooldown = 4.5;
      this.checkZoneCompletion();
    }
  }

  private updateContracts(dt: number) {
    if (this.activeContract) {
      this.activeContract.timeRemaining -= dt;
      if (this.activeContract.timeRemaining <= 0) {
        this.activeContract = null;
        this.contractCooldown = 4.5;
      }
    } else {
      this.contractCooldown -= dt;
      if (this.contractCooldown <= 0) {
        this.rollNewContract();
      }
    }
  }

  private clearAllLogjams() {
    for (const j of this.logjams) {
      disposeObjectTree(j.mesh);
      this.logjamGroup.remove(j.mesh);
    }
    this.logjams.length = 0;
  }

  private updateLogjamSpawns(dt: number) {
    const diff = getDifficultyProfile(this.sessionPlaySeconds);
    if (!diff.hazardsEnabled) return;
    this.logjamSpawnTimer -= dt;
    if (this.logjamSpawnTimer > 0) return;
    this.logjamSpawnTimer = Math.round(38 * diff.hazardIntervalMult);
    if (this.logjams.length >= 2) return;
    const hasRiverLogs = this.logs.some((l) => l.active && Math.abs(l.x) <= RIVER_HALF_WIDTH);
    if (!hasRiverLogs) return;

    const candidates = this.envProps.riverRocks.filter(
      (r) => r.z > -42 && r.z < SAWMILL_POS.z - 8 && !this.logjams.some((j) => Math.hypot(j.x - r.x, j.z - r.z) < 4),
    );
    if (candidates.length === 0) return;
    const rock = candidates[Math.floor(Math.random() * candidates.length)];

    const group = new THREE.Group();
    group.position.set(rock.x, 0.25, rock.z);
    const jamMat = new THREE.MeshLambertMaterial({ color: 0x7c3e1d });
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 2.3), jamMat);
      m.position.set((k - 1) * 0.42, 0.22 + (k % 2) * 0.2, 0);
      m.rotation.set(0.18 * (k - 1), k * 0.85, 0.12);
      group.add(m);
    }
    const ringGeo = new THREE.RingGeometry(1.7, 2.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.position.y = 0.05;
    group.add(ring);
    this.logjamGroup.add(group);
    this.logjams.push({ x: rock.x, z: rock.z, hp: 3.6, maxHp: 3.6, mesh: group });
    this.onToast({
      title: 'RIVER LOGJAM DETECTED!',
      subtitle: 'Chop the jammed boulder in the rapids to release backed-up logs!',
      tone: 'amber',
    });
  }

  private updateChopping(dt: number) {
    if (this.stunnedTimer > 0) {
      this.isChoppingNow = false;
      return;
    }
    const activeChop =
      this.isChoppingInput ||
      this.autoChop ||
      this.keys.has('KeyE') ||
      this.touchChopping;
    if (!activeChop) {
      this.isChoppingNow = false;
      return;
    }

    const aimX = -Math.sin(this.playerYaw);
    const aimZ = -Math.cos(this.playerYaw);
    const reach = this.getEffectiveReach();
    const power = this.getEffectiveChopPower() * dt;

    // Allow chopping active River Logjams clear!
    for (let j = this.logjams.length - 1; j >= 0; j--) {
      const jam = this.logjams[j];
      if (Math.hypot(jam.x - this.playerPos.x, jam.z - this.playerPos.z) <= reach + 1.1) {
        this.isChoppingNow = true;
        soundEngine.playChopTick(TOOL_MAP[this.equippedTool].isMotorized);
        jam.hp -= power;
        this.spawnParticles(jam.x, jam.z, 2, 0xf97316);
        if (jam.hp <= 0) {
          disposeObjectTree(jam.mesh);
          this.logjamGroup.remove(jam.mesh);
          this.logjams.splice(j, 1);
          const reward = 32 * this.currentZone;
          this.cash += reward;
          this.totalEarned += reward;
          this.grantXp(20);
          this.boostFever(0.35);
          for (const l of this.logs) {
            if (l.active && Math.abs(l.x) <= RIVER_HALF_WIDTH && Math.hypot(l.x - jam.x, l.z - jam.z) < 4.5) {
              l.vz = 9.5;
            }
          }
          soundEngine.playSawmillCash();
          this.spawnParticles(jam.x, jam.z, 8, 0xbae6fd);
          this.onToast({
            title: `LOGJAM CLEARED! +$${reward}`,
            subtitle: 'River rapids surging downstream • Fever boosted!',
            tone: 'cyan',
          });
          this.checkZoneCompletion();
        }
        return;
      }
    }

    const dominoExtra = this.skills.fell_domino || 0;
    const { damageDone, felledTrees, changedByZone, primaryHit } = this.field.chopAt(
      this.currentZone,
      this.playerPos.x,
      this.playerPos.z,
      reach,
      power,
      aimX,
      aimZ,
      dominoExtra,
    );

    if (damageDone > 0) {
      this.isChoppingNow = true;
      soundEngine.playChopTick(TOOL_MAP[this.equippedTool].isMotorized);

      if (primaryHit) {
        this.currentTargetTree = {
          name: TREE_KIND_META[primaryHit.kind].name,
          kind: primaryHit.kind,
          hp: primaryHit.hp,
          maxHp: primaryHit.initialHp,
        };
      }

      for (const [z, indices] of changedByZone.entries()) {
        const data = this.field.zones.get(z);
        const slot = this.renderedZones.get(z);
        if (!data || !slot) continue;
        for (const idx of indices) {
          this.updateSingleTree(data, slot, idx);
        }
        slot.trunkMesh.instanceMatrix.needsUpdate = true;
        slot.crownMesh.instanceMatrix.needsUpdate = true;
      }

      if (felledTrees.length > 0) {
        let maxDepth = 1;
        this.advanceContract('fell', felledTrees.length);
        this.boostFever(0.18 + Math.min(0.25, (felledTrees.length - 1) * 0.1));

        for (const ft of felledTrees) {
          if (ft.chainDepth > maxDepth) maxDepth = ft.chainDepth;
          const zoneMult = this.field.zones.get(ft.zone)?.logValueMult ?? 1;
          const rareMeta = TREE_KIND_META[ft.treeKind];
          if (this.fallingTrees.length < this.MAX_FALLING) {
            this.fallingTrees.push({
              x: ft.x,
              z: ft.z,
              scale: ft.scale,
              treeKind: ft.treeKind,
              dirX: ft.fallDirX,
              dirZ: ft.fallDirZ,
              progress: 0,
              logsYield: ft.logsYield,
              valueMult: zoneMult * rareMeta.valueMult,
            });
          }

          if (ft.treeKind === 1) {
            this.boostFever(0.35);
            this.onToast({
              title: '✨ GOLDEN PINE FELLED!',
              subtitle: 'Pick up glowing high-value golden logs (3.4x cash)!',
              tone: 'amber',
            });
          } else if (ft.treeKind === 2) {
            this.grantXp(20);
            this.surgeCooldown = Math.max(0, this.surgeCooldown - 6);
            this.boostFever(0.3);
            this.onToast({
              title: '🟠 AMBER SAP PINE!',
              subtitle: '+20 Bonus XP & -6s Timber Surge cooldown!',
              tone: 'emerald',
            });
          } else if (ft.treeKind === 3) {
            this.boostFever(0.45);
            this.onToast({
              title: '🪨 ANCIENT IRONWOOD FELLED!',
              subtitle: 'Massive timber drop (4.2x value) — watch the fall corridor!',
              tone: 'cyan',
            });
          }

          const sparkCol = ft.treeKind === 1 ? 0xfacc15 : ft.treeKind === 2 ? 0xfb923c : 0x854d0e;
          this.spawnParticles(ft.x, ft.z, 4, sparkCol);
          this.spawnParticles(ft.x + ft.fallDirX * 2.2, ft.z + ft.fallDirZ * 2.2, 3, 0x22c55e);
        }
        this.dominoCombo = Math.min(8, Math.max(this.dominoCombo, felledTrees.length, maxDepth));
        this.dominoTimer = 3.0;
        if (this.dominoCombo > this.bestDominoChain) this.bestDominoChain = this.dominoCombo;
        soundEngine.playTreeFall(this.dominoCombo);
        if (felledTrees.length >= 2) {
          this.onToast({
            title: `DOMINO FELL x${felledTrees.length}!`,
            subtitle: 'Step clear of the amber fall zones!',
            tone: 'amber',
          });
        }
      } else {
        const hitColor =
          primaryHit?.kind === 1
            ? 0xfacc15
            : primaryHit?.kind === 2
              ? 0xfb923c
              : primaryHit?.kind === 3
                ? 0x94a3b8
                : 0xd97706;
        this.spawnParticles(
          this.playerPos.x + aimX * 1.1,
          this.playerPos.z + aimZ * 1.1,
          2,
          hitColor,
        );
      }

      this.clearedPctCache = this.field.getZoneClearedPct(this.currentZone);
      this.checkZoneCompletion();
    } else {
      this.isChoppingNow = false;
    }
  }

  private updateFallingTrees(dt: number) {
    if (this.fallingTrees.length === 0) {
      if (this.fallingTrunkMesh.count !== 0) {
        this.fallingTrunkMesh.count = 0;
        this.fallingCrownMesh.count = 0;
        this.dangerZoneMesh.count = 0;
      }
      return;
    }

    const maxR = getZoneBounds(this.currentZone).outerRadius - 1.2;

    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const f = this.fallingTrees[i];
      // Slow 2.0-second visible fall so player can read the fall corridor and dodge!
      f.progress += dt * 0.5;
      if (f.progress >= 1.0) {
        // Check if player got struck inside the falling trunk corridor
        const dx = this.playerPos.x - f.x;
        const dz = this.playerPos.z - f.z;
        const trunkLen = 9.5 * f.scale;
        const along = dx * f.dirX + dz * f.dirZ;
        const perp = dx * -f.dirZ + dz * f.dirX;
        if (along >= 0.85 && along <= trunkLen && Math.abs(perp) <= 1.25) {
          const knockSide = perp >= 0 ? 1 : -1;
          this.playerPos.x += -f.dirZ * knockSide * 2.2;
          this.playerPos.z += f.dirX * knockSide * 2.2;
          const pDist = Math.hypot(this.playerPos.x, this.playerPos.z);
          if (pDist > maxR) {
            this.playerPos.x = (this.playerPos.x / pDist) * maxR;
            this.playerPos.z = (this.playerPos.z / pDist) * maxR;
          }
          if (this.carriedLogs > 0) {
            this.carriedLogs -= 1;
            this.dropSingleLog(
              this.playerPos.x - f.dirZ * knockSide * 1.1,
              this.playerPos.z + f.dirX * knockSide * 1.1,
              f.valueMult,
              1.4,
            );
          }
          this.stunnedTimer = Math.max(this.stunnedTimer, 1.5);
          this.feverMult = 1.0;
          this.feverTimer = 0;
          this.isChoppingNow = false;
          soundEngine.playTreeFall(2);
          this.spawnParticles(this.playerPos.x, this.playerPos.z, 8, 0xef4444);
          this.onToast({
            title: 'CRUSHED BY FALLING TIMBER!',
            subtitle: 'Dodge the warning strip! Stunned 1.5s & dropped 1 log.',
            tone: 'rose',
          });
        }

        // Ground impact leaves stationary logs alongside trunk
        this.spawnTimberLogs(f);
        this.fallingTrees[i] = this.fallingTrees[this.fallingTrees.length - 1];
        this.fallingTrees.pop();
      }
    }

    const cnt = this.fallingTrees.length;
    this.fallingTrunkMesh.count = cnt;
    this.fallingCrownMesh.count = cnt;
    this.dangerZoneMesh.count = cnt;
    for (let i = 0; i < cnt; i++) {
      const f = this.fallingTrees[i];
      const t = f.progress;
      const angle = t * t * (0.25 + 0.75 * t) * (Math.PI / 2);
      const yaw = Math.atan2(f.dirX, f.dirZ);
      this.dummy.position.set(f.x, 0.1, f.z);
      this.dummy.rotation.order = 'YXZ';
      this.dummy.rotation.set(angle, yaw, 0);
      this.dummy.scale.set(f.scale, f.scale, f.scale);
      this.dummy.updateMatrix();
      this.dummy.rotation.order = 'XYZ';
      this.fallingTrunkMesh.setMatrixAt(i, this.dummy.matrix);
      this.fallingCrownMesh.setMatrixAt(i, this.dummy.matrix);

      // Ground danger strip ahead of falling tree (amber -> crimson near impact)
      this.dummy.position.set(f.x, 0.08, f.z);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(0.95 + f.scale * 0.15, 1, 9.5 * f.scale);
      this.dummy.updateMatrix();
      this.dangerZoneMesh.setMatrixAt(i, this.dummy.matrix);
      this._pColor.setHex(t >= 0.62 ? 0xef4444 : 0xf59e0b);
      this.dangerZoneMesh.setColorAt(i, this._pColor);
    }
    this.fallingTrunkMesh.instanceMatrix.needsUpdate = true;
    this.fallingCrownMesh.instanceMatrix.needsUpdate = true;
    this.dangerZoneMesh.instanceMatrix.needsUpdate = true;
    if (this.dangerZoneMesh.instanceColor) this.dangerZoneMesh.instanceColor.needsUpdate = true;
  }

  private dropSingleLog(x: number, z: number, valueMult: number, pickupCooldown: number) {
    let slot: TimberLog | null = null;
    for (let i = 0; i < this.logs.length; i++) {
      if (!this.logs[i].active) {
        slot = this.logs[i];
        break;
      }
    }
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = 0.35;
    slot.z = z;
    slot.vx = 0;
    slot.vy = 0;
    slot.vz = 0;
    slot.yaw = Math.random() * Math.PI;
    slot.valueMult = valueMult;
    slot.dominoMult = 1;
    slot.pickupCooldown = pickupCooldown;
    slot.fromFallenTree = false;
  }

  private spawnTimberLogs(f: FallingTreeAnim) {
    const dominoMult = 1 + Math.max(0, this.dominoCombo - 1) * 0.2;
    const baseYaw = Math.atan2(f.dirX, f.dirZ);
    for (let k = 0; k < f.logsYield; k++) {
      const dist = 2.0 + k * 1.9;
      const lx = f.x + f.dirX * dist + (k % 2 === 0 ? 0.3 : -0.3) * -f.dirZ;
      const lz = f.z + f.dirZ * dist + (k % 2 === 0 ? 0.3 : -0.3) * f.dirX;
      let slot: TimberLog | null = null;
      for (let i = 0; i < this.logs.length; i++) {
        if (!this.logs[i].active) {
          slot = this.logs[i];
          break;
        }
      }
      if (!slot) continue;
      slot.active = true;
      slot.x = lx;
      slot.z = lz;
      slot.y = 0.25;
      slot.vx = 0;
      slot.vy = 0;
      slot.vz = 0;
      slot.yaw = baseYaw + ((k % 3) - 1) * 0.16;
      slot.valueMult = f.valueMult;
      slot.dominoMult = dominoMult;
      slot.pickupCooldown = 0.25;
      slot.fromFallenTree = true;
    }
  }

  private updateRiverLogs(dt: number) {
    const currentSpeed = 4.8 * (1 + (this.skills.riv_current || 0) * 0.2);
    const dodgeStrength = 2.4 + (this.skills.riv_skim || 0) * 1.8;
    const autoEdgePush = (this.skills.riv_autopush || 0) >= 1;
    let activeCount = 0;

    for (let i = 0; i < this.logs.length; i++) {
      const l = this.logs[i];
      if (!l.active) continue;
      if (l.pickupCooldown > 0) l.pickupCooldown = Math.max(0, l.pickupCooldown - dt);

      const inRiver = Math.abs(l.x) <= RIVER_HALF_WIDTH;
      if (!inRiver) {
        // Ballistic hop for tossed logs, plus gentle friction so logs stay where they land on bank!
        if (l.y > 0.25 || l.vy > 0) {
          l.vy -= 14.5 * dt;
          l.y += l.vy * dt;
          if (l.y <= 0.25) {
            l.y = 0.25;
            l.vy = 0;
          }
        }
        if (autoEdgePush && Math.abs(l.x) < RIVER_HALF_WIDTH + 3.8 && Math.abs(l.vx) < 0.4) {
          const toRiver = l.x > 0 ? -1 : 1;
          l.vx += toRiver * 2.8 * dt;
        }
        l.vx *= Math.exp(-3.4 * dt);
        l.vz *= Math.exp(-3.4 * dt);
        l.x += l.vx * dt;
        l.z += l.vz * dt;
        if (Math.abs(l.x) <= RIVER_HALF_WIDTH) {
          l.y = 0.14;
          l.vy = 0;
          soundEngine.playSplash();
          this.spawnParticles(l.x, l.z, 5, 0xbae6fd);
        }
      } else {
        // Rushing river current South (+Z) toward Sawmill (unless blocked by a Logjam!)
        l.y = 0.14;
        let blockedByJam = false;
        for (let jIdx = 0; jIdx < this.logjams.length; jIdx++) {
          const jam = this.logjams[jIdx];
          if (l.z <= jam.z && jam.z - l.z < 3.0 && Math.abs(l.x - jam.x) < 3.4) {
            blockedByJam = true;
            break;
          }
        }
        l.vz = blockedByJam ? 0.15 : currentSpeed;
        l.vx *= Math.exp(-3.0 * dt);
        for (let rIdx = 0; rIdx < this.envProps.riverRocks.length; rIdx++) {
          const rock = this.envProps.riverRocks[rIdx];
          const dx = l.x - rock.x;
          const dz = l.z - rock.z;
          const minD = rock.radius + 0.55;
          if (dx * dx + dz * dz < minD * minD) {
            const steer = dx >= 0 ? 1 : -1;
            l.vx += steer * dodgeStrength * dt * 8;
            l.vz *= 0.65;
          }
        }
        const pdx = l.x - this.playerPos.x;
        const pdz = l.z - this.playerPos.z;
        if (pdx * pdx + pdz * pdz < 2.2 * 2.2) {
          l.vx += (l.x > 0 ? -0.4 : 0.4) * dt * 6;
          l.vz += 2.2 * dt;
        }
        l.x = THREE.MathUtils.clamp(l.x + l.vx * dt, -RIVER_HALF_WIDTH + 0.4, RIVER_HALF_WIDTH - 0.4);
        l.z += l.vz * dt;
      }

      // Check Sawmill arrival!
      if (l.z >= SAWMILL_POS.z - 2.0 && Math.abs(l.x) <= 5.5) {
        l.active = false;
        const payout = this.getEffectiveLogValue() * l.valueMult * l.dominoMult * this.feverMult;
        this.cash += payout;
        this.totalEarned += payout;
        this.totalLogsDelivered += 1;
        this.boostFever(0.12);
        this.advanceContract('deliver', 1);
        this.grantXp(4.5);
        soundEngine.playSawmillCash();
        this.spawnParticles(SAWMILL_POS.x, SAWMILL_POS.z - 1.5, 4, 0xfde047);
        this.spawnParticles(SAWMILL_POS.x + 1.4, SAWMILL_POS.z, 2, 0xd97706);
        this.checkZoneCompletion();
        continue;
      }

      // Manual bank log pickup when player walks over felled logs
      if (!inRiver && l.pickupCooldown <= 0 && this.carriedLogs < this.getCarryCapacity()) {
        if (Math.hypot(l.x - this.playerPos.x, l.z - this.playerPos.z) < 2.2) {
          l.active = false;
          this.carriedLogs += 1;
          soundEngine.playChopTick(false);
          continue;
        }
      }

      this.dummy.position.set(l.x, inRiver ? 0.14 : l.y, l.z);
      this.dummy.rotation.set(0, inRiver ? 0.12 * Math.sin(l.z * 0.5) : l.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.logMesh.setMatrixAt(activeCount++, this.dummy.matrix);
    }

    this.logMesh.count = activeCount;
    if (activeCount > 0) {
      this.logMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCrew(dt: number, elapsed: number) {
    const opts = this._crewOpts;
    opts.enabled = this.hasBeaverCrew;
    opts.speed = 6.5 * (1 + (this.crewUpgrades.crewSpeed || 0) * 0.25);
    opts.perTripLogs = 1 + (this.crewUpgrades.crewStrength || 0);
    this.crew.update(dt, elapsed, opts);
  }

  private updateRelics(dt: number, elapsed: number) {
    const hasFlare = (this.skills.trail_beacon || 0) >= 1;
    this.relicCheckTimer += dt;
    const check = this.relicCheckTimer >= 0.35;
    if (check) this.relicCheckTimer = 0;

    const maxR = getZoneBounds(this.currentZone).outerRadius;

    for (const r of this.relics) {
      if (r.collected) continue;
      const entry = this.relicMeshes.get(r.def.id);
      if (!entry) continue;

      const inZone = Math.hypot(r.x, r.z) <= maxR;
      entry.beacon.visible = hasFlare && inZone;

      if (!r.revealed && check && inZone) {
        if (this.field.getLocalTreeDensityAt(r.x, r.z, this.currentZone) <= 0.25) {
          r.revealed = true;
          this.onToast({
            title: `Camp Relic Uncovered: ${r.def.name}!`,
            subtitle: 'Walk over it to claim your reward!',
            tone: 'amber',
          });
        }
      }

      if (r.revealed) {
        entry.group.visible = true;
        entry.group.rotation.y = elapsed * 1.6;
        entry.group.position.y = 0.55 + Math.sin(elapsed * 2.8) * 0.1;

        if (Math.hypot(this.playerPos.x - r.x, this.playerPos.z - r.z) <= 2.6) {
          r.collected = true;
          this.foundRelicIds.add(r.def.id);
          entry.group.visible = false;
          entry.beacon.visible = false;

          const mult = 1 + (this.skills.mill_relic || 0) * 0.35;
          const cashReward = Math.round(r.def.rewardCash * mult);
          this.cash += cashReward;
          this.totalEarned += cashReward;
          this.grantXp(r.def.rewardXp);
          soundEngine.playRelic();

          this.onToast({
            title: `Recovered: ${r.def.name}`,
            subtitle: `+$${cashReward} & +${r.def.rewardXp} XP • "${r.def.lore}"`,
            tone: 'emerald',
          });
          this.checkZoneCompletion();
          this.saveGame();
          this.emitStats();
        }
      }
    }
  }

  private updateEnvironment(dt: number, elapsed: number) {
    this.envProps.sawBlade.rotation.x += dt * 10;
    if (this.envProps.sawBlade2.visible) {
      this.envProps.sawBlade2.rotation.x -= dt * 12;
    }
    this.envProps.clouds.position.x = Math.sin(elapsed * 0.025) * 20;
    (this.envProps.millRing.material as THREE.MeshBasicMaterial).opacity =
      0.4 + Math.sin(elapsed * 3) * 0.18;

    this.riverTex.offset.y = -(elapsed * 0.85) % 1;

    this.envProps.millBoard.update(
      this.totalLogsDelivered,
      this.getEffectiveLogValue(),
      this.clearedPctCache,
      this.bestDominoChain,
    );
  }

  private spawnParticles(wx: number, wz: number, count: number, colorHex: number) {
    for (let i = 0; i < count; i++) {
      const slot =
        this.particleCount < this.MAX_PARTICLES
          ? this.particleCount++
          : Math.floor(Math.random() * this.MAX_PARTICLES);
      const p = this.particles[slot];
      p.x = wx + (Math.random() - 0.5) * 1.0;
      p.y = 0.5 + Math.random() * 0.7;
      p.z = wz + (Math.random() - 0.5) * 1.0;
      p.vx = (Math.random() - 0.5) * 2.8;
      p.vy = 1.8 + Math.random() * 2.4;
      p.vz = (Math.random() - 0.5) * 2.8;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.35;
      p.colorHex = colorHex;
    }
  }

  private updateParticles(dt: number) {
    if (this.particleCount === 0) return;
    for (let i = this.particleCount - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        const lastIdx = this.particleCount - 1;
        if (i !== lastIdx) {
          const tmp = this.particles[i];
          this.particles[i] = this.particles[lastIdx];
          this.particles[lastIdx] = tmp;
        }
        this.particleCount = lastIdx;
        continue;
      }
      p.vy -= 7.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    this.particleMesh.count = this.particleCount;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      const s = 1 - p.life / p.maxLife;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this._pColor.setHex(p.colorHex);
      this.particleMesh.setColorAt(i, this._pColor);
    }

    if (this.particleCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private emitStats() {
    const distMill = Math.hypot(
      this.playerPos.x - SAWMILL_POS.x,
      this.playerPos.z - SAWMILL_POS.z,
    );
    const maxR = getZoneBounds(this.currentZone).outerRadius;

    let nearestRelic: number | null = null;
    if ((this.skills.trail_sonar || 0) >= 1) {
      const sonarMax = this.skills.trail_sonar >= 2 ? 32 : 18;
      let best = Number.POSITIVE_INFINITY;
      for (const r of this.relics) {
        if (r.collected || Math.hypot(r.x, r.z) > maxR) continue;
        const d = Math.hypot(this.playerPos.x - r.x, this.playerPos.z - r.z);
        if (d <= sonarMax && d < best) best = d;
      }
      if (best < Number.POSITIVE_INFINITY) nearestRelic = best;
    }

    let riverLogs = 0;
    for (let i = 0; i < this.logs.length; i++) {
      if (this.logs[i].active) riverLogs++;
    }

    this.onStatsUpdate({
      cash: this.cash,
      totalEarned: this.totalEarned,
      totalLogsDelivered: this.totalLogsDelivered,
      carriedLogs: this.carriedLogs,
      carryCapacity: this.getCarryCapacity(),
      riverLogsCount: riverLogs,
      activeLogjams: this.logjams.length,
      zoneClearedPct: this.clearedPctCache,
      currentZone: this.currentZone,
      totalZones: TOTAL_ZONES,
      zoneUnlockCost: getZoneUnlockCost(this.currentZone),
      pendingZoneUnlock: this.pendingZoneUnlock,
      allZonesCleared: this.allZonesCleared,
      level: this.level,
      xp: this.xp,
      xpToNext: xpNeededForLevel(this.level),
      skillPoints: this.skillPoints,
      characterId: this.characterId,
      equippedTool: this.equippedTool,
      unlockedTools: Array.from(this.unlockedTools),
      upgrades: { ...this.upgrades },
      sawmillUpgrades: { ...this.sawmillUpgrades },
      hasBeaverCrew: this.hasBeaverCrew,
      crewUpgrades: { ...this.crewUpgrades },
      crewStateLabel: this.crew.getStateLabel(),
      crewCycles: this.crew.cyclesCompleted,
      skills: { ...this.skills },
      foundRelicIds: Array.from(this.foundRelicIds),
      nearSawmill: distMill <= SAWMILL_INTERACT_RADIUS,
      nearRelicDistance: nearestRelic,
      surgeActive: this.surgeActive,
      surgeCooldown: this.surgeCooldown,
      stunnedRemaining: this.stunnedTimer,
      feverMult: this.feverMult,
      feverRemaining: this.feverTimer,
      bearNearbyDistance: this.bear.nearbyDistance,
      targetTree: this.currentTargetTree ? { ...this.currentTargetTree } : null,
      activeContract: this.activeContract
        ? {
            id: this.activeContract.id,
            title: this.activeContract.title,
            progress: this.activeContract.progress,
            target: this.activeContract.target,
            timeRemaining: this.activeContract.timeRemaining,
            rewardCash: this.activeContract.rewardCash,
            rewardXp: this.activeContract.rewardXp,
          }
        : null,
      isPlaying: this.isActivePlay(),
      isTouchDevice: this.isTouchDevice,
      povMode: this.povMode,
      effectiveChopPower: this.getEffectiveChopPower(),
      effectiveReach: this.getEffectiveReach(),
      effectiveLogValue: this.getEffectiveLogValue(),
      effectiveSpeed: this.getEffectiveSpeed(),
      dominoCombo: this.dominoCombo,
      bestDominoChain: this.bestDominoChain,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      zoneRadius: maxR,
      sawmillDistance: distMill,
    });
  }
}
