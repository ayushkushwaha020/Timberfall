import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HUD } from './components/HUD';
import { MobileControls } from './components/MobileControls';
import { ToastFeed } from './components/ToastFeed';
import { TimberfallScene } from './engine/TimberfallScene';

const ShopModal = lazy(() =>
  import('./components/ShopModal').then((m) => ({ default: m.ShopModal })),
);
const JournalModal = lazy(() =>
  import('./components/JournalModal').then((m) => ({ default: m.JournalModal })),
);
import {
  CharacterId,
  CrewUpgradeId,
  GameStatsSnapshot,
  PovMode,
  SawmillUpgradeId,
  ToastItem,
  ToolId,
  UpgradeId,
} from './types/game';

const HUD_SCALE_KEY = 'timberfall_hud_scale';

const INITIAL_STATS: GameStatsSnapshot = {
  cash: 0,
  totalEarned: 0,
  totalLogsDelivered: 0,
  carriedLogs: 0,
  carryCapacity: 3,
  riverLogsCount: 0,
  activeLogjams: 0,
  zoneClearedPct: 0,
  currentZone: 1,
  totalZones: 15,
  zoneUnlockCost: 180,
  pendingZoneUnlock: false,
  allZonesCleared: false,
  level: 1,
  xp: 0,
  xpToNext: 40,
  skillPoints: 0,
  characterId: 'classic_logger',
  equippedTool: 'hatchet',
  unlockedTools: ['hatchet'],
  upgrades: { edge: 0, reach: 0, carry: 0, bounty: 0, boots: 0 },
  sawmillUpgrades: { sorterChute: 0, dryingKiln: 0, millWagon: 0 },
  hasBeaverCrew: false,
  crewUpgrades: { crewSpeed: 0, crewStrength: 0, crewBonus: 0 },
  beaverFleet: [],
  crewStateLabel: 'Standby at Sawmill',
  crewCycles: 0,
  skills: {},
  foundRelicIds: [],
  nearSawmill: false,
  nearRelicDistance: null,
  surgeActive: 0,
  surgeCooldown: 0,
  stunnedRemaining: 0,
  feverMult: 1.0,
  feverRemaining: 0,
  bearNearbyDistance: null,
  targetTree: null,
  activeContract: null,
  isPlaying: false,
  isTouchDevice:
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      ('ontouchstart' in window && window.innerWidth < 1024)),
  povMode: 'third',
  effectiveChopPower: 1.65,
  effectiveReach: 2.3,
  effectiveLogValue: 12,
  effectiveSpeed: 7.4,
  dominoCombo: 0,
  bestDominoChain: 1,
  playerX: -8.5,
  playerZ: 6,
  playerYaw: Math.PI * 0.15,
  zoneRadius: 26,
  sawmillDistance: 11.6,
};

