import React, { useEffect, useRef, useState } from 'react';
import { bossTransform } from '../game/bossTransform';
import { IconBolt, IconCrosshair, IconCrown, IconReload, IconShield } from './TacticalIcons';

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
    <div className="pointer-events-none absolute inset-x-0 bottom-14 z-20 flex items-end justify-between px-3 sm:px-6 pb-1">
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
          className={`w-24 h-24 rounded-full border border-white/15 bg-[#080c0a]/55 backdrop-blur-sm flex items-center justify-center transition-opacity shadow-lg ${
            leftStick.active ? 'opacity-15' : 'opacity-100'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-white/15 border border-emerald-400/60 shadow-inner" />
        </div>

        {leftStick.active && (
          <div
            className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border border-emerald-400/65 bg-[#080c0a]/65 backdrop-blur-sm flex items-center justify-center pointer-events-none"
            style={{ left: leftStick.originX, top: leftStick.originY }}
          >
            <div
              className="w-11 h-11 rounded-full bg-emerald-400/85 border border-emerald-100 shadow-lg"
              style={{ transform: `translate3d(${leftStick.knobX}px, ${leftStick.knobY}px, 0)` }}
            />
          </div>
        )}
      </div>

      {/* Right Tactical Action Cluster */}
      <div className="relative w-52 h-[176px] flex items-end justify-end">
        {/* Boss Special 3 */}
        {isBossActive && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBossSpecial3?.();
            }}
            className={`pointer-events-auto absolute bottom-[134px] right-0 z-20 overflow-hidden h-9 w-[96px] rounded-xl border px-2 text-[11px] font-bold shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
              s3Ready
                ? isZombieBoss
                  ? 'bg-fuchsia-500/90 border-fuchsia-200 text-slate-950'
                  : 'bg-amber-400/95 border-amber-100 text-slate-950'
                : 'bg-[#080c0a]/85 border-white/15 text-slate-300'
            }`}
          >
            {!s3Ready && (
              <div
                className="absolute inset-y-0 left-0 bg-white/15"
                style={{ width: `${s3Pct}%` }}
              />
            )}
            <IconBolt className="w-3.5 h-3.5 relative z-10 shrink-0" />
            <span className="relative z-10 font-mono-num">
              {s3Ready ? (isZombieBoss ? 'LANCE' : 'ORBIT') : `${boss.special3Cooldown.toFixed(1)}s`}
            </span>
          </button>
        )}

        {/* Boss Special 2 */}
        {isBossActive && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBossSpecial2?.();
            }}
            className={`pointer-events-auto absolute bottom-[112px] right-[104px] z-20 overflow-hidden h-9 w-[82px] rounded-xl border px-2 text-[11px] font-bold shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
              s2Ready
                ? isZombieBoss
                  ? 'bg-emerald-400/95 border-emerald-100 text-slate-950'
                  : 'bg-sky-400/95 border-sky-100 text-slate-950'
                : 'bg-[#080c0a]/85 border-white/15 text-slate-300'
            }`}
          >
            {!s2Ready && (
              <div
                className="absolute inset-y-0 left-0 bg-white/15"
                style={{ width: `${s2Pct}%` }}
              />
            )}
            <IconShield className="w-3.5 h-3.5 relative z-10 shrink-0" />
            <span className="relative z-10 font-mono-num">
              {s2Ready ? (isZombieBoss ? 'NOVA' : 'SHLD') : `${boss.special2Cooldown.toFixed(1)}s`}
            </span>
          </button>
        )}

        {/* Boss Ult / Charge Meter */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBossUlt?.();
          }}
          className={`pointer-events-auto absolute bottom-[92px] right-0 z-20 overflow-hidden h-9 w-[96px] rounded-xl border px-2 text-[11px] font-bold shadow-lg active:scale-95 transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
            isBossActive
              ? s1Ready
                ? isZombieBoss
                  ? 'bg-emerald-400 border-emerald-100 text-slate-950'
                  : 'bg-amber-400 border-amber-100 text-slate-950'
                : 'bg-[#080c0a]/85 border-emerald-400/40 text-emerald-200'
              : boss.ready
                ? 'bg-amber-400 border-amber-100 text-slate-950'
                : 'bg-[#080c0a]/82 backdrop-blur-sm border-white/15 text-slate-200'
          }`}
        >
          {!isBossActive && !boss.ready && (
            <div
              className="absolute inset-y-0 left-0 bg-purple-500/40"
              style={{ width: `${chargePct}%` }}
            />
          )}
          {isBossActive && !s1Ready && (
            <div
              className="absolute inset-y-0 left-0 bg-emerald-500/30"
              style={{ width: `${s1Pct}%` }}
            />
          )}
          <IconCrown className="w-3.5 h-3.5 relative z-10 shrink-0" />
          <span className="relative z-10 font-mono-num">
            {isBossActive
              ? s1Ready
                ? isZombieBoss
                  ? `SLAM ${boss.activeTimer}s`
                  : `MISS ${boss.activeTimer}s`
                : `${boss.specialCooldown.toFixed(1)}s`
              : boss.ready
                ? 'BOSS'
                : `${boss.killsCharge}/${boss.maxCharge}`}
          </span>
        </button>

        {/* Reload */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onReload();
          }}
          aria-label="Reload weapon"
          className="pointer-events-auto absolute bottom-[56px] right-[104px] z-20 w-12 h-12 rounded-full bg-[#080c0a]/85 backdrop-blur-sm border border-sky-400/50 text-sky-200 shadow-lg active:scale-90 transition-transform cursor-pointer flex flex-col items-center justify-center"
        >
          <IconReload className="w-4 h-4" />
          <span className="text-[9px] font-bold tracking-wider mt-0.5">RLD</span>
        </button>

        {/* Sprint / Dash */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDash();
          }}
          aria-label="Dash"
          className={`pointer-events-auto absolute bottom-0 right-[104px] z-20 overflow-hidden w-12 h-12 rounded-full border shadow-lg active:scale-90 transition-transform cursor-pointer flex flex-col items-center justify-center ${
            dashReady
              ? 'bg-emerald-500/90 border-emerald-200 text-[#04120b]'
              : 'bg-[#080c0a]/85 border-white/15 text-slate-400'
          }`}
        >
          {!dashReady && (
            <div
              className="absolute inset-x-0 bottom-0 bg-emerald-500/30"
              style={{ height: `${Math.round((1 - dashCooldownRatio) * 100)}%` }}
            />
          )}
          <IconBolt className="w-4 h-4 relative z-10" />
          <span className="text-[8px] font-extrabold tracking-wider relative z-10">DASH</span>
        </button>

        {/* Fire Trigger */}
        <div className="relative w-[84px] h-[84px] flex items-center justify-center">
          <button
            type="button"
            onPointerDown={handleShootDown}
            onPointerUp={handleShootUp}
            onPointerCancel={handleShootUp}
            style={{ touchAction: 'none' }}
            aria-label="Shoot Button"
            className={`pointer-events-auto w-[84px] h-[84px] rounded-full border-2 flex flex-col items-center justify-center font-bold tracking-wider text-[11px] shadow-2xl transition-transform cursor-pointer select-none ${
              isShooting
                ? 'scale-92 bg-rose-500 border-rose-100 text-white'
                : 'bg-rose-600/85 backdrop-blur-sm border-rose-300/75 text-rose-50'
            }`}
          >
            <IconCrosshair className="w-6 h-6 mb-0.5" />
            <span>FIRE</span>
          </button>
        </div>
      </div>
    </div>
  );
};
