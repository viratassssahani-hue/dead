import React, { useRef, useState } from 'react';

interface MobileControlsProps {
  dashCooldownRatio: number;
  onMoveVector: (x: number, y: number) => void;
  onAimStick: (x: number, y: number, active: boolean) => void;
  onDash: () => void;
  onReload: () => void;
  onCombo: () => void;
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
}) => {
  const leftZoneRef = useRef<HTMLDivElement>(null);
  const rightZoneRef = useRef<HTMLDivElement>(null);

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
    return {
      nx: kx / STICK_MAX_RADIUS,
      ny: ky / STICK_MAX_RADIUS,
      kx,
      ky,
    };
  };

  // Left floating movement pad
  const handleLeftPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = leftZoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 70;
    const oy = rect ? e.clientY - rect.top : 70;
    setLeftStick({
      active: true,
      pointerId: e.pointerId,
      originX: ox,
      originY: oy,
      knobX: 0,
      knobY: 0,
    });
    onMoveVector(0, 0);
  };

  const handleLeftPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!leftStick.active || leftStick.pointerId !== e.pointerId) return;
    const rect = leftZoneRef.current?.getBoundingClientRect();
    const curX = rect ? e.clientX - rect.left : 0;
    const curY = rect ? e.clientY - rect.top : 0;
    const res = computeDelta(leftStick.originX, leftStick.originY, curX, curY);
    setLeftStick((prev) => ({ ...prev, knobX: res.kx, knobY: res.ky }));
    onMoveVector(res.nx, res.ny);
  };

  const handleLeftPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftStick.pointerId !== e.pointerId) return;
    setLeftStick({
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
    });
    onMoveVector(0, 0);
  };

  // Right floating aim & fire pad
  const handleRightPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = rightZoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 70;
    const oy = rect ? e.clientY - rect.top : 70;
    setRightStick({
      active: true,
      pointerId: e.pointerId,
      originX: ox,
      originY: oy,
      knobX: 0,
      knobY: 0,
    });
    onAimStick(0, 0, true);
  };

  const handleRightPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rightStick.active || rightStick.pointerId !== e.pointerId) return;
    const rect = rightZoneRef.current?.getBoundingClientRect();
    const curX = rect ? e.clientX - rect.left : 0;
    const curY = rect ? e.clientY - rect.top : 0;
    const res = computeDelta(rightStick.originX, rightStick.originY, curX, curY);
    setRightStick((prev) => ({ ...prev, knobX: res.kx, knobY: res.ky }));
    onAimStick(res.nx, res.ny, true);
  };

  const handleRightPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightStick.pointerId !== e.pointerId) return;
    setRightStick({
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
    });
    onAimStick(0, 0, false);
  };

  const dashReady = dashCooldownRatio <= 0.01;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-16 sm:bottom-14 z-20 flex items-end justify-between px-3 sm:px-6 pb-2">
      {/* Generous Left Floating Movement Touch Zone */}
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
        {/* Resting guide ring */}
        <div
          className={`w-24 h-24 rounded-full border-2 border-slate-500/40 bg-slate-950/35 flex items-center justify-center transition-opacity ${
            leftStick.active ? 'opacity-20' : 'opacity-100'
          }`}
        >
          <div className="w-11 h-11 rounded-full bg-emerald-400/75 border-2 border-emerald-200 shadow-md" />
        </div>

        {/* Floating active stick at exact touch origin */}
        {leftStick.active && (
          <div
            className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-emerald-400/70 bg-slate-950/50 flex items-center justify-center pointer-events-none"
            style={{ left: leftStick.originX, top: leftStick.originY }}
          >
            <div
              className="w-12 h-12 rounded-full bg-emerald-400/90 border-2 border-emerald-100 shadow-lg"
              style={{
                transform: `translate3d(${leftStick.knobX}px, ${leftStick.knobY}px, 0)`,
              }}
            />
          </div>
        )}
        <span className="absolute bottom-1 text-[10px] font-semibold text-slate-400 tracking-wide pointer-events-none">
          MOVE
        </span>
      </div>

      {/* Right Thumb Cluster: Dash + Reload + Floating Aim/Fire Zone */}
      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-2 pb-4">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onReload();
            }}
            className="pointer-events-auto min-w-[48px] min-h-[48px] px-3 rounded-full bg-amber-500/90 border-2 border-amber-200 text-[10px] font-extrabold text-slate-950 shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            RLD
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDash();
            }}
            className={`pointer-events-auto relative overflow-hidden min-w-[56px] min-h-[56px] rounded-full border-2 text-xs font-bold active:scale-95 transition-transform cursor-pointer ${
              dashReady
                ? 'bg-emerald-500/90 border-emerald-200 text-[#04120b]'
                : 'bg-slate-900/85 border-slate-600 text-slate-400'
            }`}
          >
            {!dashReady && (
              <div
                className="absolute inset-x-0 bottom-0 bg-emerald-500/25"
                style={{ height: `${Math.round((1 - dashCooldownRatio) * 100)}%` }}
              />
            )}
            <span className="relative z-10">DASH</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onCombo();
            }}
            className="pointer-events-auto min-w-[52px] min-h-[52px] rounded-full bg-amber-500/90 border-2 border-amber-200 text-[10px] font-extrabold text-slate-950 shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            COMBO
          </button>
        </div>

        <div
          ref={rightZoneRef}
          onPointerDown={handleRightPointerDown}
          onPointerMove={handleRightPointerMove}
          onPointerUp={handleRightPointerUp}
          onPointerCancel={handleRightPointerUp}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center"
          aria-label="Aim and Fire Joystick"
        >
          <div
            className={`w-24 h-24 rounded-full border-2 border-rose-400/45 bg-slate-950/35 flex items-center justify-center transition-opacity ${
              rightStick.active ? 'opacity-20' : 'opacity-100'
            }`}
          >
            <div className="w-11 h-11 rounded-full bg-rose-500/80 border-2 border-rose-200 shadow-md" />
          </div>

          {rightStick.active && (
            <div
              className="absolute w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-rose-400/80 bg-slate-950/50 flex items-center justify-center pointer-events-none"
              style={{ left: rightStick.originX, top: rightStick.originY }}
            >
              <div
                className="w-12 h-12 rounded-full bg-rose-500/90 border-2 border-rose-100 shadow-lg"
                style={{
                  transform: `translate3d(${rightStick.knobX}px, ${rightStick.knobY}px, 0)`,
                }}
              />
            </div>
          )}
          <span className="absolute bottom-1 text-[10px] font-semibold text-rose-300 tracking-wide pointer-events-none">
            AIM &amp; FIRE
          </span>
        </div>
      </div>
    </div>
  );
};
