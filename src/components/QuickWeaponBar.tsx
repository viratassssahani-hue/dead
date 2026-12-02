import React, { useEffect, useRef } from 'react';
import { WEAPONS } from '../game/data';
import { WeaponId } from '../game/types';
import { IconCrosshair, IconSwap, IconSword } from './TacticalIcons';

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

  const stop = (e: React.PointerEvent, fn: () => void) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div className="pointer-events-none fixed bottom-2 inset-x-0 z-30 flex justify-center px-2">
      <div
        className={`pointer-events-auto flex items-stretch h-10 overflow-hidden rounded-xl border bg-[#080c0a]/88 backdrop-blur-md shadow-xl select-none ${
          isMelee ? 'border-emerald-400/50' : 'border-rose-400/50'
        }`}
      >
        <button
          type="button"
          onPointerDown={(e) => stop(e, switchMode)}
          aria-label="Switch melee or gun"
          className={`flex items-center gap-1.5 px-3 border-r border-white/10 cursor-pointer transition-colors ${
            isMelee
              ? 'bg-emerald-500/15 text-emerald-300 active:bg-emerald-500/30'
              : 'bg-rose-500/15 text-rose-300 active:bg-rose-500/30'
          }`}
        >
          <IconSword className={`w-4 h-4 ${isMelee ? 'opacity-100' : 'opacity-35'}`} />
          <IconSwap className="w-3 h-3 text-slate-400" />
          <IconCrosshair className={`w-4 h-4 ${isMelee ? 'opacity-35' : 'opacity-100'}`} />
        </button>

        <button
          type="button"
          onPointerDown={(e) => stop(e, cycleWeapon)}
          aria-label="Next weapon"
          className="flex flex-col items-start justify-center px-3 py-0.5 text-left leading-tight active:bg-white/10 cursor-pointer min-w-[126px]"
        >
          <span
            className={`text-[10px] font-bold tracking-wider font-mono-num ${
              isMelee ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {isMelee ? 'Melee' : 'Firearm'} {list.length > 0 ? `${idx + 1}/${list.length}` : ''}
          </span>
          <span className="text-xs font-semibold text-slate-100 truncate max-w-[144px] font-mono-num">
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
