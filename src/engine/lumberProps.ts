import * as THREE from 'three';
import { TOOL_MAP } from '../data/gameData';
import { ToolId } from '../types/game';
import { RIVER_HALF_WIDTH, SAWMILL_INTERACT_RADIUS, SAWMILL_POS } from './forestField';
import { createSawmillPlankTexture, SawmillDisplayBoard } from './proceduralTextures';

export interface RiverRock {
  x: number;
  z: number;
  radius: number;
}

export class LumberjackRig {
  public readonly root = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private armRightPivot = new THREE.Group();
  private legLeft!: THREE.Mesh;
  private legRight!: THREE.Mesh;
  private carriedLogMesh!: THREE.Mesh;
  private chopRing!: THREE.Mesh;
  private aimArrow!: THREE.Mesh;
  private toolGroup = new THREE.Group();
  private sawChain: THREE.Object3D | null = null;
  private swingPhase = 0;

  constructor() {
    this.buildCharacter();
    this.setTool('hatchet');
  }

  private buildCharacter() {
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.chopRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.chopRing.position.y = 0.06;
    this.root.add(this.chopRing);

    const arrowGeo = new THREE.ConeGeometry(0.28, 0.72, 3);
    arrowGeo.rotateY(Math.PI / 4);
    arrowGeo.rotateX(-Math.PI / 2);
    this.aimArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }),
    );
    this.aimArrow.position.set(0, 0.14, -1.65);
    this.root.add(this.aimArrow);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf1bfa0 });
    const flannelMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const denimMat = new THREE.MeshLambertMaterial({ color: 0x1e3a5f });
    const bootMat = new THREE.MeshLambertMaterial({ color: 0x451a03 });
    const beardMat = new THREE.MeshLambertMaterial({ color: 0x3f2314 });
    const hatMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.24, 0.65, 0.24);
    this.legLeft = new THREE.Mesh(legGeo, denimMat);
    this.legLeft.position.set(-0.16, 0.36, 0);
    this.legLeft.castShadow = true;
    this.legRight = new THREE.Mesh(legGeo, denimMat);
    this.legRight.position.set(0.16, 0.36, 0);
    this.legRight.castShadow = true;

    const bootGeo = new THREE.BoxGeometry(0.26, 0.18, 0.32);
    for (const lx of [-0.16, 0.16]) {
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(lx, 0.09, -0.02);
      this.bodyGroup.add(boot);
    }

    // Torso (red flannel + overalls)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), flannelMat);
    torso.position.set(0, 1.02, 0);
    torso.castShadow = true;

    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.39), denimMat);
    bib.position.set(0, 0.92, 0);

    // Head + Beard + Logger Helmet
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
    head.position.set(0, 1.62, 0);
    head.castShadow = true;

    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.24), beardMat);
    beard.position.set(0, 1.48, -0.14);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), hatMat);
    helmet.position.set(0, 1.84, 0);

    // Left Arm
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.2), flannelMat);
    leftArm.position.set(-0.43, 1.04, 0);
    leftArm.castShadow = true;

    // Right Arm Pivot (holds tool)
    this.armRightPivot.position.set(0.43, 1.32, 0);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.2), flannelMat);
    rightArm.position.set(0, -0.26, -0.08);
    rightArm.castShadow = true;
    this.toolGroup.position.set(0, -0.52, -0.25);
    this.armRightPivot.add(rightArm, this.toolGroup);

    // Carried Log Stack on shoulders/back
    this.carriedLogMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1.25, 8),
      new THREE.MeshLambertMaterial({ color: 0x92400e }),
    );
    this.carriedLogMesh.rotation.z = Math.PI / 2;
    this.carriedLogMesh.position.set(0, 1.28, 0.34);
    this.carriedLogMesh.visible = false;

    this.bodyGroup.add(
      this.legLeft,
      this.legRight,
      torso,
      bib,
      head,
      beard,
      helmet,
      leftArm,
      this.armRightPivot,
      this.carriedLogMesh,
    );
    this.root.add(this.bodyGroup);
  }

  public setTool(toolId: ToolId) {
    this.disposeGroup(this.toolGroup);
    while (this.toolGroup.children.length > 0) {
      this.toolGroup.remove(this.toolGroup.children[0]);
    }
    this.sawChain = null;

    const def = TOOL_MAP[toolId];
    const handleMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const bladeMat = new THREE.MeshPhongMaterial({
      color: def.color,
      shininess: 90,
      specular: 0xe2e8f0,
    });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

    if (!def.isMotorized) {
      const len = toolId === 'hatchet' ? 0.62 : 0.95;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), handleMat);
      shaft.position.set(0, 0, -len * 0.42);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(toolId === 'felling_axe' ? 0.36 : 0.22, 0.24, 0.14),
        bladeMat,
      );
      head.position.set(0, 0, -len * 0.85);
      this.toolGroup.add(shaft, head);
    } else {
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.42), bladeMat);
      motor.position.set(0, 0.02, -0.15);
      const barLen = toolId === 'harvester_rig' ? 1.1 : toolId === 'twin_saw' ? 0.9 : 0.72;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, barLen), darkMat);
      bar.position.set(0, 0.02, -0.35 - barLen * 0.45);
      this.toolGroup.add(motor, bar);
      if (toolId === 'twin_saw' || toolId === 'harvester_rig') {
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, barLen), darkMat);
        bar2.position.set(0.14, 0.02, -0.35 - barLen * 0.45);
        this.toolGroup.add(bar2);
      }
      this.sawChain = bar;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      speedNorm: number;
      isChopping: boolean;
      carriedLogs: number;
      reachRadius: number;
      surgeActive: boolean;
      firstPerson: boolean;
    },
  ) {
    this.bodyGroup.visible = !opts.firstPerson;

    if (opts.speedNorm > 0.05) {
      const walk = Math.sin(elapsed * 11 * Math.min(1.4, opts.speedNorm)) * 0.55;
      this.legLeft.rotation.x = walk;
      this.legRight.rotation.x = -walk;
    } else {
      this.legLeft.rotation.x *= Math.exp(-10 * dt);
      this.legRight.rotation.x *= Math.exp(-10 * dt);
    }

    if (opts.isChopping) {
      this.swingPhase += dt * 13;
      this.armRightPivot.rotation.x = -0.6 + Math.sin(this.swingPhase) * 0.75;
    } else {
      this.armRightPivot.rotation.x += (-0.15 - this.armRightPivot.rotation.x) * (1 - Math.exp(-10 * dt));
    }

    if (this.sawChain && opts.isChopping) {
      this.sawChain.position.y = 0.02 + Math.sin(elapsed * 45) * 0.012;
    }

    this.carriedLogMesh.visible = opts.carriedLogs > 0;
    this.carriedLogMesh.scale.set(1, 1 + Math.min(0.8, opts.carriedLogs * 0.12), 1);

    this.chopRing.scale.set(opts.reachRadius, 1, opts.reachRadius);
    const mat = this.chopRing.material as THREE.MeshBasicMaterial;
    mat.color.setHex(opts.surgeActive ? 0x22d3ee : opts.isChopping ? 0xf97316 : 0xfbbf24);
    mat.opacity = opts.isChopping ? 0.78 : 0.42 + Math.sin(elapsed * 3) * 0.08;
    this.aimArrow.position.z = -(opts.reachRadius * 0.75 + 0.5);
  }

  private disposeGroup(root: THREE.Object3D) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else if (obj.material) mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    this.disposeGroup(this.root);
  }
}

