import React, { useEffect, useState } from 'react';
import { soundEngine } from '../game/audio';
import { CHAR_SKINS, shopStore, WEAPON_SKINS } from '../game/shop';

interface ShopModalProps {
  onClose: () => void;
}

const getRarity = (price: number) => {
  if (price === 0) return { label: 'STARTER', cls: 'text-slate-400 border-slate-700 bg-slate-900' };
  if (price <= 220) return { label: 'RARE', cls: 'text-sky-300 border-sky-500/40 bg-sky-950/60' };
  if (price <= 450) return { label: 'EPIC', cls: 'text-purple-300 border-purple-500/40 bg-purple-950/60' };
  return { label: 'LEGENDARY', cls: 'text-amber-300 border-amber-500/50 bg-amber-950/60' };
};

export const ShopModal: React.FC<ShopModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'char' | 'weapon'>('char');
  const [state, setState] = useState(shopStore.getState());

  useEffect(() => shopStore.subscribe(() => setState(shopStore.getState())), []);

  const items = tab === 'char' ? CHAR_SKINS : WEAPON_SKINS;
  const owned = tab === 'char' ? state.ownedCharSkins : state.ownedWeaponSkins;
  const equipped = tab === 'char' ? state.equippedCharSkin : state.equippedWeaponSkin;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-gradient-to-b from-[#101814] to-[#080c0a] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-black tracking-wide text-white">ARMORY &amp; MODEL SKINS</h2>
            <div className="mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/50 px-2.5 py-0.5 text-xs font-bold text-amber-300">
              <span>🪙</span>
              <span>{state.coins} Coins</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            ✕ Close
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              setTab('char');
            }}
            className={`rounded-xl py-2 text-xs font-extrabold tracking-wide transition cursor-pointer ${
              tab === 'char'
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'bg-slate-900/90 text-slate-400 border border-slate-800'
            }`}
          >
            🧟 ZOMBIE &amp; HUMAN SKINS
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              setTab('weapon');
            }}
            className={`rounded-xl py-2 text-xs font-extrabold tracking-wide transition cursor-pointer ${
              tab === 'weapon'
                ? 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20'
                : 'bg-slate-900/90 text-slate-400 border border-slate-800'
            }`}
          >
            🔫 WEAPON SKINS
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
          {items.map((item) => {
            const isOwned = owned.includes(item.id);
            const isEquipped = equipped === item.id;
            const canAfford = state.coins >= item.price;
            const rarity = getRarity(item.price);

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                  isEquipped
                    ? 'border-emerald-400/70 bg-emerald-950/25'
                    : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${rarity.cls}`}>
                    {rarity.label}
                  </span>
                  <span className="text-[11px] font-bold text-amber-300">
                    {isOwned ? 'OWNED' : `🪙 ${item.price}`}
                  </span>
                </div>

                {/* Live Visual Preview */}
                <div className="my-3 flex flex-col items-center justify-center gap-1.5">
                  {tab === 'char' ? (
                    <div
                      className="relative flex h-12 w-12 items-center justify-center rounded-full border-2"
                      style={{
                        backgroundColor: item.color,
                        borderColor: item.glow,
                        boxShadow: `0 0 18px ${item.glow}88`,
                      }}
                    >
                      <div className="flex gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-white shadow" />
                        <span className="h-2 w-2 rounded-full bg-white shadow" />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center">
                      <div
                        className="h-3.5 w-12 rounded-sm border"
                        style={{
                          backgroundColor: item.color,
                          borderColor: item.glow,
                          boxShadow: `0 0 12px ${item.glow}88`,
                        }}
                      />
                      <div className="h-2 w-3 rounded-r-sm bg-slate-300" />
                    </div>
                  )}
                  {item.aura && item.id !== 'default' && (
                    <span className="text-[9px] uppercase tracking-wider font-mono-num text-slate-400">
                      {item.aura} FX
                    </span>
                  )}
                </div>

                <div className="text-center text-xs font-extrabold text-white mb-2">{item.name}</div>

                <button
                  type="button"
                  disabled={!isOwned && !canAfford}
                  onClick={() => {
                    soundEngine.playUiSelect();
                    if (tab === 'char') {
                      shopStore.selectCharSkin(item.id);
                    } else {
                      shopStore.selectWeaponSkin(item.id);
                    }
                  }}
                  className={`w-full rounded-lg py-1.5 text-xs font-extrabold cursor-pointer ${
                    isEquipped
                      ? 'bg-emerald-950 border border-emerald-400 text-emerald-300'
                      : isOwned
                        ? 'bg-slate-800 text-white hover:bg-slate-700'
                        : canAfford
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {isEquipped ? '✓ Equipped' : isOwned ? 'Equip' : 'Unlock'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
