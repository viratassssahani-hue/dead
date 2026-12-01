import React, { useEffect, useRef, useState } from 'react';
import { bossTransform } from '../game/bossTransform';

interface MobileControlsProps {
  dashCooldownRatio: number;
  onMoveVector: (x: number, y: number) => void;
  onAimStick: (x: number, y: number, active: boolean) => void;
  onDash: () => void;
  onReload: () => void;
  onCombo: () => void;
  onBossUlt?: () => void;
}

interface FloatingStickState {
  active: boolean;
  pointerId: number | null;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

const STICK_MAX_RADIUS = 44;

export const MobileControls: React.FC<MobileControlsProps> = ({
  dashCooldownRatio,
  onMoveVector,
  onAimStick,
  onDash,
  onReload,
  onCombo,
  onBossUlt,
}) => {
  const leftZoneRef = useRef<HTMLDivElement>(null);
  const rightZoneRef = useRef<HTMLDivElement>(null);
  const [boss, setBoss] = useState(() => bossTransform.getSnapshot());

  useEffect(() => bossTransform.subscribe(() => setBoss(bossTransform.getSnapshot())), []);

  const [leftStick, setLeftStick] = useState<FloatingStickState>({
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const [rightStick, setRightStick] = useState<FloatingStickState>({
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const computeDelta = (originX: number, originY: number, clientX: number, clientY: number) => {
    const dx = clientX - originX;
    const dy = clientY - originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    return { nx: kx / STICK_MAX_RADIUS, ny: ky / STICK_MAX_RADIUS, kx, ky };
  };

  const handleLeftPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = leftZoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 64;
    const oy = rect ? e.clientY - rect.top : 64;
    setLeftStick({ active: true, pointerId: e.pointerId, originX: ox, originY: oy, knobX: 0, knobY: 0 });
    onMoveVector(0, 0);
  };

  const handleLeftPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!leftStick.active || leftStick.pointerId !== e.pointerId) return;
    const rect = leftZoneRef.current?.getBoundingClientRect();
    const res = computeDelta(
      leftStick.originX,
      leftStick.originY,
      rect ? e.clientX - rect.left : 0,
      rect ? e.clientY - rect.top : 0
    );
    setLeftStick((prev) => ({ ...prev, knobX: res.kx, knobY: res.ky }));
    onMoveVector(res.nx, res.ny);
  };

  const handleLeftPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftStick.pointerId !== e.pointerId) return;
    setLeftStick({ active: false, pointerId: null, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onMoveVector(0, 0);
  };

  const handleRightPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = rightZoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 64;
    const oy = rect ? e.clientY - rect.top : 64;
    setRightStick({ active: true, pointerId: e.pointerId, originX: ox, originY: oy, knobX: 0, knobY: 0 });
    onAimStick(0, 0, true);
  };

  const handleRightPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rightStick.active || rightStick.pointerId !== e.pointerId) return;
    const rect = rightZoneRef.current?.getBoundingClientRect();
    const res = computeDelta(
      rightStick.originX,
      rightStick.originY,
      rect ? e.clientX - rect.left : 0,
      rect ? e.clientY - rect.top : 0
    );
    setRightStick((prev) => ({ ...prev, knobX: res.kx, knobY: res.ky }));
    onAimStick(res.nx, res.ny, true);
  };

  const handleRightPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightStick.pointerId !== e.pointerId) return;
    setRightStick({ active: false, pointerId: null, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onAimStick(0, 0, false);
  };

  const dashReady = dashCooldownRatio <= 0.01;
  const chargePct = Math.min(100, Math.round((boss.killsCharge / boss.maxCharge) * 100));

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-14 z-20 flex items-end justify-between px-3 sm:px-6 pb-2">
      {/* Left Floating Movement Stick */}
      <div
        ref={leftZoneRef}
        onPointerDown={handleLeftPointerDown}
        onPointerMove={handleLeftPointerMove}
        onPointerUp={handleLeftPointerUp}
        onPointerCancel={handleLeftPointerUp}
        style={{ touchAction: 'none' }}
        className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center"
        aria-label="Move Joystick"
      >
        <div
          className={`w-24 h-24 rounded-full border-2 border-slate-500/40 bg-slate-950/35 flex items-center justify-center transition-opacity ${
            leftStick.active ? 'opacity-20' : 'opacity-100'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-emerald-400/75 border-2 border-emerald-200 shadow-md" />
        </div>

        {leftStick.active && (
          <div
            className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-emerald-400/70 bg-slate-950/50 flex items-center justify-center pointer-events-none"
            style={{ left: leftStick.originX, top: leftStick.originY }}
          >
            <div
              className="w-11 h-11 rounded-full bg-emerald-400/90 border-2 border-emerald-100 shadow-lg"
              style={{ transform: `translate3d(${leftStick.knobX}px, ${leftStick.knobY}px, 0)` }}
            />
          </div>
        )}
        <span className="absolute bottom-0 text-[10px] font-semibold text-slate-400 tracking-wide pointer-events-none">
          MOVE
        </span>
      </div>

      {/* Right Shoot Cluster */}
      <div className="relative w-48 h-48 flex items-end justify-end">
        {/* 200-Kill Boss Transformation / Boss Special Attack Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onBossUlt?.();
          }}
          className={`pointer-events-auto absolute -top-12 right-2 z-30 overflow-hidden rounded-full border-2 px-3 py-1.5 text-[10px] font-black shadow-lg active:scale-95 transition cursor-pointer ${
            boss.activeTimer > 0
              ? 'bg-gradient-to-r from-lime-400 to-emerald-500 border-lime-200 text-slate-950 animate-pulse'
              : boss.ready
                ? 'bg-gradient-to-r from-rose-500 to-amber-400 border-amber-200 text-slate-950 animate-bounce'
                : 'bg-slate-950/90 border-purple-500/60 text-purple-200'
          }`}
        >
          {boss.activeTimer <= 0 && !boss.ready && (
            <div
              className="absolute inset-y-0 left-0 bg-purple-600/45"
              style={{ width: `${chargePct}%` }}
            />
          )}
          <span className="relative z-10">
            {boss.activeTimer > 0
              ? `👑 BOSS ATK (${boss.activeTimer}s)`
              : boss.ready
                ? '🔥 TRANSFORM BOSS!'
                : `⚡ BOSS ${boss.killsCharge}/${boss.maxCharge}`}
          </span>
        </button>

        {/* Top-Right of Shoot Stick: COMBO */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onCombo();
          }}
          className="pointer-events-auto absolute top-0 right-4 z-30 w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-amber-200 text-[10px] font-black text-slate-950 shadow-lg active:scale-90 transition-transform cursor-pointer"
        >
          COMBO
        </button>

        {/* Top-Left of Shoot Stick: RLD */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onReload();
          }}
          className="pointer-events-auto absolute top-8 left-4 z-30 w-12 h-12 rounded-full bg-slate-900/90 border-2 border-sky-400/80 text-[10px] font-extrabold text-sky-200 shadow-lg active:scale-90 transition-transform cursor-pointer"
        >
          RLD
        </button>

        {/* Bottom-Left of Shoot Stick: SPRINT */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          className={`pointer-events-auto absolute bottom-3 left-2 z-30 overflow-hidden w-13 h-13 rounded-full border-2 text-[10px] font-extrabold shadow-lg active:scale-90 transition-transform cursor-pointer ${
            dashReady
              ? 'bg-emerald-500/95 border-emerald-200 text-[#04120b]'
              : 'bg-slate-900/90 border-slate-600 text-slate-400'
          }`}
        >
          {!dashReady && (
            <div
              className="absolute inset-x-0 bottom-0 bg-emerald-500/30"
              style={{ height: `${Math.round((1 - dashCooldownRatio) * 100)}%` }}
            />
          )}
          <span className="relative z-10">SPRINT</span>
        </button>

        {/* Aim & Fire Joystick */}
        <div
          ref={rightZoneRef}
          onPointerDown={handleRightPointerDown}
          onPointerMove={handleRightPointerMove}
          onPointerUp={handleRightPointerUp}
          onPointerCancel={handleRightPointerUp}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative w-32 h-32 flex items-center justify-center"
          aria-label="Aim and Fire Joystick"
        >
          <div
            className={`w-24 h-24 rounded-full border-2 border-rose-400/50 bg-slate-950/35 flex items-center justify-center transition-opacity ${
              rightStick.active ? 'opacity-20' : 'opacity-100'
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-rose-500/85 border-2 border-rose-200 shadow-md" />
          </div>

          {rightStick.active && (
            <div
              className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-rose-400/80 bg-slate-950/50 flex items-center justify-center pointer-events-none"
              style={{ left: rightStick.originX, top: rightStick.originY }}
            >
              <div
                className="w-11 h-11 rounded-full bg-rose-500/90 border-2 border-rose-100 shadow-lg"
                style={{ transform: `translate3d(${rightStick.knobX}px, ${rightStick.knobY}px, 0)` }}
              />
            </div>
          )}
          <span className="absolute bottom-0 text-[10px] font-semibold text-rose-300 tracking-wide pointer-events-none">
            SHOOT
          </span>
        </div>
      </div>
    </div>
  );
};