export interface ForestEnvironmentProps {
  sawBlade: THREE.Mesh;
  millRing: THREE.Mesh;
  clouds: THREE.Group;
  riverRocks: RiverRock[];
  millBoard: SawmillDisplayBoard;
  restoreTextures: () => void;
  dispose: () => void;
}

export function buildForestEnvironment(scene: THREE.Scene): ForestEnvironmentProps {
  const created: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();
  const plankTex = createSawmillPlankTexture();

  // 1. Sawmill Complex spanning the river mouth at (0, 14)
  const mill = new THREE.Group();
  mill.position.set(SAWMILL_POS.x, 0, SAWMILL_POS.z);
  created.push(mill);

  const woodMat = new THREE.MeshLambertMaterial({ map: plankTex });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x991b1b });
  const steelMat = new THREE.MeshPhongMaterial({ color: 0x64748b, shininess: 85, specular: 0xe2e8f0 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });

  // Deck bridge spanning over river
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.55, 5.2), woodMat);
  deck.position.set(0, 0.42, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  mill.add(deck);

  // Mill house on East bank of bridge
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.4, 4.2), woodMat);
  cabin.position.set(3.2, 2.35, 0);
  cabin.castShadow = true;
  mill.add(cabin);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(3.2, 4.9, 0);
  roof.castShadow = true;
  mill.add(roof);

  // Spinning circular sawblade over the log chute
  const sawBlade = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 16), steelMat);
  sawBlade.rotation.z = Math.PI / 2;
  sawBlade.position.set(0, 1.45, -1.6);
  mill.add(sawBlade);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 4.4), darkMat);
  chute.position.set(0, 0.75, -0.4);
  mill.add(chute);

  // Sawmill LED Tally Board facing North (toward forest)
  const millBoard = new SawmillDisplayBoard();
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.75, 0.16), darkMat);
  boardFrame.position.set(-2.8, 2.1, -1.8);
  boardFrame.rotation.y = Math.PI * 0.14;
  mill.add(boardFrame);

  const boardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.15, 1.5),
    new THREE.MeshBasicMaterial({ map: millBoard.texture }),
  );
  boardScreen.position.set(
    -2.8 - Math.sin(Math.PI * 0.14) * 0.1,
    2.1,
    -1.8 - Math.cos(Math.PI * 0.14) * 0.1,
  );
  boardScreen.rotation.y = Math.PI + Math.PI * 0.14;
  mill.add(boardScreen);

  const millRingGeo = new THREE.RingGeometry(
    SAWMILL_INTERACT_RADIUS - 0.22,
    SAWMILL_INTERACT_RADIUS,
    44,
  );
  millRingGeo.rotateX(-Math.PI / 2);
  const millRing = new THREE.Mesh(
    millRingGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  millRing.position.y = 0.08;
  mill.add(millRing);
  scene.add(mill);

  // 2. River Boulders (hazards along rapids that logs must steer past!)
  const riverRocks: RiverRock[] = [];
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
  const rockCount = 26;
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockMesh.frustumCulled = false;
  for (let i = 0; i < rockCount; i++) {
    const rz = -165 + i * 6.4 + ((i % 3) - 1) * 1.4;
    if (Math.abs(rz - SAWMILL_POS.z) < 8) {
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const rx = ((i % 2 === 0 ? 1 : -1) * (1.2 + ((i * 7) % 10) * 0.18));
    const rad = 0.72 + (i % 3) * 0.2;
    if (Math.abs(rx) < RIVER_HALF_WIDTH - 0.5) {
      riverRocks.push({ x: rx, z: rz, radius: rad });
    }
    dummy.position.set(rx, 0.25, rz);
    dummy.rotation.set(i * 0.6, i * 1.1, 0);
    dummy.scale.set(rad * 1.15, rad * 0.85, rad);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  scene.add(rockMesh);
  created.push(rockMesh);

  // 3. Distant Mountain Pine Ridges around horizon
  const ridgeCount = 16;
  const ridgeGeo = new THREE.ConeGeometry(24, 34, 6);
  const ridgeMat = new THREE.MeshLambertMaterial({ color: 0x1e3a2f });
  const ridgeMesh = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgeCount);
  ridgeMesh.frustumCulled = false;
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2;
    const dist = 250 + (i % 3) * 28;
    const sc = 0.9 + (i % 4) * 0.35;
    dummy.position.set(Math.cos(a) * dist, 14 * sc, Math.sin(a) * dist);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(sc * 1.4, sc, sc * 1.2);
    dummy.updateMatrix();
    ridgeMesh.setMatrixAt(i, dummy.matrix);
  }
  ridgeMesh.instanceMatrix.needsUpdate = true;
  scene.add(ridgeMesh);
  created.push(ridgeMesh);

  // 4. Drifting Volumetric Cloud Blocks
  const clouds = new THREE.Group();
  created.push(clouds);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const puffGeo = new THREE.BoxGeometry(1, 1, 1);
  const puffMesh = new THREE.InstancedMesh(puffGeo, cloudMat, 14 * 3);
  puffMesh.frustumCulled = false;
  let pIdx = 0;
  for (let c = 0; c < 14; c++) {
    const cx = -125 + ((c * 47) % 250);
    const cy = 44 + (c % 4) * 3.5;
    const cz = -125 + ((c * 61) % 250);
    for (let p = 0; p < 3; p++) {
      const w = 8 + (p % 2) * 5;
      const d = 6 + ((p + c) % 2) * 4;
      dummy.position.set(cx + (p - 1) * 5.2, cy + (p === 1 ? 1.4 : 0), cz + (p - 1) * 2.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, 2.2, d);
      dummy.updateMatrix();
      puffMesh.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  puffMesh.instanceMatrix.needsUpdate = true;
  clouds.add(puffMesh);
  scene.add(clouds);

  const restoreTextures = () => {
    plankTex.needsUpdate = true;
    millBoard.texture.needsUpdate = true;
  };

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    for (const root of created) {
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry) geos.add(obj.geometry);
          if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
          else if (obj.material) mats.add(obj.material);
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    plankTex.dispose();
    millBoard.texture.dispose();
  };

  return {
    sawBlade,
    millRing,
    clouds,
    riverRocks,
    millBoard,
    restoreTextures,
    dispose,
  };
}
