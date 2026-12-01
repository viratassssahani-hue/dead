import React, { useEffect, useRef } from 'react';
import { WEAPONS } from '../game/data';
import { WeaponId } from '../game/types';

interface WeaponSlotInfo {
  id: WeaponId;
  unlocked: boolean;
  ammo: number;
  reloading: boolean;
}

interface QuickWeaponBarProps {
  activeWeapon: WeaponId;
  weapons: WeaponSlotInfo[];
  onSelectWeapon: (id: WeaponId) => void;
}

const MELEE_IDS = new Set<string>([
  'bone_cleaver',
  'chainsaw',
  'stun_baton',
]);

export const QuickWeaponBar: React.FC<QuickWeaponBarProps> = ({
  activeWeapon,
  weapons,
  onSelectWeapon,
}) => {
  const unlocked = weapons.filter((w) => w.unlocked);
  const isMeleeId = (w: WeaponSlotInfo) =>
    MELEE_IDS.has(w.id) || WEAPONS[w.id]?.kind === 'melee';
  const meleeList = unlocked.filter(isMeleeId);
  const gunList = unlocked.filter((w) => !isMeleeId(w));

  const isMelee = meleeList.some((w) => w.id === activeWeapon);
  const mode: 'melee' | 'gun' = isMelee ? 'melee' : 'gun';
  const list = isMelee ? meleeList : gunList;
  const current = list.find((w) => w.id === activeWeapon) || unlocked[0];
  const idx = Math.max(0, list.findIndex((w) => w.id === current?.id));

  const lastRef = useRef<{ melee?: WeaponId; gun?: WeaponId }>({});
  useEffect(() => {
    lastRef.current[mode] = activeWeapon;
  }, [activeWeapon, mode]);

  const switchMode = () => {
    const target = isMelee ? gunList : meleeList;
    if (target.length > 0) {
      const last = lastRef.current[isMelee ? 'gun' : 'melee'];
      const pick = target.find((w) => w.id === last) || target[0];
      onSelectWeapon(pick.id);
      return;
    }
    if (unlocked.length > 1) {
      const curIdx = unlocked.findIndex((w) => w.id === activeWeapon);
      onSelectWeapon(unlocked[(curIdx + 1) % unlocked.length].id);
    }
  };

  const cycleWeapon = () => {
    if (list.length > 1) {
      onSelectWeapon(list[(idx + 1) % list.length].id);
      return;
    }
    if (unlocked.length > 1) {
      const curIdx = unlocked.findIndex((w) => w.id === activeWeapon);
      onSelectWeapon(unlocked[(curIdx + 1) % unlocked.length].id);
    }
  };

  const accent = isMelee
    ? 'border-emerald-400/75 shadow-emerald-950/50'
    : 'border-rose-400/75 shadow-rose-950/50';

  const stop = (e: React.PointerEvent, fn: () => void) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div className="pointer-events-none fixed bottom-1.5 inset-x-0 z-30 flex justify-center px-2">
      <div
        className={`pointer-events-auto flex items-stretch h-10 overflow-hidden rounded-xl border bg-[#090d0b]/92 shadow-xl select-none ${accent}`}
      >
        <button
          type="button"
          onPointerDown={(e) => stop(e, switchMode)}
          aria-label="Switch melee or gun"
          className={`flex items-center gap-1 px-2.5 border-r border-white/10 cursor-pointer transition-colors ${
            isMelee
              ? 'bg-emerald-500/20 text-emerald-200 active:bg-emerald-500/35'
              : 'bg-rose-500/20 text-rose-200 active:bg-rose-500/35'
          }`}
        >
          <span className={`text-sm ${isMelee ? 'opacity-100' : 'opacity-40'}`}>⚔️</span>
          <span className="text-[9px] text-slate-400">⇄</span>
          <span className={`text-sm ${isMelee ? 'opacity-40' : 'opacity-100'}`}>🔫</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => stop(e, cycleWeapon)}
          aria-label="Next weapon"
          className="flex flex-col items-start justify-center px-3 py-0.5 text-left leading-tight active:bg-white/10 cursor-pointer min-w-[116px]"
        >
          <span
            className={`text-[9px] font-black uppercase tracking-wider font-mono-num ${
              isMelee ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {isMelee ? 'MELEE' : 'GUN'} {list.length > 0 ? `${idx + 1}/${list.length}` : ''} ↻
          </span>
          <span className="text-xs font-extrabold text-slate-100 truncate max-w-[135px] font-mono-num">
            {current
              ? `${WEAPONS[current.id]?.shortName || current.id}${
                  isMelee ? '' : ` · ${current.reloading ? 'RLD' : current.ammo}`
                }`
              : 'None'}
          </span>
        </button>
      </div>
    </div>
  );
};