function readInitialHudScale(): number {
  try {
    const raw = localStorage.getItem(HUD_SCALE_KEY);
    if (!raw) return 0.95;
    const val = parseFloat(raw);
    return Number.isFinite(val) ? Math.max(0.7, Math.min(1.3, val)) : 0.95;
  } catch {
    return 0.95;
  }
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TimberfallScene | null>(null);
  const toastIdRef = useRef(1);
  const resumeAfterModalRef = useRef(false);

  const [stats, setStats] = useState<GameStatsSnapshot>(INITIAL_STATS);
  const [liveTouchDevice, setLiveTouchDevice] = useState<boolean>(INITIAL_STATS.isTouchDevice);
  const [modal, setModal] = useState<'shop' | 'journal' | null>(null);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudScale, setHudScale] = useState<number>(readInitialHudScale);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);
  const fullscreenSupported =
    typeof document !== 'undefined' &&
    !isStandalone &&
    Boolean(
      document.fullscreenEnabled ||
        (document as Document & { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled,
    );

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    try {
      const game = new TimberfallScene(mountRef.current, {
        onStatsUpdate: setStats,
        onToast: pushToast,
        onOpenModal: (next) => setModal((prev) => (prev === next ? null : next)),
        onToggleMute: () => {
          const next = !soundEngine.isMuted();
          soundEngine.setMuted(next);
          setMuted(next);
        },
        onContextLostChange: setContextLost,
      });
      sceneRef.current = game;
      return () => {
        game.dispose();
        sceneRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL could not be initialized on this browser.',
      );
      return undefined;
    }
  }, []);

  useEffect(() => {
    const checkTouch = () => {
      const next =
        window.matchMedia?.('(pointer: coarse)').matches ||
        ('ontouchstart' in window && window.innerWidth < 1024);
      setLiveTouchDevice(Boolean(next));
    };
    window.addEventListener('resize', checkTouch);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', checkTouch);
    return () => {
      window.removeEventListener('resize', checkTouch);
      mq?.removeEventListener?.('change', checkTouch);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setModalOpen(modal !== null);
  }, [modal]);

  useEffect(() => {
    const onFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);

  const closeModal = useCallback(() => {
    setModal(null);
    if (resumeAfterModalRef.current) {
      resumeAfterModalRef.current = false;
      sceneRef.current?.requestPlay(liveTouchDevice);
    }
  }, [liveTouchDevice]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && modal !== null) closeModal();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [modal, closeModal]);

  const handleToggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
      }
    } catch {
      pushToast({
        title: 'Fullscreen Blocked',
        subtitle: 'Browser prevented fullscreen transition.',
        tone: 'amber',
      });
    }
  };

  const handleChangeHudScale = (next: number) => {
    const clamped = Math.round(Math.max(0.7, Math.min(1.3, next)) * 100) / 100;
    setHudScale(clamped);
    try {
      localStorage.setItem(HUD_SCALE_KEY, String(clamped));
    } catch {
      // ignore
    }
  };

  const handleTouchMove = useCallback((x: number, y: number) => {
    sceneRef.current?.setTouchMove(x, y);
  }, []);
  const handleTouchLook = useCallback((dx: number, dy: number) => {
    sceneRef.current?.addTouchLook(dx, dy);
  }, []);
  const handleTouchChop = useCallback((active: boolean) => {
    sceneRef.current?.setTouchChop(active);
  }, []);
  const handleJump = useCallback(() => {
    sceneRef.current?.triggerJump();
  }, []);
  const handleTriggerSurge = useCallback(() => {
    sceneRef.current?.triggerSurge();
  }, []);
  const handleTossLogs = useCallback(() => {
    sceneRef.current?.tossLogs();
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-stone-950">
      <div ref={mountRef} className="h-full w-full touch-none" aria-label="3D Forest Viewport" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-rose-500/40 bg-stone-900 p-6">
            <h1 className="text-lg font-bold text-rose-300">3D Graphics Unavailable</h1>
            <p className="mt-2 text-xs text-stone-300">{webglError}</p>
          </div>
        </div>
      )}

      {contextLost && !webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-6 text-center backdrop-blur-sm">
          <div className="max-w-sm rounded-2xl border border-amber-500/40 bg-stone-900 p-6 shadow-2xl">
            <h2 className="text-base font-bold text-amber-300">3D Graphics Paused</h2>
            <p className="mt-2 text-xs text-stone-300">
              Your device temporarily paused WebGL graphics. Progress is saved automatically.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[44px] rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950"
            >
              Restore View
            </button>
          </div>
        </div>
      )}

      {liveTouchDevice && stats.isPlaying && modal === null && (
        <MobileControls
          stats={{ ...stats, isTouchDevice: liveTouchDevice }}
          hudScale={hudScale}
          onTouchMove={handleTouchMove}
          onTouchLook={handleTouchLook}
          onTouchChop={handleTouchChop}
          onJump={handleJump}
          onTriggerSurge={handleTriggerSurge}
          onTossLogs={handleTossLogs}
        />
      )}

      <HUD
        stats={{ ...stats, isTouchDevice: liveTouchDevice }}
        muted={muted}
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        hudScale={hudScale}
        modalOpen={modal !== null}
        onEnterValley={() => sceneRef.current?.requestPlay(liveTouchDevice)}
        onExitPlay={() => sceneRef.current?.exitPlay()}
        onOpenShop={() => {
          resumeAfterModalRef.current = stats.isPlaying;
          sceneRef.current?.exitPlay();
          setModal('shop');
        }}
        onOpenJournal={() => {
          resumeAfterModalRef.current = stats.isPlaying;
          sceneRef.current?.exitPlay();
          setModal('journal');
        }}
        onToggleMute={() => {
          const next = !muted;
          soundEngine.setMuted(next);
          setMuted(next);
        }}
        onToggleFullscreen={handleToggleFullscreen}
        onChangeHudScale={handleChangeHudScale}
        onDeliverAtSawmill={() => sceneRef.current?.deliverAtSawmill()}
        onTossLogs={handleTossLogs}
        onTriggerSurge={() => sceneRef.current?.triggerSurge()}
        onResetValley={() => sceneRef.current?.resetSave()}
        onSetPov={(m: PovMode) => sceneRef.current?.setPovMode(m)}
        onCycleCharacter={() => sceneRef.current?.cycleCharacter()}
      />

      <ToastFeed toasts={toasts} />

      {modal === 'shop' && (
        <Suspense fallback={null}>
          <ShopModal
            stats={{ ...stats, isTouchDevice: liveTouchDevice }}
            onClose={closeModal}
            onSelectCharacter={(id: CharacterId) => sceneRef.current?.setCharacter(id)}
            onBuyOrEquipTool={(id: ToolId) => sceneRef.current?.buyOrEquipTool(id)}
            onBuyUpgrade={(id: UpgradeId) => sceneRef.current?.buyUpgrade(id)}
            onBuySawmillUpgrade={(id: SawmillUpgradeId) => sceneRef.current?.buySawmillUpgrade(id)}
            onBuyBeaverCrew={() => sceneRef.current?.buyBeaverCrew()}
            onBuyCrewUpgrade={(id: CrewUpgradeId, unitIdx?: number) =>
              sceneRef.current?.buyCrewUpgrade(id, unitIdx)
            }
          />
        </Suspense>
      )}

      {modal === 'journal' && (
        <Suspense fallback={null}>
          <JournalModal
            stats={{ ...stats, isTouchDevice: liveTouchDevice }}
            onClose={closeModal}
            onBuySkill={(id: string) => sceneRef.current?.buySkill(id)}
            onRespecSkills={() => sceneRef.current?.respecSkills()}
          />
        </Suspense>
      )}
    </main>
  );
}

export default App;
