import * as THREE from 'three';
import { RIVER_BANK_CLEAR } from './forestField';

export type BearAiState = 'patrol' | 'windup' | 'charge' | 'flee';

export interface BearUpdateOpts {
  active: boolean;
  zoneRadius: number;
  currentZone: number;
  playerX: number;
  playerZ: number;
  playerChopping: boolean;
  playerReach: number;
  playerDamagePerSec: number;
  stunned: boolean;
  onSwipePlayer: (pushX: number, pushZ: number) => void;
  onRepelBear: (bx: number, bz: number) => void;
  onWindupRoar: () => void;
}

export class GrizzlyHazard {
  public readonly root = new THREE.Group();
  public state: BearAiState = 'patrol';
  public x = -15;
  public z = -19;
  public hp = 6;
  public maxHp = 6;
  public nearbyDistance: number | null = null;

  private patrolAngle = 0.7;
  private stateTimer = 0;
  private hitCooldown = 0;
  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private armLeft!: THREE.Mesh;
  private armRight!: THREE.Mesh;
  private legLeft!: THREE.Mesh;
  private legRight!: THREE.Mesh;
  private aggroRing!: THREE.Mesh;
  private eyeMat!: THREE.MeshBasicMaterial;

  constructor() {
    this.buildBear();
    this.root.position.set(this.x, 0, this.z);
    this.root.visible = false;
  }

