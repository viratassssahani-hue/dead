import React from 'react';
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
  const meleeList = unlocked.filter((w) => MELEE_IDS.has(w.id) || WEAPONS[w.id]?.kind === 'melee');
  const gunList = unlocked.filter((w) => !MELEE_IDS.has(w.id) && WEAPONS[w.id]?.kind !== 'melee');

  const isMeleeActive = meleeList.some((w) => w.id === activeWeapon);
  const isGunActive = gunList.some((w) => w.id === activeWeapon);

  const currentMelee = meleeList.find((w) => w.id === activeWeapon) || meleeList[0];
  const currentGun = gunList.find((w) => w.id === activeWeapon) || gunList[0];

  const cycleCategory = (list: WeaponSlotInfo[], isActive: boolean) => {
    if (list.length === 0) return;
    if (!isActive) {
      onSelectWeapon(list[0].id);
      return;
    }
    const idx = list.findIndex((w) => w.id === activeWeapon);
    const next = list[(idx + 1) % list.length];
    onSelectWeapon(next.id);
  };

  return (
    <div className="pointer-events-none fixed bottom-1 inset-x-0 z-30 flex items-center justify-center gap-1.5 px-2">
      {/* MELEE SLOT */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          cycleCategory(meleeList, isMeleeActive);
        }}
        className={`pointer-events-auto flex items-center gap-1 rounded-md border px-1.5 py-0.5 shadow-md active:scale-95 transition cursor-pointer select-none ${
          isMeleeActive
            ? 'bg-emerald-500/95 border-emerald-200 text-slate-950'
            : 'bg-slate-900/90 border-slate-600 text-slate-200'
        }`}
      >
        <span className="text-[11px]">⚔️</span>
        <div className="text-left leading-tight">
          <div className="text-[7px] font-black uppercase tracking-wide opacity-80">
            MELEE {meleeList.length}
          </div>
          <div className="text-[9px] font-extrabold truncate max-w-[72px]">
            {currentMelee ? WEAPONS[currentMelee.id]?.shortName || currentMelee.id : 'None'}
          </div>
        </div>
      </button>

      {/* GUN / SHOOTING SLOT */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          cycleCategory(gunList, isGunActive);
        }}
        className={`pointer-events-auto flex items-center gap-1 rounded-md border px-1.5 py-0.5 shadow-md active:scale-95 transition cursor-pointer select-none ${
          isGunActive
            ? 'bg-rose-500/95 border-rose-200 text-white'
            : 'bg-slate-900/90 border-slate-600 text-slate-200'
        }`}
      >
        <span className="text-[11px]">🔫</span>
        <div className="text-left leading-tight">
          <div className="text-[7px] font-black uppercase tracking-wide opacity-80">
            GUN {gunList.length}
          </div>
          <div className="text-[9px] font-extrabold truncate max-w-[72px]">
            {currentGun
              ? `${WEAPONS[currentGun.id]?.shortName || currentGun.id} · ${currentGun.reloading ? 'RLD' : currentGun.ammo}`
              : 'Locked'}
          </div>
        </div>
      </button>
    </div>
  );
};
