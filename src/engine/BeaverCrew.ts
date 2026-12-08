import * as THREE from 'three';
import { SAWMILL_POS } from './forestField';

export type CrewState = 'idle' | 'to_fallen_log' | 'to_mill' | 'sorting_bonus';

export class BeaverCrew {
  public readonly root = new THREE.Group();
  public state: CrewState = 'idle';
  public carryLogs = 0;
  public tripsInCycle = 0;
  public cyclesCompleted = 0;
  private carriedInCycle = 0;
  private bonusDwell = 0;

  private logBundleMesh!: THREE.Mesh;
  private tailMesh!: THREE.Mesh;
  private pos = new THREE.Vector3(SAWMILL_POS.x + 2.6, 0, SAWMILL_POS.z - 2.2);
  private readonly millTarget = new THREE.Vector3(SAWMILL_POS.x + 2.4, 0, SAWMILL_POS.z - 2.0);
  private readonly fallenLogTarget = new THREE.Vector3();
  private targetLogX = 0;
  private targetLogZ = 0;

  constructor() {
    this.buildMesh();
    this.root.position.copy(this.pos);
    this.root.visible = false;
  }

  private buildMesh() {
    const furMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const bellyMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
    const tailMat = new THREE.MeshLambertMaterial({ color: 0x292524 });
    const hatMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const logMat = new THREE.MeshLambertMaterial({ color: 0x92400e });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.9), furMat);
    body.position.y = 0.24;
    body.castShadow = true;
    this.root.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.42), bellyMat);
    head.position.set(0, 0.38, -0.52);
    head.castShadow = true;
    this.root.add(head);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.46), hatMat);
    helmet.position.set(0, 0.58, -0.52);
    this.root.add(helmet);

    this.tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.52), tailMat);
    this.tailMesh.position.set(0, 0.14, 0.62);
    this.root.add(this.tailMesh);

    this.logBundleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 8), logMat);
    this.logBundleMesh.rotation.z = Math.PI / 2;
    this.logBundleMesh.position.set(0, 0.56, -0.05);
    this.logBundleMesh.visible = false;
    this.root.add(this.logBundleMesh);
  }

  public reset() {
    this.state = 'idle';
    this.carryLogs = 0;
    this.tripsInCycle = 0;
    this.cyclesCompleted = 0;
    this.carriedInCycle = 0;
    this.bonusDwell = 0;
    this.pos.copy(this.millTarget);
    this.root.position.copy(this.pos);
    this.root.visible = false;
  }

  public restoreState(
    state: CrewState,
    carryLogs: number,
    tripsInCycle: number,
    cyclesCompleted: number,
    carriedInCycle = carryLogs,
  ) {
    this.state = state;
    this.carryLogs = Math.max(0, Math.floor(carryLogs));
    this.tripsInCycle = Math.max(0, Math.min(2, Math.floor(tripsInCycle)));
    this.cyclesCompleted = Math.max(0, Math.floor(cyclesCompleted));
    this.carriedInCycle = Math.max(0, Math.floor(carriedInCycle));
    this.bonusDwell = 0;
    if ((this.state as string) === 'to_player') {
      this.state = 'idle';
    }
    if (this.state === 'idle' || this.state === 'sorting_bonus' || this.state === 'to_mill') {
      this.pos.copy(this.millTarget);
    }
    this.root.position.copy(this.pos);
  }

  public getCarriedInCycle(): number {
    return this.carriedInCycle;
  }

  public getTargetLogPos(): { x: number; z: number } | null {
    if (this.state !== 'to_fallen_log') return null;
    return { x: this.targetLogX, z: this.targetLogZ };
  }

  public getStateLabel(): string {
    switch (this.state) {
      case 'to_fallen_log':
        return `Collecting Fallen Trees (${this.tripsInCycle + 1}/2)`;
      case 'to_mill':
        return `Hauling ${this.carryLogs} Log${this.carryLogs === 1 ? '' : 's'} to Mill`;
      case 'sorting_bonus':
        return 'Sorting Dam Bounty';
      default:
        return 'Standby at Sawmill';
    }
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      enabled: boolean;
      speed: number;
      perTripLogs: number;
      findNearestFallenLog: (bx: number, bz: number) => { x: number; z: number } | null;
      onPickupFallenLog: (tx: number, tz: number, reqLogs: number) => number;
      onDeliverToMill: (logs: number) => void;
      onCycleBonus: () => void;
    },
  ) {
    this.root.visible = opts.enabled;
    if (!opts.enabled) return;

    this.tailMesh.rotation.x = Math.sin(elapsed * 9) * 0.2;
    this.logBundleMesh.visible = this.carryLogs > 0;

    if (this.state === 'idle') {
      const nextLog = opts.findNearestFallenLog(this.pos.x, this.pos.z);
      if (nextLog) {
        this.targetLogX = nextLog.x;
        this.targetLogZ = nextLog.z;
        this.fallenLogTarget.set(nextLog.x, 0, nextLog.z);
        this.state = 'to_fallen_log';
      } else if (this.pos.distanceTo(this.millTarget) > 0.9) {
        this.moveToward(this.millTarget, opts.speed, dt, elapsed);
      }
      return;
    }

    const dest = this.state === 'to_fallen_log' ? this.fallenLogTarget : this.millTarget;
    const arrive = this.state === 'to_fallen_log' ? 1.8 : 1.3;
    const dist = Math.hypot(dest.x - this.pos.x, dest.z - this.pos.z);

    if (dist > arrive) {
      this.moveToward(dest, opts.speed, dt, elapsed);
      return;
    }

    if (this.state === 'to_fallen_log') {
      const picked = opts.onPickupFallenLog(this.targetLogX, this.targetLogZ, opts.perTripLogs);
      if (picked >= 1) {
        this.carryLogs = picked;
        this.carriedInCycle += picked;
        this.state = 'to_mill';
      } else {
        const retryLog = opts.findNearestFallenLog(this.pos.x, this.pos.z);
        if (retryLog) {
          this.targetLogX = retryLog.x;
          this.targetLogZ = retryLog.z;
          this.fallenLogTarget.set(retryLog.x, 0, retryLog.z);
        } else {
          this.tripsInCycle = 0;
          this.carriedInCycle = 0;
          this.state = 'idle';
        }
      }
    } else if (this.state === 'to_mill') {
      const delivered = this.carryLogs;
      this.carryLogs = 0;
      this.tripsInCycle += 1;
      opts.onDeliverToMill(delivered);

      if (this.tripsInCycle >= 2) {
        this.bonusDwell = 0.45;
        this.state = 'sorting_bonus';
      } else {
        const another = opts.findNearestFallenLog(this.pos.x, this.pos.z);
        if (another) {
          this.targetLogX = another.x;
          this.targetLogZ = another.z;
          this.fallenLogTarget.set(another.x, 0, another.z);
          this.state = 'to_fallen_log';
        } else {
          this.tripsInCycle = 0;
          this.carriedInCycle = 0;
          this.state = 'idle';
        }
      }
    } else if (this.state === 'sorting_bonus') {
      if (this.bonusDwell > 0) {
        this.bonusDwell = Math.max(0, this.bonusDwell - dt);
        return;
      }
      const had = this.carriedInCycle >= 1;
      this.tripsInCycle = 0;
      this.carriedInCycle = 0;
      if (had) {
        this.cyclesCompleted += 1;
        opts.onCycleBonus();
      }
      const nextLog = opts.findNearestFallenLog(this.pos.x, this.pos.z);
      if (nextLog) {
        this.targetLogX = nextLog.x;
        this.targetLogZ = nextLog.z;
        this.fallenLogTarget.set(nextLog.x, 0, nextLog.z);
        this.state = 'to_fallen_log';
      } else {
        this.state = 'idle';
      }
    }
  }

  private moveToward(target: THREE.Vector3, speed: number, dt: number, elapsed: number) {
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return;
    const step = Math.min(dist, speed * dt);
    const nx = dx / dist;
    const nz = dz / dist;
    this.pos.x += nx * step;
    this.pos.z += nz * step;
    this.root.position.set(this.pos.x, Math.abs(Math.sin(elapsed * 8)) * 0.08, this.pos.z);
    this.root.rotation.y = Math.atan2(-nx, -nz);
  }

  public dispose() {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else if (obj.material) mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }
}
