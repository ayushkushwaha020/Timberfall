import React, { useRef } from 'react';
import {
  BEAVER_CREW_COST,
  CHARACTERS,
  CREW_UPGRADES,
  getUpgradeCost,
  SAWMILL_UPGRADES,
  TOOLS,
  UPGRADES,
} from '../data/gameData';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import {
  CharacterId,
  CrewUpgradeId,
  GameStatsSnapshot,
  SawmillUpgradeId,
  ToolId,
  UpgradeId,
} from '../types/game';
import { Axe, Bot, Check, Factory, Lock, ShoppingBag, User, Wrench, X } from 'lucide-react';
import { ToolIcon } from './ToolIcon';

interface ShopModalProps {
  stats: GameStatsSnapshot;
  onClose: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onBuyOrEquipTool: (id: ToolId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuySawmillUpgrade: (id: SawmillUpgradeId) => void;
  onBuyBeaverCrew: () => void;
  onBuyCrewUpgrade: (id: CrewUpgradeId, unitIndex?: number) => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  stats,
  onClose,
  onSelectCharacter,
  onBuyOrEquipTool,
  onBuyUpgrade,
  onBuySawmillUpgrade,
  onBuyBeaverCrew,
  onBuyCrewUpgrade,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(modalRef, true);

  return (
    <div
      ref={modalRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="timber-shop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-stone-950/95 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-stone-900/80 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="timber-shop-title" className="text-base font-bold text-stone-100 sm:text-lg">
                Sawmill Outfitter &amp; Crew
              </h2>
              <p className="text-xs text-stone-400">
                Ridge {stats.currentZone}/{stats.totalZones} • Expands on clear ($
                {stats.zoneUnlockCost}){!stats.isTouchDevice ? ' • Esc / B to close' : ''}
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-right sm:px-4">
              <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                Available Cash
              </div>
              <div className="text-base font-bold text-emerald-400 sm:text-lg">
                ${stats.cash.toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shop"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-stone-400 transition hover:bg-stone-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="touch-pan-y grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-4 sm:p-6 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
                <User className="h-4 w-4" />
                Lumberjack Character
              </div>
              <span className="text-[11px] text-stone-400">Free switch • Press [C]</span>
            </div>
            <div className="mb-5 grid grid-cols-2 gap-2">
              {CHARACTERS.map((ch) => {
                const active = stats.characterId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSelectCharacter(ch.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/15 shadow-sm'
                        : 'border-stone-800 bg-stone-900/75 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: ch.swatchHex }}
                        />
                        <span className="text-xs font-bold text-stone-100">{ch.name}</span>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-sky-300" />}
                    </div>
                    <div className="mt-1 line-clamp-2 text-[10px] leading-snug text-stone-400">
                      {ch.tagline}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Axe className="h-4 w-4" />
              Axes &amp; Chainsaws
            </div>
            <div className="space-y-2.5">
              {TOOLS.map((t) => {
                const owned = stats.unlockedTools.includes(t.id);
                const equipped = stats.equippedTool === t.id;
                const canAfford = stats.cash >= t.cost;
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      equipped
                        ? 'border-amber-400/70 bg-amber-500/10'
                        : 'border-stone-800 bg-stone-900/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-stone-950/85 shadow-inner"
                        style={{ borderColor: `${t.color}55` }}
                      >
                        <ToolIcon toolId={t.id} className="h-8 w-8" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-stone-100">{t.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              t.isMotorized
                                ? 'bg-orange-500/15 text-orange-300'
                                : 'bg-amber-500/10 text-amber-300/90'
                            }`}
                          >
                            {t.isMotorized ? 'Motorized' : 'Manual'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">{t.tagline}</p>
                        <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-stone-300">
                          <span>{t.chopPower.toFixed(1)} pow</span>
                          <span>•</span>
                          <span>{t.chopRadius.toFixed(1)}m reach</span>
                          <span>•</span>
                          <span>{t.moveSpeed.toFixed(1)} m/s</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipTool(t.id)}
                      disabled={!owned && !canAfford}
                      className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        equipped
                          ? 'border border-amber-400/40 bg-amber-500/20 text-amber-300 cursor-default'
                          : owned
                            ? 'bg-stone-700 text-white hover:bg-stone-600'
                            : canAfford
                              ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Active
                        </span>
                      ) : owned ? (
                        'Equip'
                      ) : (
                        <span className="flex items-center gap-1">
                          {!canAfford && <Lock className="h-3 w-3" />}
                          ${t.cost.toLocaleString()}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400">
                <Wrench className="h-4 w-4" />
                Logger Gear Upgrades
              </div>
              <div className="space-y-2.5">
                {UPGRADES.map((up) => {
                  const lvl = stats.upgrades[up.id] || 0;
                  const isMax = lvl >= up.maxLevel;
                  const cost = getUpgradeCost(up, lvl);
                  const canAfford = stats.cash >= cost && !isMax;
                  return (
                    <div
                      key={up.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">{up.name}</span>
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] text-amber-300">
                            Lv {lvl}/{up.maxLevel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">{up.description}</p>
                        <div className="mt-1 text-[11px] text-lime-300">
                          Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyUpgrade(up.id)}
                        disabled={!canAfford}
                        className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isMax
                            ? 'border border-amber-500/30 bg-stone-800 text-amber-400 cursor-default'
                            : canAfford
                              ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                <Bot className="h-4 w-4" />
                Beaver Log-Driving Crew ({stats.beaverFleet.length} Unlocked)
              </div>
              <div className="space-y-3">
                {stats.beaverFleet.map((unit, unitIdx) => {
                  const fleetScale = Math.pow(2, unitIdx);
                  const totalLvl =
                    (unit.crewSpeed || 0) + (unit.crewStrength || 0) + (unit.crewBonus || 0);
                  const needsInitialUpgrade = unitIdx > 0 && totalLvl === 0;
                  const allMaxed = CREW_UPGRADES.every(
                    (up) => (unit[up.id] || 0) >= up.maxLevel,
                  );

                  return (
                    <div
                      key={unitIdx}
                      className="space-y-2 rounded-xl border border-cyan-500/35 bg-cyan-950/15 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-stone-100">
                            Timber Beaver #{unitIdx + 1}
                          </span>
                          <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] text-cyan-300">
                            {unitIdx === 0
                              ? `1x Upgrades (${stats.crewCycles} cycles)`
                              : `${fleetScale}x Upgrade Cost`}
                          </span>
                          {needsInitialUpgrade && (
                            <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                              Upgrade to Lv 1 to Launch
                            </span>
                          )}
                        </div>
                        {allMaxed && (
                          <span className="rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                            MAXED
                          </span>
                        )}
                      </div>

                      {CREW_UPGRADES.map((up) => {
                        const lvl = unit[up.id] || 0;
                        const isMax = lvl >= up.maxLevel;
                        const cost = getUpgradeCost(up, lvl, fleetScale);
                        const canAfford = stats.cash >= cost && !isMax;
                        return (
                          <div
                            key={up.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-stone-800 bg-stone-900/70 p-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-stone-100">{up.name}</span>
                                <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] text-cyan-300">
                                  Lv {lvl}/{up.maxLevel}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-cyan-300">
                                Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onBuyCrewUpgrade(up.id, unitIdx)}
                              disabled={!canAfford}
                              className={`min-h-[40px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                isMax
                                  ? 'border border-amber-500/30 bg-stone-800 text-amber-400 cursor-default'
                                  : canAfford
                                    ? 'bg-cyan-500 text-stone-950 hover:bg-cyan-400'
                                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {(() => {
                  const nextIdx = stats.beaverFleet.length;
                  const prevUnit = nextIdx > 0 ? stats.beaverFleet[nextIdx - 1] : null;
                  const prevMaxed =
                    !prevUnit ||
                    CREW_UPGRADES.every((up) => (prevUnit[up.id] || 0) >= up.maxLevel);
                  const isFirst = nextIdx === 0;
                  const nextCost = isFirst ? BEAVER_CREW_COST : 0;
                  const canUnlock = prevMaxed && stats.cash >= nextCost;

                  return (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">
                            {isFirst
                              ? 'Timber Beaver #1'
                              : `Unlock Beaver #${nextIdx + 1} (${Math.pow(2, nextIdx)}x Upgrades)`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-300">
                          {isFirst
                            ? 'Collects every felled log across the valley and hauls it to the Sawmill; unlocks unlimited beavers.'
                            : prevMaxed
                              ? 'Free beaver slot unlocked! Buy an initial upgrade (at double price) to deploy it.'
                              : `Max out all upgrades on Beaver #${nextIdx} to unlock Beaver #${nextIdx + 1}.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onBuyBeaverCrew}
                        disabled={!canUnlock}
                        className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          canUnlock
                            ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {!prevMaxed
                          ? 'Locked (Max Prev)'
                          : nextCost === 0
                            ? 'UNLOCK FREE'
                            : `$${nextCost}`}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <Factory className="h-4 w-4" />
                Sawmill Yard Upgrades
              </div>
              <div className="space-y-2.5">
                {SAWMILL_UPGRADES.map((up) => {
                  const lvl = stats.sawmillUpgrades[up.id] || 0;
                  const isMax = lvl >= up.maxLevel;
                  const cost = getUpgradeCost(up, lvl);
                  const canAfford = stats.cash >= cost && !isMax;
                  return (
                    <div
                      key={up.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">{up.name}</span>
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] text-emerald-300">
                            Lv {lvl}/{up.maxLevel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">{up.description}</p>
                        <div className="mt-1 text-[11px] text-emerald-300">
                          Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuySawmillUpgrade(up.id)}
                        disabled={!canAfford}
                        className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isMax
                            ? 'border border-emerald-500/30 bg-stone-800 text-emerald-400 cursor-default'
                            : canAfford
                              ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
