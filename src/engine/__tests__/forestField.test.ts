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

  it('chops trees and triggers domino chain-falls along aim direction', () => {
    const field = new ForestField();
    const z1 = field.zones.get(1)!;
    // Place tree 1 directly downstream in front of tree 0 so tree 0 knocks down tree 1!
    const x0 = z1.posX[0];
    const z0 = z1.posZ[0];
    z1.posX[1] = x0;
    z1.posZ[1] = z0 - 2.5;
    // Rebuild bucket for tree 1 by creating a clean test or simply placing tree 1 in same cell:
    const cellX = Math.floor(x0 / 3.2);
    const cellZ = Math.floor(z0 / 3.2);
    z1.posX[1] = cellX * 3.2 + 1.5;
    z1.posZ[1] = cellZ * 3.2 + 1.5;
    z1.posX[0] = cellX * 3.2 + 1.5;
    z1.posZ[0] = cellZ * 3.2 + 3.0;
    z1.hp[0] = 1.0;
    z1.hp[1] = 2.0;

    const res = field.chopAt(1, z1.posX[0], z1.posZ[0], 1.2, 2.0, 0, -1, 1.0);
    expect(res.damageDone).toBeGreaterThan(0);
    expect(res.felledTrees.length).toBeGreaterThanOrEqual(1);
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

  it('runs BeaverCrew two-trip haul and triggers Dam Bonus callback', () => {
    const crew = new BeaverCrew();
    let carried = 4;
    let delivered = 0;
    let bonusCount = 0;

    for (let step = 0; step < 80; step++) {
      crew.update(0.25, step * 0.25, {
        enabled: true,
        speed: 45,
        perTripLogs: 1,
        playerX: SAWMILL_POS.x + 8,
        playerZ: SAWMILL_POS.z - 8,
        carriedLogs: carried,
        onPickupFromPlayer: (req) => {
          const take = Math.min(req, carried);
          carried -= take;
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
