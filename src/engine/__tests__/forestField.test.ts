import { describe, expect, it } from 'vitest';
import {
  getUpgradeCost,
  getZoneUnlockCost,
  TOTAL_ZONES,
  UPGRADE_MAP,
  xpNeededForLevel,
} from '../../data/gameData';
import { BeaverCrew } from '../BeaverCrew';
import {
  ForestField,
  generateRelics,
  getVisibleZones,
  getZoneBounds,
  RIVER_BANK_CLEAR,
  SAWMILL_CLEAR_RADIUS,
  SAWMILL_POS,
} from '../forestField';

describe('ForestField, Domino Felling & BeaverCrew Math', () => {
  it('computes strictly 3 visible zones [prev, current, next]', () => {
    expect(getVisibleZones(1)).toEqual([1, 2]);
    expect(getVisibleZones(5)).toEqual([4, 5, 6]);
    expect(getVisibleZones(TOTAL_ZONES)).toEqual([TOTAL_ZONES - 1, TOTAL_ZONES]);
  });

  it('keeps river channel and sawmill yard clear of trees', () => {
    const field = new ForestField();
    const z1 = field.zones.get(1)!;
    for (let i = 0; i < z1.count; i++) {
      expect(Math.abs(z1.posX[i])).toBeGreaterThanOrEqual(RIVER_BANK_CLEAR);
      expect(
        Math.hypot(z1.posX[i] - SAWMILL_POS.x, z1.posZ[i] - SAWMILL_POS.z),
      ).toBeGreaterThanOrEqual(SAWMILL_CLEAR_RADIUS);
    }
  });

  it('sanitizes NaN/Infinity/negative saved tree HP safely', () => {
    const base = new ForestField();
    const z1 = base.zones.get(1)!;
    const corrupted = new Array<number>(z1.count).fill(0);
    corrupted[0] = Number.NaN;
    corrupted[1] = Number.POSITIVE_INFINITY;
    corrupted[2] = -5;

    const restored = new ForestField({ 1: corrupted });
    const rz1 = restored.zones.get(1)!;
    expect(Number.isFinite(rz1.hp[0])).toBe(true);
    expect(rz1.hp[0]).toBeGreaterThan(0);
    expect(Number.isFinite(rz1.hp[1])).toBe(true);
    expect(rz1.hp[2]).toBeGreaterThan(0);
  });

  it('respects exact dominoExtraCount skill ranks (0 -> 1 tree, 1 -> +1, 2 -> +2, 3 -> +3 without row chains)', () => {
    const field0 = new ForestField();
    const z0Data = field0.zones.get(1)!;
    const baseCellX = Math.floor(z0Data.posX[0] / 3.2);
    const baseCellZ = Math.floor(z0Data.posZ[0] / 3.2);
    const originX = baseCellX * 3.2 + 1.6;
    const originZ = baseCellZ * 3.2 + 1.6;

    // Place trees 1, 2, 3, 4 right beside tree 0 in the same spatial bucket
    z0Data.posX[0] = originX;
    z0Data.posZ[0] = originZ;
    z0Data.hp[0] = 1.0;
    for (let k = 1; k <= 4; k++) {
      z0Data.posX[k] = originX + k * 0.6;
      z0Data.posZ[k] = originZ - k * 0.4;
      z0Data.hp[k] = 5.0;
    }

    // Rank 0 dominoExtraCount = 0: only direct target falls
    const r0 = field0.chopAt(1, originX, originZ, 0.3, 1.5, 0, -1, 0);
    expect(r0.damageDone).toBeGreaterThan(0);
    expect(r0.felledTrees.length).toBe(1);

    // Test ranks 1, 2, 3 on fresh fields
    for (const rank of [1, 2, 3]) {
      const f = new ForestField();
      const zd = f.zones.get(1)!;
      zd.posX[0] = originX;
      zd.posZ[0] = originZ;
      zd.hp[0] = 1.0;
      for (let k = 1; k <= 4; k++) {
        zd.posX[k] = originX + k * 0.6;
        zd.posZ[k] = originZ - k * 0.4;
        zd.hp[k] = 5.0;
      }
      const res = f.chopAt(1, originX, originZ, 0.3, 1.5, 0, -1, rank);
      expect(res.felledTrees.length).toBe(1 + rank);
    }
  });

  it('supports clearZone and 98.0% snap boundary', () => {
    const field = new ForestField();
    const z1 = field.zones.get(1)!;
    for (let i = 1; i < z1.count; i++) z1.hp[i] = 0;
    z1.hp[0] = z1.initialHp[0] * 0.1;

    expect(field.snapTinyRemainderIfComplete(1)).toBe(true);
    expect(field.getZoneClearedPct(1)).toBe(100);
    expect(field.hasRemainingTreesUpTo(1)).toBe(false);
    expect(field.clearZone(2)).toBe(true);
    expect(field.clearZone(2)).toBe(false);
    expect(field.clearZone(99)).toBe(false);
  });

  it('places relics away from river and reports 0 density on empty coordinates', () => {
    const field = new ForestField();
    const relics = generateRelics([], [], field);
    expect(relics.length).toBeGreaterThan(0);
    expect(field.getLocalTreeDensityAt(9999, 9999, 1)).toBe(0);
  });

  it('runs BeaverCrew two-trip haul of fallen tree logs and leaves player logs untouched', () => {
    const crew = new BeaverCrew();
    let fallenLogs = 4;
    let delivered = 0;
    let bonusCount = 0;

    for (let step = 0; step < 80; step++) {
      crew.update(0.25, step * 0.25, {
        enabled: true,
        speed: 45,
        perTripLogs: 1,
        findNearestFallenLog: () =>
          fallenLogs > 0 ? { x: SAWMILL_POS.x + 8, z: SAWMILL_POS.z - 8 } : null,
        onPickupFallenLog: (_tx, _tz, req) => {
          const take = Math.min(req, fallenLogs);
          fallenLogs -= take;
          return take;
        },
        onDeliverToMill: (logs) => {
          delivered += logs;
        },
        onCycleBonus: () => {
          bonusCount += 1;
        },
      });
      if (bonusCount > 0) break;
    }

    expect(delivered).toBe(2);
    expect(bonusCount).toBe(1);
    expect(crew.cyclesCompleted).toBe(1);
    expect(fallenLogs).toBe(2);
  });

  it('generates uniform single tree type per zone (timber then oak) and finds nearest target cleanly', () => {
    const field = new ForestField();
    const z1 = field.zones.get(1)!;
    const z6 = field.zones.get(6)!;
    const kindsZ1 = new Set<number>();
    const kindsZ6 = new Set<number>();
    for (let i = 0; i < z1.count; i++) kindsZ1.add(z1.treeKind[i]);
    for (let i = 0; i < z6.count; i++) kindsZ6.add(z6.treeKind[i]);
    expect(kindsZ1.size).toBe(1);
    expect(kindsZ1.has(0)).toBe(true);
    expect(kindsZ6.size).toBe(1);
    expect(kindsZ6.has(1)).toBe(true);
    const nearest = field.findNearestTarget(1, z1.posX[0], z1.posZ[0], 1.5);
    expect(nearest).not.toBeNull();
    expect(nearest?.hp).toBeGreaterThan(0);
  });

  it('computes safe finite XP, bounds, and scaling zone unlock costs', () => {
    expect(xpNeededForLevel(1)).toBe(40);
    expect(xpNeededForLevel(Number.NaN)).toBe(40);
    expect(getUpgradeCost(UPGRADE_MAP.edge, 0)).toBe(18);
    expect(getZoneUnlockCost(1)).toBe(180);
    expect(getZoneUnlockCost(5)).toBeGreaterThan(180);
    expect(getZoneBounds(2).outerRadius).toBeGreaterThan(getZoneBounds(1).outerRadius);
  });
});
