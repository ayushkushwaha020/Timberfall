import { RELICS, TOTAL_ZONES, TREE_KIND_META } from '../data/gameData';
import { RelicInstance, TreeKind } from '../types/game';

export const SAWMILL_POS = { x: 0, z: 14 };
export const SAWMILL_CLEAR_RADIUS = 7.2;
export const SAWMILL_INTERACT_RADIUS = 7.5;
export const RIVER_HALF_WIDTH = 4.2;
export const RIVER_BANK_CLEAR = RIVER_HALF_WIDTH + 2.3;
export const ZONE_BASE_RADIUS = 26;
export const ZONE_RING_WIDTH = 12;

export function getZoneBounds(zone: number): { innerRadius: number; outerRadius: number } {
  const clamped = Math.max(1, Math.min(TOTAL_ZONES, zone));
  if (clamped === 1) {
    return { innerRadius: 0, outerRadius: ZONE_BASE_RADIUS };
  }
  return {
    innerRadius: ZONE_BASE_RADIUS + (clamped - 2) * ZONE_RING_WIDTH,
    outerRadius: ZONE_BASE_RADIUS + (clamped - 1) * ZONE_RING_WIDTH,
  };
}

export function getVisibleZones(currentZone: number): number[] {
  const zones: number[] = [];
  if (currentZone > 1) zones.push(currentZone - 1);
  zones.push(currentZone);
  if (currentZone < TOTAL_ZONES) zones.push(currentZone + 1);
  return zones;
}

export interface ZoneForestData {
  zone: number;
  count: number;
  posX: Float32Array;
  posZ: Float32Array;
  scale: Float32Array;
  yaw: Float32Array;
  treeKind: Uint8Array;
  initialHp: Float32Array;
  hp: Float32Array;
  totalInitialHp: number;
  logValueMult: number;
  spatialBuckets: Map<number, number[]>;
}

export interface FelledTreeEvent {
  zone: number;
  idx: number;
  x: number;
  z: number;
  scale: number;
  treeKind: TreeKind;
  fallDirX: number;
  fallDirZ: number;
  chainDepth: number;
  logsYield: number;
}

export interface TreeTargetSnapshot {
  zone: number;
  idx: number;
  kind: TreeKind;
  hp: number;
  initialHp: number;
  x: number;
  z: number;
  scale: number;
}

const CELL_SIZE = 3.2;
const KEY_STRIDE = 1024;
function spatialKey(cx: number, cz: number): number {
  return (cx + 512) * KEY_STRIDE + (cz + 512);
}

export class ForestField {
  public readonly zones: Map<number, ZoneForestData> = new Map();
  private readonly _changedByZone = new Map<number, number[]>();
  private readonly _candidates: { zone: number; idx: number; dist: number }[] = [];
  private readonly _dominoNeighbors: { zone: number; idx: number; dist: number; dirX: number; dirZ: number }[] = [];
  private readonly _directFelled: {
    zone: number;
    idx: number;
    dirX: number;
    dirZ: number;
  }[] = [];

  constructor(savedZoneHp?: Record<number, number[]>) {
    for (let z = 1; z <= TOTAL_ZONES; z++) {
      this.zones.set(z, this.buildZone(z, savedZoneHp?.[z]));
    }
  }

