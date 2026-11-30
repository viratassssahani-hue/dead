import React, { useEffect, useState } from 'react';
import { CHAR_SKINS, shopStore, WEAPON_SKINS } from '../game/shop';

interface ShopModalProps {
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'char' | 'weapon'>('char');
  const [state, setState] = useState(shopStore.getState());

  useEffect(() => shopStore.subscribe(() => setState(shopStore.getState())), []);

  const items = tab === 'char' ? CHAR_SKINS : WEAPON_SKINS;
  const owned = tab === 'char' ? state.ownedCharSkins : state.ownedWeaponSkins;
  const equipped = tab === 'char' ? state.equippedCharSkin : state.equippedWeaponSkin;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0b100d] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h2 className="text-base font-bold text-white">Armory &amp; Skins Shop</h2>
            <p className="text-xs font-mono-num text-amber-300 font-bold">
              🪙 {state.coins} Coins
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('char')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'char'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            Character Skins
          </button>
          <button
            type="button"
            onClick={() => setTab('weapon')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'weapon'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            Weapon Skins
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
          {items.map((item) => {
            const isOwned = owned.includes(item.id);
            const isEquipped = equipped === item.id;
            const canAfford = state.coins >= item.price;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-6 w-6 rounded-full border-2"
                    style={{
                      backgroundColor: item.color,
                      borderColor: item.glow,
                      boxShadow: `0 0 10px ${item.glow}`,
                    }}
                  />
                  <div>
                    <div className="text-xs font-bold text-white">{item.name}</div>
                    <div className="text-[10px] font-mono-num text-slate-400">
                      {isOwned ? 'Unlocked' : `🪙 ${item.price}`}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!isOwned && !canAfford}
                  onClick={() =>
                    tab === 'char'
                      ? shopStore.selectCharSkin(item.id)
                      : shopStore.selectWeaponSkin(item.id)
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    isEquipped
                      ? 'bg-emerald-950 border border-emerald-400 text-emerald-300'
                      : isOwned
                        ? 'bg-slate-800 text-white hover:bg-slate-700'
                        : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {isEquipped ? 'Equipped' : isOwned ? 'Equip' : 'Buy'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
