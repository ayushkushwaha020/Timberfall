import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Axe, SendHorizontal, Zap } from 'lucide-react';
import { GameStatsSnapshot } from '../types/game';

interface MobileControlsProps {
  stats: GameStatsSnapshot;
  hudScale: number;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchChop: (active: boolean) => void;
  onJump: () => void;
  onTriggerSurge: () => void;
  onTossLogs: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  stats,
  hudScale,
  onTouchMove,
  onTouchLook,
  onTouchChop,
  onJump,
  onTriggerSurge,
  onTossLogs,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [autoChop, setAutoChop] = useState(false);
  const [holdChop, setHoldChop] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });
  const lookStartPos = useRef({ x: 0, y: 0 });
  const lookStartTime = useRef(0);
  const lookMovedDist = useRef(0);
  const lookIsRightHalf = useRef(false);
  const autoChopRef = useRef(false);
  const lastRightTapTime = useRef(0);

  const moveCbRef = useRef(onTouchMove);
  const chopCbRef = useRef(onTouchChop);
  moveCbRef.current = onTouchMove;
  chopCbRef.current = onTouchChop;

  useEffect(() => {
    const resetTouches = () => {
      stickTouchId.current = null;
      lookTouchId.current = null;
      autoChopRef.current = false;
      setStickActive(false);
      setAutoChop(false);
      setHoldChop(false);
      setKnobOffset({ x: 0, y: 0 });
      moveCbRef.current(0, 0);
      chopCbRef.current(false);
    };
    const onVis = () => {
      if (document.hidden) resetTouches();
    };
    window.addEventListener('blur', resetTouches);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', resetTouches);
      document.removeEventListener('visibilitychange', onVis);
      resetTouches();
    };
  }, []);

  const baseSize = Math.round(104 * hudScale);
  const knobSize = Math.round(42 * hudScale);
  const maxRadius = Math.round(36 * hudScale);
  const subBtnSize = Math.max(44, Math.round(44 * hudScale));
  const hasSurge = (stats.skills.fell_surge || 0) >= 1;
  const surgeDisabled = stats.surgeCooldown > 0 || stats.surgeActive > 0;

  const updateStick = (cx: number, cy: number) => {
    const dx = cx - stickCenter.current.x;
    const dy = cy - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: nx, y: ny });
    moveCbRef.current(nx / maxRadius, -ny / maxRadius);
  };

  const isChoppingActive = autoChop || holdChop;

  return (
    <>
      {/* Fullscreen look + right-half tap/hold continuous chop */}
      <div
        className="fixed inset-0 z-10 touch-none"
        onTouchStart={(e) => {
          if (lookTouchId.current !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          lookTouchId.current = t.identifier;
          lastLookPos.current = { x: t.clientX, y: t.clientY };
          lookStartPos.current = { x: t.clientX, y: t.clientY };
          lookStartTime.current = performance.now();
          lookMovedDist.current = 0;

          const isRight = t.clientX >= window.innerWidth * 0.5;
          lookIsRightHalf.current = isRight;
          if (isRight) {
            setHoldChop(true);
            chopCbRef.current(true);
          }
        }}
        onTouchMove={(e) => {
          if (lookTouchId.current === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchId.current) {
              const dx = t.clientX - lastLookPos.current.x;
              const dy = t.clientY - lastLookPos.current.y;
              lookMovedDist.current = Math.max(
                lookMovedDist.current,
                Math.hypot(t.clientX - lookStartPos.current.x, t.clientY - lookStartPos.current.y),
              );
              lastLookPos.current = { x: t.clientX, y: t.clientY };
              onTouchLook(dx, dy);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
              const now = performance.now();
              const elapsed = now - lookStartTime.current;
              const isTap = lookMovedDist.current < 14 && elapsed < 280;
              if (lookIsRightHalf.current && isTap) {
                const isDoubleTap = now - lastRightTapTime.current < 400;
                lastRightTapTime.current = now;
                const next = isDoubleTap ? true : !autoChopRef.current;
                autoChopRef.current = next;
                setAutoChop(next);
                setHoldChop(false);
                chopCbRef.current(next);
              } else {
                setHoldChop(false);
                chopCbRef.current(autoChopRef.current);
              }
              lookIsRightHalf.current = false;
              break;
            }
          }
        }}
        onTouchCancel={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
              setHoldChop(false);
              chopCbRef.current(autoChopRef.current);
              lookIsRightHalf.current = false;
              break;
            }
          }
        }}
      />

      {isChoppingActive && (
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            autoChopRef.current = false;
            setAutoChop(false);
            setHoldChop(false);
            chopCbRef.current(false);
          }}
          className="pointer-events-auto fixed z-20 flex items-center gap-1 rounded-full border border-amber-400/50 bg-stone-950/75 px-2.5 py-1 text-[10px] font-bold text-amber-300 backdrop-blur-sm"
          style={{
            right: 'max(1rem, env(safe-area-inset-right))',
            top: 'max(4.5rem, calc(env(safe-area-inset-top) + 3.5rem))',
          }}
        >
          <Axe className="h-3 w-3" />
          {autoChop ? 'AUTO-CHOP (TAP TO STOP)' : 'CHOPPING'}
        </button>
      )}

      {/* Left Virtual Movement Stick */}
      <div
        role="application"
        aria-label="Movement Joystick"
        className={`fixed z-30 flex touch-none items-center justify-center rounded-full border-2 border-amber-400/45 bg-stone-950/35 backdrop-blur-[2px] transition-opacity ${
          stickActive ? 'opacity-95' : 'opacity-65'
        }`}
        style={{
          width: `${baseSize}px`,
          height: `${baseSize}px`,
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          left: 'max(1rem, env(safe-area-inset-left))',
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          if (stickTouchId.current !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          const rect = e.currentTarget.getBoundingClientRect();
          stickTouchId.current = t.identifier;
          stickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          setStickActive(true);
          updateStick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          if (stickTouchId.current === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === stickTouchId.current) {
              updateStick(t.clientX, t.clientY);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === stickTouchId.current) {
              stickTouchId.current = null;
              setStickActive(false);
              setKnobOffset({ x: 0, y: 0 });
              moveCbRef.current(0, 0);
              break;
            }
          }
        }}
        onTouchCancel={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === stickTouchId.current) {
              stickTouchId.current = null;
              setStickActive(false);
              setKnobOffset({ x: 0, y: 0 });
              moveCbRef.current(0, 0);
              break;
            }
          }
        }}
      >
        <div
          className="rounded-full border border-amber-200/80 bg-amber-400/80 shadow-lg"
          style={{
            width: `${knobSize}px`,
            height: `${knobSize}px`,
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Jump + Toss + Surge Buttons */}
      <div
        className="fixed z-30 flex touch-none items-center gap-2.5"
        style={{
          right: 'max(1rem, env(safe-area-inset-right))',
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
      >
        {stats.carriedLogs > 0 && (
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (stats.stunnedRemaining <= 0) onTossLogs();
            }}
            disabled={stats.stunnedRemaining > 0}
            style={{ width: `${subBtnSize}px`, height: `${subBtnSize}px` }}
            className="flex flex-col items-center justify-center rounded-full border border-amber-400/70 bg-amber-500/30 text-[10px] font-bold text-amber-100 shadow-lg backdrop-blur-sm active:scale-95 disabled:opacity-45"
            aria-label="Toss Carried Logs"
          >
            <SendHorizontal className="h-4 w-4" />
            <span>Toss</span>
          </button>
        )}
        {hasSurge && (
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!surgeDisabled) onTriggerSurge();
            }}
            disabled={surgeDisabled}
            style={{ width: `${subBtnSize}px`, height: `${subBtnSize}px` }}
            className={`flex flex-col items-center justify-center rounded-full border text-[10px] font-bold shadow-lg backdrop-blur-sm transition active:scale-95 ${
              stats.surgeActive > 0
                ? 'border-cyan-300 bg-cyan-500/35 text-cyan-200'
                : stats.surgeCooldown > 0
                  ? 'border-stone-700 bg-stone-900/75 text-stone-400 opacity-65'
                  : 'border-cyan-400/60 bg-cyan-950/70 text-cyan-300 opacity-90'
            }`}
            aria-label="Trigger Timber Surge"
          >
            <Zap className="h-4 w-4" />
            {stats.surgeActive > 0 && <span>{Math.ceil(stats.surgeActive)}s</span>}
            {stats.surgeActive <= 0 && stats.surgeCooldown > 0 && (
              <span>{Math.ceil(stats.surgeCooldown)}s</span>
            )}
          </button>
        )}
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onJump();
          }}
          style={{ width: `${subBtnSize}px`, height: `${subBtnSize}px` }}
          className="flex items-center justify-center rounded-full border border-stone-400/50 bg-stone-900/65 text-stone-100 opacity-80 shadow-lg backdrop-blur-sm active:scale-95 active:opacity-100"
          aria-label="Jump"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </div>
    </>
  );
};