  private buildZone(zone: number, saved?: number[]): ZoneForestData {
    const { innerRadius, outerRadius } = getZoneBounds(zone);
    const targetCount = zone === 1 ? 260 : 240;
    const area = Math.PI * (outerRadius * outerRadius - innerRadius * innerRadius);
    const step = Math.max(2.2, Math.sqrt(area / targetCount));

    const items: { x: number; z: number; scale: number; yaw: number; hp: number; kind: TreeKind }[] = [];
    const steps = Math.ceil((outerRadius * 2) / step);
    for (let gz = 0; gz < steps; gz++) {
      for (let gx = 0; gx < steps; gx++) {
        const bx = -outerRadius + (gx + 0.5) * step;
        const bz = -outerRadius + (gz + 0.5) * step;
        const r = Math.hypot(bx, bz);
        if (r > outerRadius - 1.1 || (zone > 1 && r < innerRadius + 0.7)) continue;

        const hash = Math.sin((gx + zone * 31) * 12.9898 + (gz + zone * 17) * 78.233) * 43758.5453;
        const f1 = hash - Math.floor(hash);
        const f2 = hash * 1.61 - Math.floor(hash * 1.61);
        const f3 = hash * 2.37 - Math.floor(hash * 2.37);

        const wx = bx + (f1 - 0.5) * step * 0.45;
        const wz = bz + (f2 - 0.5) * step * 0.45;
        const wr = Math.hypot(wx, wz);
        if (wr > outerRadius - 0.9 || (zone > 1 && wr < innerRadius + 0.4)) continue;
        // Keep river channel & sawmill yard clear of trees
        if (Math.abs(wx) < RIVER_BANK_CLEAR) continue;
        if (Math.hypot(wx - SAWMILL_POS.x, wz - SAWMILL_POS.z) < SAWMILL_CLEAR_RADIUS) continue;

        let kind: TreeKind = 0;
        if (items.length >= 6) {
          if (f3 > 0.968) kind = 3; // Ancient Ironwood (~3.2%)
          else if (f3 > 0.908) kind = 1; // Golden Pine (~6%)
          else if (f3 > 0.848) kind = 2; // Amber Sap Pine (~6%)
        }
        const meta = TREE_KIND_META[kind];
        const sc = (0.9 + f1 * 0.45) * (kind === 3 ? 1.12 : 1.0);
        const initHp = (5.4 + f1 * 3.2) * (1 + (zone - 1) * 0.16) * meta.hpMult;
        items.push({ x: wx, z: wz, scale: sc, yaw: f2 * Math.PI * 2, hp: initHp, kind });
      }
    }

    const count = items.length;
    const posX = new Float32Array(count);
    const posZ = new Float32Array(count);
    const scale = new Float32Array(count);
    const yaw = new Float32Array(count);
    const treeKind = new Uint8Array(count);
    const initialHp = new Float32Array(count);
    const hp = new Float32Array(count);
    const spatialBuckets = new Map<number, number[]>();

    let totalInitialHp = 0;
    const useSaved = Array.isArray(saved) && saved.length === count;

    for (let i = 0; i < count; i++) {
      const it = items[i];
      posX[i] = it.x;
      posZ[i] = it.z;
      scale[i] = it.scale;
      yaw[i] = it.yaw;
      treeKind[i] = it.kind;
      initialHp[i] = it.hp;
      const sv = useSaved ? saved[i] : it.hp;
      hp[i] = typeof sv === 'number' && Number.isFinite(sv) && sv >= 0 ? Math.min(it.hp, sv) : it.hp;
      totalInitialHp += it.hp;

      const cx = Math.floor(it.x / CELL_SIZE);
      const cz = Math.floor(it.z / CELL_SIZE);
      const key = spatialKey(cx, cz);
      let bucket = spatialBuckets.get(key);
      if (!bucket) {
        bucket = [];
        spatialBuckets.set(key, bucket);
      }
      bucket.push(i);
    }

    return {
      zone,
      count,
      posX,
      posZ,
      scale,
      yaw,
      treeKind,
      initialHp,
      hp,
      totalInitialHp,
      logValueMult: Math.pow(1.26, zone - 1),
      spatialBuckets,
    };
  }

  public getZoneClearedPct(zone: number): number {
    const data = this.zones.get(zone);
    if (!data || data.totalInitialHp <= 0) return 100;
    let rem = 0;
    for (let i = 0; i < data.count; i++) rem += data.hp[i];
    return Math.max(0, Math.min(100, (1 - rem / data.totalInitialHp) * 100));
  }

  public getForestClearedPct(): number {
    let init = 0;
    let rem = 0;
    for (let z = 1; z <= TOTAL_ZONES; z++) {
      const data = this.zones.get(z);
      if (!data) continue;
      init += data.totalInitialHp;
      for (let i = 0; i < data.count; i++) rem += data.hp[i];
    }
    if (init <= 0) return 100;
    const pct = (1 - rem / init) * 100;
    return pct < 0.001 ? 0 : Math.min(100, pct);
  }

