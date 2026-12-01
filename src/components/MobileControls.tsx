import React, { useEffect, useRef, useState } from 'react';
import { bossTransform } from '../game/bossTransform';

interface MobileControlsProps {
  dashCooldownRatio: number;
  onMoveVector: (x: number, y: number) => void;
  onAimStick: (x: number, y: number, active: boolean) => void;
  onDash: () => void;
  onReload: () => void;
  onBossUlt?: () => void;
  onBossSpecial2?: () => void;
  onBossSpecial3?: () => void;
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
  onBossUlt,
  onBossSpecial2,
  onBossSpecial3,
}) => {
  const leftZoneRef = useRef<HTMLDivElement>(null);
  const lastDirRef = useRef<{ x: number; y: number }>({ x: 1, y: 0 });
  const shootingRef = useRef(false);

  const [boss, setBoss] = useState(() => bossTransform.getSnapshot());
  const [isShooting, setIsShooting] = useState(false);

  useEffect(() => bossTransform.subscribe(() => setBoss(bossTransform.getSnapshot())), []);

  const [leftStick, setLeftStick] = useState<FloatingStickState>({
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

    const mag = Math.hypot(res.nx, res.ny);
    if (mag > 0.15) {
      const ux = res.nx / mag;
      const uy = res.ny / mag;
      lastDirRef.current = { x: ux, y: uy };
      if (shootingRef.current) {
        onAimStick(ux, uy, true);
      }
    }
  };

  const handleLeftPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftStick.pointerId !== e.pointerId) return;
    setLeftStick({ active: false, pointerId: null, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onMoveVector(0, 0);
  };

  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    shootingRef.current = true;
    setIsShooting(true);
    onAimStick(lastDirRef.current.x, lastDirRef.current.y, true);
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    shootingRef.current = false;
    setIsShooting(false);
    onAimStick(0, 0, false);
  };

  const dashReady = dashCooldownRatio <= 0.01;
  const chargePct = Math.min(100, Math.round((boss.killsCharge / boss.maxCharge) * 100));
  const isBossActive = boss.activeTimer > 0;
  const isZombieBoss = boss.activeFaction === 'zombie';
  const s1Ready = boss.specialCooldown <= 0.05;
  const s2Ready = boss.special2Cooldown <= 0.05;
  const s3Ready = boss.special3Cooldown <= 0.05;
  const s1Pct = Math.round((1 - Math.min(1, boss.specialCooldown / Math.max(0.1, boss.specialMax))) * 100);
  const s2Pct = Math.round((1 - Math.min(1, boss.special2Cooldown / Math.max(0.1, boss.special2Max))) * 100);
  const s3Pct = Math.round((1 - Math.min(1, boss.special3Cooldown / Math.max(0.1, boss.special3Max))) * 100);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-14 z-20 flex items-end justify-between px-2.5 sm:px-6 pb-1">
      {/* Left Floating Movement Stick */}
      <div
        ref={leftZoneRef}
        onPointerDown={handleLeftPointerDown}
        onPointerMove={handleLeftPointerMove}
        onPointerUp={handleLeftPointerUp}
        onPointerCancel={handleLeftPointerUp}
        style={{ touchAction: 'none' }}
        className="pointer-events-auto relative w-28 h-28 sm:w-36 sm:h-36 flex items-center justify-center"
        aria-label="Move Joystick"
      >
        <div
          className={`w-22 h-22 sm:w-24 sm:h-24 rounded-full border-2 border-slate-500/40 bg-slate-950/35 flex items-center justify-center transition-opacity ${
            leftStick.active ? 'opacity-20' : 'opacity-100'
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-emerald-400/75 border-2 border-emerald-200 shadow-md" />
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

      {/* Right Action Cluster — guaranteed >=6px separation across every button */}
      <div className="relative w-48 h-[168px] flex items-end justify-end">
        {/* Boss Special 3 — directly above Skill 1 when transformed */}
        {isBossActive && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBossSpecial3?.();
            }}
            className={`pointer-events-auto absolute bottom-[130px] right-0 z-20 overflow-hidden h-8 w-[92px] rounded-xl border-2 px-1.5 text-[10px] font-black shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap ${
              s3Ready
                ? isZombieBoss
                  ? 'bg-gradient-to-r from-fuchsia-500 to-emerald-400 border-emerald-100 text-slate-950'
                  : 'bg-gradient-to-r from-rose-500 to-amber-300 border-amber-100 text-slate-950'
                : 'bg-slate-950/90 border-slate-600 text-slate-400'
            }`}
          >
            {!s3Ready && (
              <div
                className="absolute inset-y-0 left-0 bg-slate-500/35"
                style={{ width: `${s3Pct}%` }}
              />
            )}
            <span className="relative z-10">
              {s3Ready
                ? isZombieBoss
                  ? '🦴 LANCE'
                  : '☄ ORBIT'
                : `${boss.special3Cooldown.toFixed(1)}s`}
            </span>
          </button>
        )}

        {/* Boss Special 2 — strictly left of Skill 1/3 at right-[98px] */}
        {isBossActive && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBossSpecial2?.();
            }}
            className={`pointer-events-auto absolute bottom-[112px] right-[98px] z-20 overflow-hidden h-8 w-[78px] rounded-xl border-2 px-1.5 text-[10px] font-black shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap ${
              s2Ready
                ? isZombieBoss
                  ? 'bg-gradient-to-r from-emerald-500 to-lime-400 border-lime-200 text-slate-950'
                  : 'bg-gradient-to-r from-sky-500 to-cyan-300 border-sky-100 text-slate-950'
                : 'bg-slate-950/90 border-slate-600 text-slate-400'
            }`}
          >
            {!s2Ready && (
              <div
                className="absolute inset-y-0 left-0 bg-slate-500/35"
                style={{ width: `${s2Pct}%` }}
              />
            )}
            <span className="relative z-10">
              {s2Ready
                ? isZombieBoss
                  ? '☣ NOVA'
                  : '🛡 SHLD'
                : `${boss.special2Cooldown.toFixed(1)}s`}
            </span>
          </button>
        )}

        {/* Boss Ult / Move 1 — fixed 92px wide directly above SHOOT */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBossUlt?.();
          }}
          className={`pointer-events-auto absolute bottom-[92px] right-0 z-20 overflow-hidden h-8 w-[92px] rounded-xl border-2 px-1.5 text-[10px] font-black shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap ${
            isBossActive
              ? s1Ready
                ? isZombieBoss
                  ? 'bg-gradient-to-r from-lime-400 to-emerald-500 border-lime-200 text-slate-950 animate-pulse'
                  : 'bg-gradient-to-r from-orange-500 to-amber-400 border-amber-200 text-slate-950 animate-pulse'
                : 'bg-slate-950/90 border-emerald-500/50 text-emerald-200'
              : boss.ready
                ? 'bg-gradient-to-r from-rose-500 to-amber-400 border-amber-200 text-slate-950 animate-bounce'
                : 'bg-slate-950/90 border-purple-500/60 text-purple-200'
          }`}
        >
          {!isBossActive && !boss.ready && (
            <div
              className="absolute inset-y-0 left-0 bg-purple-600/45"
              style={{ width: `${chargePct}%` }}
            />
          )}
          {isBossActive && !s1Ready && (
            <div
              className="absolute inset-y-0 left-0 bg-emerald-500/35"
              style={{ width: `${s1Pct}%` }}
            />
          )}
          <span className="relative z-10 font-mono-num">
            {isBossActive
              ? s1Ready
                ? isZombieBoss
                  ? `💥 SLAM ${boss.activeTimer}s`
                  : `🚀 MISS ${boss.activeTimer}s`
                : `👑 ${boss.specialCooldown.toFixed(1)}s`
              : boss.ready
                ? '🔥 BOSS!'
                : `⚡ ${boss.killsCharge}/${boss.maxCharge}`}
          </span>
        </button>

        {/* RLD Button — cleanly left of SHOOT, below Special 2 */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onReload();
          }}
          className="pointer-events-auto absolute bottom-[54px] right-[98px] z-20 w-12 h-12 rounded-full bg-[#0b1116]/95 border-2 border-sky-400/85 text-[10px] font-extrabold text-sky-200 shadow-lg active:scale-90 transition-transform cursor-pointer"
        >
          RLD
        </button>

        {/* SPRINT Button — bottom-left of SHOOT */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDash();
          }}
          className={`pointer-events-auto absolute bottom-0 right-[98px] z-20 overflow-hidden w-12 h-12 rounded-full border-2 text-[9px] font-extrabold shadow-lg active:scale-90 transition-transform cursor-pointer ${
            dashReady
              ? 'bg-emerald-500/95 border-emerald-200 text-[#04120b]'
              : 'bg-slate-900/95 border-slate-600 text-slate-400'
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

        {/* Press & Hold SHOOT Button */}
        <div className="relative w-[84px] h-[84px] flex items-center justify-center">
          <button
            type="button"
            onPointerDown={handleShootDown}
            onPointerUp={handleShootUp}
            onPointerCancel={handleShootUp}
            style={{ touchAction: 'none' }}
            aria-label="Shoot Button"
            className={`pointer-events-auto w-[84px] h-[84px] rounded-full border-4 flex items-center justify-center font-black tracking-wider text-xs shadow-xl transition-transform cursor-pointer select-none ${
              isShooting
                ? 'scale-90 bg-rose-500 border-rose-100 text-white shadow-rose-500/50'
                : 'bg-rose-600/90 border-rose-300/80 text-rose-50 shadow-rose-900/40'
            }`}
          >
            SHOOT
          </button>
        </div>
      </div>
    </div>
  );
};
