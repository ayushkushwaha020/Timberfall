export type PovMode = 'first' | 'second' | 'third';

export type CharacterId =
  | 'classic_logger'
  | 'emerald_warden'
  | 'midnight_sawyer'
  | 'gold_prospector';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  tagline: string;
  flannelBase: string;
  flannelDark: string;
  flannelAccent: string;
  denimColor: number;
  hatColor: number;
  hatTrimColor: number;
  beardColor: number;
  skinColor: number;
  packColor: number;
  swatchHex: string;
  hatStyle: 'hardhat' | 'forester' | 'beanie' | 'cowboy';
}

export type ToolId =
  | 'hatchet'
  | 'felling_axe'
  | 'chainsaw'
  | 'twin_saw'
  | 'harvester_rig';

export interface ToolDef {
  id: ToolId;
  name: string;
  cost: number;
  chopPower: number;
  chopRadius: number;
  moveSpeed: number;
  isMotorized: boolean;
  tagline: string;
  color: string;
}

export type UpgradeId = 'edge' | 'reach' | 'carry' | 'bounty' | 'boots';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export type CrewUpgradeId = 'crewSpeed' | 'crewStrength' | 'crewBonus';

export interface CrewUpgradeDef {
  id: CrewUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export type SawmillUpgradeId = 'sorterChute' | 'dryingKiln' | 'millWagon';

export interface SawmillUpgradeDef {
  id: SawmillUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export type TreeKind = 0 | 1 | 2 | 3; // 0: Pine, 1: Golden Pine, 2: Amber Sap Pine, 3: Ancient Ironwood

export interface TargetTreeInfo {
  name: string;
  kind: TreeKind;
  hp: number;
  maxHp: number;
}

export interface LoggingContractSnapshot {
  id: string;
  title: string;
  progress: number;
  target: number;
  timeRemaining: number;
  rewardCash: number;
  rewardXp: number;
}

export type SkillBranch = 'felling' | 'river' | 'sawmill' | 'trail';

export interface SkillDef {
  id: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3;
  name: string;
  description: string;
  maxRank: number;
  costPerRank: number;
  requires?: string;
}

export interface RelicDef {
  id: string;
  name: string;
  lore: string;
  rewardCash: number;
  rewardXp: number;
  color: string;
  shape: 'axehead' | 'lantern' | 'compass' | 'gem';
}

export interface RelicInstance {
  def: RelicDef;
  x: number;
  z: number;
  collected: boolean;
  revealed: boolean;
}

export interface ToastItem {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'amber' | 'emerald' | 'cyan' | 'rose';
}

export interface GameStatsSnapshot {
  cash: number;
  totalEarned: number;
  totalLogsDelivered: number;
  carriedLogs: number;
  carryCapacity: number;
  riverLogsCount: number;
  activeLogjams: number;
  zoneClearedPct: number;
  currentZone: number;
  totalZones: number;
  zoneUnlockCost: number;
  pendingZoneUnlock: boolean;
  allZonesCleared: boolean;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  characterId: CharacterId;
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  sawmillUpgrades: Record<SawmillUpgradeId, number>;
  hasBeaverCrew: boolean;
  crewUpgrades: Record<CrewUpgradeId, number>;
  beaverFleet: Record<CrewUpgradeId, number>[];
  crewStateLabel: string;
  crewCycles: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  nearSawmill: boolean;
  nearRelicDistance: number | null;
  surgeActive: number;
  surgeCooldown: number;
  stunnedRemaining: number;
  feverMult: number;
  feverRemaining: number;
  bearNearbyDistance: number | null;
  targetTree: TargetTreeInfo | null;
  activeContract: LoggingContractSnapshot | null;
  isPlaying: boolean;
  isTouchDevice: boolean;
  povMode: PovMode;
  effectiveChopPower: number;
  effectiveReach: number;
  effectiveLogValue: number;
  effectiveSpeed: number;
  dominoCombo: number;
  bestDominoChain: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zoneRadius: number;
  sawmillDistance: number;
}