  public hasRemainingTreesUpTo(maxZone: number): boolean {
    for (let z = 1; z <= maxZone; z++) {
      const data = this.zones.get(z);
      if (!data) continue;
      for (let i = 0; i < data.count; i++) {
        if (data.hp[i] > 0.001) return true;
      }
    }
    return false;
  }

  public clearZone(zone: number): boolean {
    const data = this.zones.get(zone);
    if (!data) return false;
    let changed = false;
    for (let i = 0; i < data.count; i++) {
      if (data.hp[i] > 0) {
        data.hp[i] = 0;
        changed = true;
      }
    }
    return changed;
  }

  public snapTinyRemainderIfComplete(zone: number): boolean {
    if (this.getZoneClearedPct(zone) < 98.0) return false;
    return this.clearZone(zone);
  }

  public getLocalTreeDensityAt(x: number, z: number, maxZone = TOTAL_ZONES): number {
    const r = 3.8;
    const minCx = Math.floor((x - r) / CELL_SIZE);
    const maxCx = Math.floor((x + r) / CELL_SIZE);
    const minCz = Math.floor((z - r) / CELL_SIZE);
    const maxCz = Math.floor((z + r) / CELL_SIZE);
    const rSq = r * r;

    let sum = 0;
    let cnt = 0;
    for (let zIdx = 1; zIdx <= maxZone; zIdx++) {
      const data = this.zones.get(zIdx);
      if (!data) continue;
      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = data.spatialBuckets.get(spatialKey(cx, cz));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const i = bucket[k];
            if (data.hp[i] <= 0.001) continue;
            const dx = data.posX[i] - x;
            const dz = data.posZ[i] - z;
            if (dx * dx + dz * dz <= rSq) {
              sum += data.hp[i] / data.initialHp[i];
              cnt++;
            }
          }
        }
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  }

  public findNearestTarget(
    currentZone: number,
    wx: number,
    wz: number,
    radius: number,
  ): TreeTargetSnapshot | null {
    const minCx = Math.floor((wx - radius) / CELL_SIZE);
    const maxCx = Math.floor((wx + radius) / CELL_SIZE);
    const minCz = Math.floor((wz - radius) / CELL_SIZE);
    const maxCz = Math.floor((wz + radius) / CELL_SIZE);
    const rSq = radius * radius;
    let bestDSq = Number.POSITIVE_INFINITY;
    let best: TreeTargetSnapshot | null = null;

    for (let zIdx = 1; zIdx <= currentZone; zIdx++) {
      const data = this.zones.get(zIdx);
      if (!data) continue;
      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = data.spatialBuckets.get(spatialKey(cx, cz));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const i = bucket[k];
            if (data.hp[i] <= 0.001) continue;
            const dx = data.posX[i] - wx;
            const dz = data.posZ[i] - wz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= rSq && dSq < bestDSq) {
              bestDSq = dSq;
              best = {
                zone: zIdx,
                idx: i,
                kind: data.treeKind[i] as TreeKind,
                hp: data.hp[i],
                initialHp: data.initialHp[i],
                x: data.posX[i],
                z: data.posZ[i],
                scale: data.scale[i],
              };
            }
          }
        }
      }
    }
    return best;
  }

  /**
   * Chops nearby standing trees. When dominoExtraCount > 0 (1, 2, or 3 from Domino Fall skill),
   * each felled tree also knocks down up to dominoExtraCount nearest surrounding trees without infinite chaining.
   */
  public chopAt(
    currentZone: number,
    wx: number,
    wz: number,
    radius: number,
    damageBudget: number,
    aimDirX: number,
    aimDirZ: number,
    dominoExtraCount = 0,
  ): {
    damageDone: number;
    felledTrees: FelledTreeEvent[];
    changedByZone: Map<number, number[]>;
    primaryHit: TreeTargetSnapshot | null;
  } {
    const changedByZone = this._changedByZone;
    changedByZone.clear();
    const felledTrees: FelledTreeEvent[] = [];
    if (damageBudget <= 0) {
      return { damageDone: 0, felledTrees, changedByZone, primaryHit: null };
    }

    const minCx = Math.floor((wx - radius) / CELL_SIZE);
    const maxCx = Math.floor((wx + radius) / CELL_SIZE);
    const minCz = Math.floor((wz - radius) / CELL_SIZE);
    const maxCz = Math.floor((wz + radius) / CELL_SIZE);
    const rSq = radius * radius;

    const candidates = this._candidates;
    candidates.length = 0;
    for (let zIdx = 1; zIdx <= currentZone; zIdx++) {
      const data = this.zones.get(zIdx);
      if (!data) continue;
      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = data.spatialBuckets.get(spatialKey(cx, cz));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const i = bucket[k];
            if (data.hp[i] <= 0.001) continue;
            const dx = data.posX[i] - wx;
            const dz = data.posZ[i] - wz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= rSq) {
              candidates.push({ zone: zIdx, idx: i, dist: Math.sqrt(dSq) });
            }
          }
        }
      }
    }

    if (candidates.length === 0) {
      return { damageDone: 0, felledTrees, changedByZone, primaryHit: null };
    }
    candidates.sort((a, b) => a.dist - b.dist);

    const aimLen = Math.hypot(aimDirX, aimDirZ);
    const baseDirX = aimLen > 0.001 ? aimDirX / aimLen : 0;
    const baseDirZ = aimLen > 0.001 ? aimDirZ / aimLen : -1;

    let remBudget = damageBudget;
    let totalDamage = 0;
    let primaryHit: TreeTargetSnapshot | null = null;
    const directFelled = this._directFelled;
    directFelled.length = 0;

    for (const c of candidates) {
      if (remBudget <= 0.0001) break;
      const data = this.zones.get(c.zone)!;
      const cur = data.hp[c.idx];
      if (cur <= 0.001) continue;
      const hit = Math.min(cur, remBudget);
      const actualHit = cur - hit < 0.06 ? cur : hit;
      data.hp[c.idx] = cur - actualHit;
      totalDamage += actualHit;
      remBudget -= actualHit;

      if (!primaryHit) {
        primaryHit = {
          zone: c.zone,
          idx: c.idx,
          kind: data.treeKind[c.idx] as TreeKind,
          hp: data.hp[c.idx],
          initialHp: data.initialHp[c.idx],
          x: data.posX[c.idx],
          z: data.posZ[c.idx],
          scale: data.scale[c.idx],
        };
      }

      let list = changedByZone.get(c.zone);
      if (!list) {
        list = [];
        changedByZone.set(c.zone, list);
      }
      list.push(c.idx);

      if (data.hp[c.idx] <= 0.001) {
        data.hp[c.idx] = 0;
        directFelled.push({
          zone: c.zone,
          idx: c.idx,
          dirX: baseDirX,
          dirZ: baseDirZ,
        });
      }
    }

    const extraLimit = Math.max(0, Math.min(3, Math.floor(dominoExtraCount)));
    const neighbors = this._dominoNeighbors;

    for (const ev of directFelled) {
      const data = this.zones.get(ev.zone)!;
      const tx = data.posX[ev.idx];
      const tz = data.posZ[ev.idx];
      const sc = data.scale[ev.idx];
      const kind = data.treeKind[ev.idx] as TreeKind;

      felledTrees.push({
        zone: ev.zone,
        idx: ev.idx,
        x: tx,
        z: tz,
        scale: sc,
        treeKind: kind,
        fallDirX: ev.dirX,
        fallDirZ: ev.dirZ,
        chainDepth: 1,
        logsYield: (sc > 1.15 ? 2 : 1) + TREE_KIND_META[kind].logsBonus,
      });

      if (extraLimit <= 0) continue;

      const reach = 7.2 * sc;
      const dMinCx = Math.floor((tx - reach) / CELL_SIZE);
      const dMaxCx = Math.floor((tx + reach) / CELL_SIZE);
      const dMinCz = Math.floor((tz - reach) / CELL_SIZE);
      const dMaxCz = Math.floor((tz + reach) / CELL_SIZE);
      const reachSq = reach * reach;

      neighbors.length = 0;
      for (let zIdx = 1; zIdx <= currentZone; zIdx++) {
        const zData = this.zones.get(zIdx);
        if (!zData) continue;
        for (let cz = dMinCz; cz <= dMaxCz; cz++) {
          for (let cx = dMinCx; cx <= dMaxCx; cx++) {
            const bucket = zData.spatialBuckets.get(spatialKey(cx, cz));
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const ni = bucket[k];
              if (zData.hp[ni] <= 0.001) continue;
              const dx = zData.posX[ni] - tx;
              const dz = zData.posZ[ni] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq < 0.05 || dSq > reachSq) continue;
              const d = Math.sqrt(dSq);
              neighbors.push({
                zone: zIdx,
                idx: ni,
                dist: d,
                dirX: dx / d,
                dirZ: dz / d,
              });
            }
          }
        }
      }

      neighbors.sort((a, b) => a.dist - b.dist);
      const takeCount = Math.min(extraLimit, neighbors.length);
      for (let n = 0; n < takeCount; n++) {
        const nb = neighbors[n];
        const zData = this.zones.get(nb.zone)!;
        const nKind = zData.treeKind[nb.idx] as TreeKind;
        zData.hp[nb.idx] = 0;
        let list = changedByZone.get(nb.zone);
        if (!list) {
          list = [];
          changedByZone.set(nb.zone, list);
        }
        list.push(nb.idx);

        felledTrees.push({
          zone: nb.zone,
          idx: nb.idx,
          x: zData.posX[nb.idx],
          z: zData.posZ[nb.idx],
          scale: zData.scale[nb.idx],
          treeKind: nKind,
          fallDirX: nb.dirX,
          fallDirZ: nb.dirZ,
          chainDepth: 2,
          logsYield: (zData.scale[nb.idx] > 1.15 ? 2 : 1) + TREE_KIND_META[nKind].logsBonus,
        });
      }
    }

    return { damageDone: totalDamage, felledTrees, changedByZone, primaryHit };
  }
}