  private buildBear() {
    const furMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
    const snoutMat = new THREE.MeshLambertMaterial({ color: 0xa17652 });
    const noseMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 1.75), furMat);
    body.position.set(0, 0.92, 0);
    body.castShadow = true;

    const hump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.7), furMat);
    hump.position.set(0, 1.38, -0.35);

    this.headGroup.position.set(0, 1.15, -1.05);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.7), furMat);
    skull.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.38), snoutMat);
    snout.position.set(0, -0.1, -0.45);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), noseMat);
    nose.position.set(0, -0.02, -0.65);

    for (const ex of [-0.26, 0.26]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.12), furMat);
      ear.position.set(ex, 0.38, 0.05);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), this.eyeMat);
      eye.position.set(ex * 0.72, 0.12, -0.36);
      this.headGroup.add(ear, eye);
    }
    this.headGroup.add(skull, snout, nose);

    const limbGeo = new THREE.BoxGeometry(0.32, 0.62, 0.32);
    this.armLeft = new THREE.Mesh(limbGeo, furMat);
    this.armLeft.position.set(-0.42, 0.34, -0.58);
    this.armLeft.castShadow = true;

    this.armRight = new THREE.Mesh(limbGeo, furMat);
    this.armRight.position.set(0.42, 0.34, -0.58);
    this.armRight.castShadow = true;

    this.legLeft = new THREE.Mesh(limbGeo, furMat);
    this.legLeft.position.set(-0.42, 0.34, 0.6);
    this.legLeft.castShadow = true;

    this.legRight = new THREE.Mesh(limbGeo, furMat);
    this.legRight.position.set(0.42, 0.34, 0.6);
    this.legRight.castShadow = true;

    this.bodyGroup.add(body, hump, this.headGroup, this.armLeft, this.armRight, this.legLeft, this.legRight);
    this.root.add(this.bodyGroup);

    const ringGeo = new THREE.RingGeometry(1.35, 1.55, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.aggroRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.aggroRing.position.y = 0.07;
    this.root.add(this.aggroRing);
  }

  public reset(zoneRadius: number) {
    this.state = 'patrol';
    this.patrolAngle = Math.PI * 0.72;
    const r = Math.max(17, zoneRadius * 0.68);
    this.x = -Math.max(RIVER_BANK_CLEAR + 3, Math.abs(Math.cos(this.patrolAngle) * r));
    this.z = -Math.abs(Math.sin(this.patrolAngle) * r);
    this.hp = 6;
    this.maxHp = 6;
    this.stateTimer = 0;
    this.hitCooldown = 0;
    this.nearbyDistance = null;
    this.root.position.set(this.x, 0, this.z);
  }

  public update(dt: number, elapsed: number, opts: BearUpdateOpts) {
    if (!opts.active) {
      this.root.visible = false;
      this.nearbyDistance = null;
      return;
    }
    this.root.visible = true;
    this.maxHp = 5 + opts.currentZone * 1.4;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    const dx = opts.playerX - this.x;
    const dz = opts.playerZ - this.z;
    const dist = Math.hypot(dx, dz);
    this.nearbyDistance = dist <= 18 && this.state !== 'flee' ? dist : null;

    // Player swinging at bear within reach repels it & awards cash/XP
    if (
      opts.playerChopping &&
      this.state !== 'flee' &&
      this.hitCooldown <= 0 &&
      dist <= opts.playerReach + 0.9
    ) {
      const dmg = Math.max(1.2, opts.playerDamagePerSec * dt * 2.2);
      this.hp -= dmg;
      if (this.hp <= 0) {
        this.state = 'flee';
        this.stateTimer = 22.0;
        this.hp = this.maxHp;
        opts.onRepelBear(this.x, this.z);
      } else {
        // Flinch backward slightly on hit
        if (dist > 0.1) {
          this.x -= (dx / dist) * 0.55;
          this.z -= (dz / dist) * 0.55;
        }
        this.hitCooldown = 0.2;
      }
    }

    let moveX = 0;
    let moveZ = 0;
    let spd = 3.2;

    if (this.state === 'flee') {
      this.stateTimer -= dt;
      spd = 6.5;
      if (dist > 0.1) {
        moveX = -dx / dist;
        moveZ = -dz / dist;
      }
      if (this.stateTimer <= 0) {
        this.state = 'patrol';
      }
    } else if (this.state === 'patrol') {
      this.patrolAngle += dt * 0.24;
      const targetR = Math.max(16, opts.zoneRadius * 0.68);
      const tx = -Math.max(RIVER_BANK_CLEAR + 3.5, Math.abs(Math.cos(this.patrolAngle) * targetR));
      const tz = Math.sin(this.patrolAngle) * targetR * 0.85 - 4;
      const toX = tx - this.x;
      const toZ = tz - this.z;
      const d = Math.hypot(toX, toZ) || 1;
      moveX = toX / d;
      moveZ = toZ / d;

      // Aggro only if player enters outer woods near bear & isn't stunned
      if (!opts.stunned && dist <= 8.6 && opts.playerX < -RIVER_BANK_CLEAR + 1) {
        this.state = 'windup';
        this.stateTimer = 0.72;
        opts.onWindupRoar();
      }
    } else if (this.state === 'windup') {
      this.stateTimer -= dt;
      spd = 0;
      if (dist > 0.1) {
        moveX = dx / dist;
        moveZ = dz / dist;
      }
      if (this.stateTimer <= 0) {
        this.state = 'charge';
        this.stateTimer = 1.65;
      }
    } else if (this.state === 'charge') {
      this.stateTimer -= dt;
      spd = 6.8 + Math.min(2.2, opts.currentZone * 0.18);
      if (dist > 0.1) {
        moveX = dx / dist;
        moveZ = dz / dist;
      }
      if (dist <= 1.55 && !opts.stunned) {
        const pushLen = Math.max(0.1, dist);
        opts.onSwipePlayer(dx / pushLen, dz / pushLen);
        this.state = 'patrol';
        this.hitCooldown = 1.2;
      } else if (this.stateTimer <= 0 || opts.playerX > -RIVER_BANK_CLEAR + 0.5) {
        this.state = 'patrol';
      }
    }

    if (spd > 0) {
      this.x += moveX * spd * dt;
      this.z += moveZ * spd * dt;
    }

    // Keep bear on West forest bank outside river/Sawmill clear zone
    if (this.x > -(RIVER_BANK_CLEAR + 1.5)) this.x = -(RIVER_BANK_CLEAR + 1.5);
    const maxR = Math.max(18, opts.zoneRadius - 2.0);
    const rNow = Math.hypot(this.x, this.z);
    if (rNow > maxR) {
      this.x = (this.x / rNow) * maxR;
      this.z = (this.z / rNow) * maxR;
    }

    this.root.position.set(this.x, 0, this.z);
    if (moveX !== 0 || moveZ !== 0) {
      this.root.rotation.y = Math.atan2(-moveX, -moveZ);
    }

    const walk = spd > 0.1 ? Math.sin(elapsed * (this.state === 'charge' ? 14 : 8)) * 0.45 : 0;
    this.armLeft.rotation.x = walk;
    this.armRight.rotation.x = -walk;
    this.legLeft.rotation.x = -walk;
    this.legRight.rotation.x = walk;
    this.headGroup.rotation.x = this.state === 'windup' ? -0.32 + Math.sin(elapsed * 20) * 0.08 : 0;

    this.eyeMat.color.setHex(
      this.state === 'charge' || this.state === 'windup' ? 0xef4444 : this.state === 'flee' ? 0x38bdf8 : 0xfbbf24,
    );
    const ringMat = this.aggroRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(this.state === 'charge' || this.state === 'windup' ? 0xef4444 : 0xf97316);
    ringMat.opacity = this.state === 'flee' ? 0.15 : this.state === 'patrol' ? 0.32 : 0.72;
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
