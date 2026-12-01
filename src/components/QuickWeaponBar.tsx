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
  'crowbar',
  'spiked_bat',
  'fire_axe',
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

  // Remember last weapon used in each category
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
    // Fallback: cycle all unlocked weapons if only one category is unlocked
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
    ? 'bg-emerald-500/95 border-emerald-200 text-slate-950'
    : 'bg-rose-500/95 border-rose-200 text-white';

  const stop = (e: React.PointerEvent, fn: () => void) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div className="pointer-events-none fixed bottom-1.5 inset-x-0 z-30 flex justify-center px-2">
      <div
        className={`pointer-events-auto flex items-stretch overflow-hidden rounded-xl border-2 shadow-lg select-none ${accent}`}
      >
        {/* SWITCH: melee <-> gun */}
        <button
          type="button"
          onPointerDown={(e) => stop(e, switchMode)}
          aria-label="Switch melee or gun"
          className="flex items-center gap-1 px-2.5 py-1.5 bg-black/35 active:bg-black/55 cursor-pointer text-white"
        >
          <span className={`text-base ${isMelee ? '' : 'opacity-45'}`}>⚔️</span>
          <span className="text-[10px] opacity-70">⇄</span>
          <span className={`text-base ${isMelee ? 'opacity-45' : ''}`}>🔫</span>
        </button>

        {/* CURRENT WEAPON: tap to cycle */}
        <button
          type="button"
          onPointerDown={(e) => stop(e, cycleWeapon)}
          aria-label="Next weapon"
          className="flex flex-col items-start justify-center px-3 py-1 text-left leading-tight active:brightness-90 cursor-pointer"
        >
          <span className="text-[9px] font-black uppercase tracking-wider opacity-85">
            {isMelee ? 'MELEE' : 'GUN'} {list.length > 0 ? `${idx + 1}/${list.length}` : ''}
          </span>
          <span className="text-sm font-extrabold truncate max-w-[140px]">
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