export function generateRelics(
  foundIds: string[],
  revealedIds: string[] = [],
  field?: ForestField,
): RelicInstance[] {
  const foundSet = new Set(foundIds);
  const revealedSet = new Set(revealedIds);
  const instances: RelicInstance[] = [];
  const RELIC_ZONES = [1, 1, 2, 4, 6, 8, 10, 13];

  for (let i = 0; i < RELICS.length; i++) {
    const def = RELICS[i];
    const targetZone = RELIC_ZONES[i] ?? Math.min(TOTAL_ZONES, 2 + i);
    const { innerRadius, outerRadius } = getZoneBounds(targetZone);
    const side = i % 2 === 0 ? 1 : -1;
    const angle = (side > 0 ? 0.25 : Math.PI - 0.25) + ((i * 0.41) % 0.8) - 0.4;
    const rad = Math.max(
      RIVER_BANK_CLEAR + 2.5,
      innerRadius + (outerRadius - innerRadius) * (0.4 + ((i * 17) % 45) / 100),
    );
    let x = Math.cos(angle) * rad;
    let z = Math.sin(angle) * rad;
    if (Math.abs(x) < RIVER_BANK_CLEAR + 1.5) {
      x = side * (RIVER_BANK_CLEAR + 2.5);
    }

    const zData = field?.zones.get(targetZone);
    if (zData && zData.count > 0) {
      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let k = 0; k < zData.count; k++) {
        const d = Math.hypot(zData.posX[k] - x, zData.posZ[k] - z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = k;
        }
      }
      x = zData.posX[bestIdx];
      z = zData.posZ[bestIdx];
    }

    const collected = foundSet.has(def.id);
    instances.push({
      def,
      x,
      z,
      collected,
      revealed: !collected && revealedSet.has(def.id),
    });
  }
  return instances;
}
