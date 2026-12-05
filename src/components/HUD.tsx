import React from 'react';
import { CHARACTER_MAP, TOOL_MAP } from '../data/gameData';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { GameStatsSnapshot, PovMode } from '../types/game';
import {
  Axe,
  BookOpen,
  Compass,
  Eye,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SendHorizontal,
  ShoppingBag,
  Trees,
  User,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';

interface HUDProps {
  stats: GameStatsSnapshot;
  muted: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  hudScale: number;
  modalOpen: boolean;
  onEnterValley: () => void;
  onExitPlay: () => void;
  onOpenShop: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onChangeHudScale: (next: number) => void;
  onDeliverAtSawmill: () => void;
  onTossLogs: () => void;
  onTriggerSurge: () => void;
  onResetValley: () => void;
  onSetPov: (mode: PovMode) => void;
  onCycleCharacter: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  stats,
  muted,
  isFullscreen,
  fullscreenSupported,
  hudScale,
  modalOpen,
  onEnterValley,
  onExitPlay,
  onOpenShop,
  onOpenJournal,
  onToggleMute,
  onToggleFullscreen,
  onChangeHudScale,
  onDeliverAtSawmill,
  onTossLogs,
  onTriggerSurge,
  onResetValley,
  onSetPov,
  onCycleCharacter,
}) => {
  const tool = TOOL_MAP[stats.equippedTool];
  const carryPct = Math.min(100, (stats.carriedLogs / Math.max(1, stats.carryCapacity)) * 100);
  const carryFull = stats.carriedLogs >= stats.carryCapacity;
  const hasSurge = (stats.skills.fell_surge || 0) >= 1;
  const [confirmReset, setConfirmReset] = React.useState(false);
  const pauseDialogRef = React.useRef<HTMLDivElement>(null);
  useModalFocusTrap(pauseDialogRef, !stats.isPlaying && !modalOpen);

  React.useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  React.useEffect(() => {
    if (stats.isPlaying) setConfirmReset(false);
  }, [stats.isPlaying]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
      }}
    >
      {/* Top Bar (hidden when modal is open so focus remains trapped) */}
      <div className={`relative z-30 flex flex-wrap items-start justify-between gap-2 ${modalOpen ? 'hidden' : ''}`}>
        {stats.isPlaying ? (
          <div
            style={{ fontSize: `${Math.round(12 * hudScale)}px` }}
            className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-full border border-stone-700/60 bg-stone-950/70 px-3 py-1.5 shadow-lg backdrop-blur-md"
          >
            <span className="font-black text-emerald-400">${stats.cash.toFixed(0)}</span>
            <span className="text-stone-600">|</span>
            <span className="flex items-center gap-1 font-semibold text-lime-300">
              <Trees className="h-3.5 w-3.5 shrink-0" />
              {stats.allZonesCleared
                ? 'All 15 Cleared!'
                : `R${stats.currentZone} ${stats.zoneClearedPct.toFixed(0)}%`}
            </span>
            <span className="text-stone-600">|</span>
            <span className={`font-semibold ${carryFull ? 'text-rose-400 animate-pulse' : 'text-amber-300'}`}>
              {stats.carriedLogs}/{stats.carryCapacity} logs
            </span>
            {stats.riverLogsCount > 0 && (
              <>
                <span className="text-stone-600">|</span>
                <span className="flex items-center gap-1 text-[11px] font-bold text-cyan-300">
                  <Waves className="h-3 w-3" /> {stats.riverLogsCount}
                </span>
              </>
            )}
            {stats.dominoCombo > 1 && (
              <>
                <span className="text-stone-600">|</span>
                <span className="font-black text-orange-400">DOMINO x{stats.dominoCombo}</span>
              </>
            )}
            {stats.feverMult > 1.01 && (
              <>
                <span className="text-stone-600">|</span>
                <span className="font-black text-yellow-300">
                  FEVER x{stats.feverMult.toFixed(2)}
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto hidden w-64 rounded-2xl border border-stone-700/60 bg-stone-950/75 p-3 shadow-xl backdrop-blur-md sm:block sm:p-3.5">
            <div className="flex items-baseline justify-between">
              <div className="text-xl font-black tracking-tight text-emerald-400">
                ${stats.cash.toFixed(2)}
              </div>
              <div className="text-xs font-semibold text-amber-300">
                ${stats.effectiveLogValue.toFixed(2)}/log
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-300">
              <span>
                Ridge {stats.currentZone}/{stats.totalZones} ({stats.zoneClearedPct.toFixed(0)}%)
              </span>
              {stats.pendingZoneUnlock && (
                <span className="font-bold text-amber-300">
                  Next: ${stats.zoneUnlockCost}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="pointer-events-auto ml-auto flex flex-wrap items-start justify-end gap-1.5">
          {stats.isPlaying && (
            <>
              <button
                type="button"
                onClick={() =>
                  onSetPov(
                    stats.povMode === 'first'
                      ? 'second'
                      : stats.povMode === 'second'
                        ? 'third'
                        : 'first',
                  )
                }
                title="Cycle POV (V)"
                aria-label="Cycle camera point of view"
                className="flex min-h-[38px] items-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/70 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 shadow-lg backdrop-blur-md sm:hidden"
              >
                <Eye className="h-3.5 w-3.5" />
                {stats.povMode === 'first' ? '1st' : stats.povMode === 'second' ? '2nd' : '3rd'}
              </button>

              <div className="hidden flex-col items-center sm:flex">
                <div className="flex items-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/70 px-1.5 py-1 shadow-lg backdrop-blur-md">
                  <Eye className="mx-1 h-3.5 w-3.5 text-amber-400" />
                  {(
                    [
                      { id: 'first', label: '1st', key: '1' },
                      { id: 'second', label: '2nd', key: '2' },
                      { id: 'third', label: '3rd', key: '3' },
                    ] as { id: PovMode; label: string; key: string }[]
                  ).map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => onSetPov(opt.id)}
                      aria-pressed={stats.povMode === opt.id}
                      className={`rounded-full px-2 py-1 text-[11px] font-bold transition ${
                        stats.povMode === opt.id
                          ? 'bg-amber-500 text-stone-950'
                          : 'text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      {opt.label} [{opt.key}]
                    </button>
                  ))}
                </div>
                {!stats.isTouchDevice && (
                  <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                    [V] Cycle POV
                  </span>
                )}
              </div>
            </>
          )}

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onCycleCharacter}
              title={`Switch Character: ${CHARACTER_MAP[stats.characterId].name} (C)`}
              aria-label={`Switch Character ${CHARACTER_MAP[stats.characterId].name} (C)`}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-stone-700/70 bg-stone-950/70 px-3 py-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md hover:border-sky-400/60"
            >
              <User className="h-4 w-4 text-sky-400" />
              <span className="hidden md:inline">{CHARACTER_MAP[stats.characterId].name}</span>
            </button>
            {!stats.isTouchDevice && (
              <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-300">
                [C]
              </span>
            )}
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onOpenShop}
              title="Open Timber Shop (B)"
              aria-label="Open Timber Shop (B)"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-stone-700/70 bg-stone-950/70 px-3 py-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md hover:border-amber-400/60"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">Shop</span>
            </button>
            {!stats.isTouchDevice && (
              <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-300">
                [B]
              </span>
            )}
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onOpenJournal}
              title="Open Skills & Relics (J)"
              aria-label="Open Skills and Relics (J)"
              className="relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-stone-700/70 bg-stone-950/70 px-3 py-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md hover:border-amber-400/60"
            >
              <BookOpen className="h-4 w-4 text-lime-400" />
              <span className="hidden sm:inline">Skills</span>
              {stats.skillPoints > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-stone-950">
                  {stats.skillPoints}
                </span>
              )}
            </button>
            {!stats.isTouchDevice && (
              <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-300">
                [J]
              </span>
            )}
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              title={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
              aria-label={muted ? 'Unmute Sound (M)' : 'Mute Sound (M)'}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/70 px-2.5 py-2 text-xs font-semibold text-stone-200 shadow-lg backdrop-blur-md hover:border-amber-400/60"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span className="hidden md:inline">{muted ? 'Muted' : 'Sound'}</span>
            </button>
            {!stats.isTouchDevice && (
              <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-300">
                [M]
              </span>
            )}
          </div>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/70 px-2.5 py-2 text-xs font-semibold text-stone-200 shadow-lg backdrop-blur-md hover:border-amber-400/60"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-amber-300" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
              <span className="hidden lg:inline">{isFullscreen ? 'Window' : 'Fullscreen'}</span>
            </button>
          )}

          {stats.isPlaying && (
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={onExitPlay}
                title="Pause / Menu (Esc)"
                aria-label="Pause game (Esc)"
                className="flex min-h-[40px] items-center justify-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/70 px-2.5 py-2 text-xs font-semibold text-stone-200 shadow-lg backdrop-blur-md hover:border-amber-400/60"
              >
                <Pause className="h-4 w-4" />
                <span className="hidden md:inline">Menu</span>
              </button>
              {!stats.isTouchDevice && (
                <span className="mt-0.5 rounded bg-stone-950/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-300">
                  [Esc]
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pause / Entry Card */}
      {!stats.isPlaying && !modalOpen && (
        <div
          ref={pauseDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="timber-title"
          className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-black/45 px-3 pb-3 pt-24 backdrop-blur-[2px] sm:px-4 sm:pb-4 sm:pt-20"
        >
          <div className="touch-pan-y max-h-[calc(100dvh-7rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/40 bg-stone-950/92 p-4 text-center shadow-2xl sm:p-6">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <Axe className="h-6 w-6" />
            </div>
            <h1 id="timber-title" className="text-xl font-black tracking-tight text-stone-100 sm:text-2xl">
              Timberfall
            </h1>
            <p className="mt-1 text-xs text-stone-300 sm:text-sm">
              Fell pines into domino chains, roll timber into rushing river rapids, ride logs past
              boulders to the Sawmill, and hire a beaver crew.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onEnterValley}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-stone-950 shadow-lg transition hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {stats.isTouchDevice ? 'Tap to Chop Timber' : 'Click to Chop Timber'}
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-bold text-stone-100 sm:hidden"
              >
                <ShoppingBag className="h-4 w-4 text-amber-400" />
                Shop
              </button>

              <button
                type="button"
                onClick={onOpenJournal}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-bold text-stone-100 sm:hidden"
              >
                <BookOpen className="h-4 w-4 text-lime-400" />
                Skills
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-stone-800 bg-stone-900/80 p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-200">
                  {stats.isTouchDevice ? 'HUD & Stick Size' : 'HUD Size'}: {Math.round(hudScale * 100)}%
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeHudScale(hudScale - 0.1)}
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-stone-800 text-stone-200"
                    aria-label="Decrease HUD size"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeHudScale(1)}
                    className="min-h-[36px] rounded-lg bg-stone-800 px-2.5 text-[11px] font-bold text-amber-300"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeHudScale(hudScale + 0.1)}
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-stone-800 text-stone-200"
                    aria-label="Increase HUD size"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 pt-2.5">
                <div className="flex items-center gap-1">
                  {(['first', 'second', 'third'] as PovMode[]).map((m, idx) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => onSetPov(m)}
                      aria-pressed={stats.povMode === m}
                      className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-bold ${
                        stats.povMode === m
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-800 text-stone-300'
                      }`}
                    >
                      {m === 'first' ? '1st' : m === 'second' ? '2nd' : '3rd'}
                      {!stats.isTouchDevice ? ` (${idx + 1})` : ''}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-live="polite"
                  onClick={() => {
                    if (confirmReset) {
                      setConfirmReset(false);
                      onResetValley();
                    } else {
                      setConfirmReset(true);
                    }
                  }}
                  className={`flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold transition ${
                    confirmReset ? 'bg-rose-600 text-white' : 'bg-stone-800 text-rose-300 hover:bg-stone-700'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {confirmReset ? 'Confirm Reset?' : 'New Valley'}
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-left text-[11px] text-stone-300">
              <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                <span className="font-bold text-amber-300">
                  {stats.isTouchDevice ? 'Left Stick' : 'WASD + Shift'}
                </span>{' '}
                — Run / Sprint
              </div>
              <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                <span className="font-bold text-amber-300">
                  {stats.isTouchDevice ? 'Tap/Hold Right' : 'Hold LMB / E / DblClick'}
                </span>{' '}
                — Chop &amp; Aim Domino
              </div>
              <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                <span className="font-bold text-emerald-300">
                  {stats.isTouchDevice ? 'Mill / Toss' : 'F Mill • G Toss'}
                </span>{' '}
                — Deliver or Throw Logs to River
              </div>
              <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                <span className="font-bold text-cyan-300">
                  {stats.isTouchDevice ? 'Jump + Surge' : 'B / J / Q / C / Space'}
                </span>{' '}
                — Shop / Skills / Surge / Hero / Jump
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Timber Contract & Hazard Alerts */}
      {stats.isPlaying && !modalOpen && (
        <div className="pointer-events-none fixed top-16 left-2.5 z-20 flex flex-col gap-1.5 sm:left-3">
          {stats.activeContract && (
            <div className="w-60 rounded-xl border border-amber-500/40 bg-stone-950/75 px-3 py-2 shadow-lg backdrop-blur-md">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <span>Contract • +${stats.activeContract.rewardCash}</span>
                <span className="text-stone-300">{Math.ceil(stats.activeContract.timeRemaining)}s</span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-stone-100">
                {stats.activeContract.title}
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        (stats.activeContract.progress / Math.max(1, stats.activeContract.target)) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-bold text-amber-200">
                  {stats.activeContract.progress}/{stats.activeContract.target}
                </span>
              </div>
            </div>
          )}

          {stats.activeLogjams > 0 && (
            <div className="w-fit rounded-lg border border-orange-400/60 bg-orange-950/80 px-2.5 py-1 text-[11px] font-bold text-orange-200 shadow-lg backdrop-blur-md">
              LOGJAM IN RAPIDS ({stats.activeLogjams}) — Chop Boulder!
            </div>
          )}

          {stats.bearNearbyDistance !== null && (
            <div className="w-fit animate-pulse rounded-lg border border-rose-500/70 bg-rose-950/85 px-2.5 py-1 text-[11px] font-bold text-rose-200 shadow-lg backdrop-blur-md">
              GRIZZLY NEARBY ({stats.bearNearbyDistance.toFixed(1)}m) — Swing to Repel!
            </div>
          )}
        </div>
      )}

      {/* Active Play Stun Warning Banner */}
      {stats.isPlaying && !modalOpen && stats.stunnedRemaining > 0 && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-40 -translate-x-1/2">
          <div className="animate-bounce rounded-xl border border-rose-400/80 bg-rose-950/90 px-4 py-2 text-center shadow-2xl backdrop-blur-md">
            <div className="text-xs font-black tracking-wide text-rose-200">
              CRUSHED! STUNNED ({stats.stunnedRemaining.toFixed(1)}s)
            </div>
            <div className="text-[10px] font-medium text-rose-300">
              Dodge amber-red fall zones when felling tall pines!
            </div>
          </div>
        </div>
      )}

      {/* Bottom Dock & Prompts */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        {stats.isPlaying && !modalOpen && stats.targetTree && (
          <div className="pointer-events-none w-56 rounded-xl border border-stone-600/70 bg-stone-950/80 px-3 py-1.5 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span
                className={
                  stats.targetTree.kind === 1
                    ? 'text-yellow-300'
                    : stats.targetTree.kind === 2
                      ? 'text-orange-300'
                      : stats.targetTree.kind === 3
                        ? 'text-indigo-300'
                        : 'text-lime-300'
                }
              >
                {stats.targetTree.name}
              </span>
              <span className="text-stone-300">
                {stats.targetTree.hp.toFixed(1)}/{stats.targetTree.maxHp.toFixed(1)}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  stats.targetTree.kind === 1
                    ? 'bg-yellow-400'
                    : stats.targetTree.kind === 2
                      ? 'bg-orange-400'
                      : stats.targetTree.kind === 3
                        ? 'bg-indigo-400'
                        : 'bg-lime-400'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (stats.targetTree.hp / Math.max(0.1, stats.targetTree.maxHp)) * 100),
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className={`flex flex-wrap items-center justify-center gap-2 ${stats.isTouchDevice && stats.isPlaying ? 'mb-16' : ''}`}>
          {stats.nearSawmill && stats.carriedLogs > 0 && (
            <button
              type="button"
              onClick={onDeliverAtSawmill}
              className="pointer-events-auto min-h-[40px] animate-pulse rounded-xl border border-emerald-400/60 bg-emerald-500/25 px-4 py-2 text-xs font-bold text-emerald-100 shadow-lg backdrop-blur-md"
            >
              {stats.isTouchDevice ? 'Tap to Mill' : 'Press [F] to Mill'} {stats.carriedLogs} Log
              {stats.carriedLogs === 1 ? '' : 's'} (+$
              {(stats.carriedLogs * stats.effectiveLogValue).toFixed(2)})
            </button>
          )}

          {stats.isPlaying && !stats.nearSawmill && !stats.isTouchDevice && stats.carriedLogs > 0 && (
            <div className="rounded-xl border border-amber-400/50 bg-stone-950/75 px-3 py-1.5 text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur-md">
              Press [G] near river to Toss {stats.carriedLogs} Log{stats.carriedLogs === 1 ? '' : 's'} into rapids
            </div>
          )}

          {stats.nearRelicDistance !== null && (
            <div className="flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-950/75 px-3 py-1 text-[11px] font-semibold text-violet-200 shadow-lg backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-violet-300" />
              Scout Sense ~{stats.nearRelicDistance.toFixed(1)}m
            </div>
          )}
        </div>

        {/* Mini-Radar on Desktop */}
        {stats.isPlaying && !stats.isTouchDevice && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed hidden h-20 w-20 rounded-full border border-amber-400/35 bg-stone-950/65 shadow-lg backdrop-blur-md md:block"
            style={{
              left: 'max(0.75rem, env(safe-area-inset-left))',
              bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
            }}
          >
            {/* River strip */}
            <div className="absolute top-0 bottom-0 left-1/2 w-1.5 -translate-x-1/2 bg-sky-500/40" />
            <div
              title="Sawmill"
              className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-amber-400"
              style={{ top: `${50 + (14 / Math.max(1, stats.zoneRadius)) * 38}%` }}
            />
            <div
              className="absolute"
              style={{
                left: `${50 + (stats.playerX / Math.max(1, stats.zoneRadius)) * 38}%`,
                top: `${50 + (stats.playerZ / Math.max(1, stats.zoneRadius)) * 38}%`,
                transform: `translate(-50%, -50%) rotate(${-stats.playerYaw}rad)`,
              }}
            >
              <div className="h-0 w-0 border-x-[4px] border-b-[9px] border-x-transparent border-b-lime-300 drop-shadow" />
            </div>
          </div>
        )}

        {stats.isPlaying && !stats.isTouchDevice && (
          <div className="pointer-events-auto flex w-full max-w-[min(28rem,calc(100vw-1.5rem))] items-center gap-3 rounded-2xl border border-stone-700/50 bg-stone-950/70 px-3.5 py-2 shadow-xl backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: tool.color }}
                />
                <span className="truncate text-xs font-bold text-stone-100">{tool.name}</span>
              </div>
              <div className="text-[10px] text-stone-400">
                {stats.effectiveChopPower.toFixed(1)} pow • {stats.effectiveReach.toFixed(1)}m reach
              </div>
            </div>

            <div className="w-36 sm:w-44">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className={carryFull ? 'text-rose-400 animate-pulse' : 'text-stone-300'}>
                  {carryFull ? 'SLING FULL' : 'Log Sling'}
                </span>
                <span className="text-amber-300">
                  {stats.carriedLogs}/{stats.carryCapacity}
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stone-800">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    carryFull ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${carryPct}%` }}
                />
              </div>
            </div>

            {stats.carriedLogs > 0 && (
              <button
                type="button"
                onClick={onTossLogs}
                disabled={stats.stunnedRemaining > 0}
                aria-label="Toss Carried Logs (G)"
                className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
              >
                <span className="flex items-center gap-1">
                  <SendHorizontal className="h-3 w-3" /> G
                </span>
              </button>
            )}

            {hasSurge && (
              <button
                type="button"
                onClick={onTriggerSurge}
                disabled={stats.surgeCooldown > 0 || stats.surgeActive > 0}
                aria-label="Trigger Timber Surge (Q)"
                className="shrink-0 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-300 disabled:opacity-50"
              >
                <span className="flex items-center gap-1">
                  <Zap className="h-3 w-3" />
                  {stats.surgeActive > 0
                    ? `${Math.ceil(stats.surgeActive)}s`
                    : stats.surgeCooldown > 0
                      ? `${Math.ceil(stats.surgeCooldown)}s`
                      : 'Q'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
