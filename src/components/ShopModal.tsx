import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { drawPlayerSkinModelAccents } from '../game/bossTransform';
import {
  ARMORY_UPGRADES,
  CHAR_SKINS,
  FIELD_DROPS,
  FieldDropId,
  shopStore,
  SkinItem,
  WEAPON_SKINS,
} from '../game/shop';
import { drawSkinAura } from '../game/skinFx';
import { Faction } from '../game/types';

interface ShopModalProps {
  inMatch?: boolean;
  faction?: Faction;
  onTriggerFieldDrop?: (dropId: FieldDropId) => boolean;
  onClose: () => void;
}

const getRarityLabel = (price: number) => {
  if (price === 0) return { label: 'Starter', color: 'text-slate-400' };
  if (price <= 220) return { label: 'Rare', color: 'text-sky-300' };
  if (price <= 450) return { label: 'Epic', color: 'text-purple-300' };
  return { label: 'Legendary', color: 'text-amber-300' };
};

interface ArmoryPreviewCanvasProps {
  charSkin: SkinItem;
  weaponSkin: SkinItem;
  faction: Faction;
}

const ArmoryPreviewCanvas: React.FC<ArmoryPreviewCanvasProps> = ({
  charSkin,
  weaponSkin,
  faction,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const t = performance.now() * 0.002;
      ctx.clearRect(0, 0, w, h);

      // Subtle arena radial floor
      const bg = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w * 0.56);
      bg.addColorStop(0, '#14201a');
      bg.addColorStop(1, '#070b09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Tactical grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 20; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const cx = w / 2;
      const cy = h / 2;
      const radius = 28;
      const angle = Math.sin(t * 0.65) * 0.35 - 0.15;

      // Ground aura FX from real skinFx renderer
      drawSkinAura(ctx, cx, cy, radius, charSkin);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const skinActive = charSkin.id !== 'default';
      const bodyColor = skinActive
        ? charSkin.color
        : faction === 'zombie'
          ? '#10b981'
          : '#0284c7';
      const glowColor = skinActive
        ? charSkin.glow
        : faction === 'zombie'
          ? '#6ee7b7'
          : '#bae6fd';

      // Model accessories (horns, ice spikes, cyber ribbons, etc.)
      drawPlayerSkinModelAccents(ctx, charSkin.id, radius, faction === 'zombie');

      // Shoulders / torso
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-radius * 0.52, -radius * 0.86, radius * 1.05, radius * 1.72, 10);
      ctx.fill();
      ctx.stroke();

      // Arms + weapon silhouette
      ctx.fillStyle = faction === 'zombie' ? '#6ee7b7' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(6, -radius * 0.62, 18, 7, 3);
      ctx.roundRect(8, radius * 0.34, 18, 7, 3);
      ctx.fill();

      const wCol = weaponSkin.id !== 'default' ? weaponSkin.color : '#cbd5e1';
      const wGlow = weaponSkin.id !== 'default' ? weaponSkin.glow : '#94a3b8';

      ctx.save();
      ctx.shadowColor = wGlow;
      ctx.shadowBlur = weaponSkin.id !== 'default' ? 12 : 3;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = wCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(14, 1, 36, 9, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = wCol;
      ctx.fillRect(20, 3.5, 22, 4);
      ctx.fillStyle = wGlow;
      ctx.fillRect(46, 3, 7, 5);
      ctx.restore();

      // Head & glowing eyes / visor
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (faction === 'zombie') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(7, -5, 3.2, 0, Math.PI * 2);
        ctx.arc(7, 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(8, -5, 1.4, 0, Math.PI * 2);
        ctx.arc(8, 5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.roundRect(5, -8, 6, 16, 3);
        ctx.fill();
      }

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [charSkin, weaponSkin, faction]);

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={180}
      className="w-full h-[150px] sm:h-[180px] rounded-xl border border-white/10 bg-[#070b09]"
    />
  );
};

export const ShopModal: React.FC<ShopModalProps> = ({
  inMatch = false,
  faction = 'zombie',
  onTriggerFieldDrop,
  onClose,
}) => {
  const [tab, setTab] = useState<'char' | 'weapon' | 'upgrades' | 'drops'>('char');
  const [previewFaction, setPreviewFaction] = useState<Faction>(faction);
  const [state, setState] = useState(() => shopStore.getState());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => shopStore.subscribe(() => setState(shopStore.getState())), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeCharSkin = shopStore.getActiveCharSkin();
  const activeWeaponSkin = shopStore.getActiveWeaponSkin();
  const bonuses = shopStore.getCombinedBonuses();

  const activeStatChips: string[] = [];
  if (bonuses.hpBonus > 0) activeStatChips.push(`+${bonuses.hpBonus} HP`);
  if (bonuses.damageMult > 0) activeStatChips.push(`+${Math.round(bonuses.damageMult * 100)}% DMG`);
  if (bonuses.speedMult > 0) activeStatChips.push(`+${Math.round(bonuses.speedMult * 100)}% SPD`);
  if (bonuses.fireRateMult > 0) activeStatChips.push(`+${Math.round(bonuses.fireRateMult * 100)}% Fire`);
  if (bonuses.reloadMult > 0) activeStatChips.push(`+${Math.round(bonuses.reloadMult * 100)}% Reload`);
  if (bonuses.coinMult > 0) activeStatChips.push(`+${Math.round(bonuses.coinMult * 100)}% Coins`);
  if (bonuses.critChance > 0) activeStatChips.push(`${Math.round(bonuses.critChance * 100)}% Crit`);
  if (bonuses.extraAllies > 0) activeStatChips.push(`+${bonuses.extraAllies} Max Ally`);

  const handleFieldDrop = (dropId: FieldDropId, price: number, name: string) => {
    if (!inMatch || !onTriggerFieldDrop) return;
    if (state.coins < price) return;
    const applied = onTriggerFieldDrop(dropId);
    if (!applied) {
      setToast('Cannot deploy right now (all weapons unlocked or boss active).');
      return;
    }
    shopStore.spendCoins(price);
    soundEngine.playLevelUp();
    setToast(`Deployed: ${name}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2.5 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl border border-white/15 bg-[#090e0b] text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white truncate">
              Armory &amp; Tactical Loadout
            </h2>
            <div className="text-xs text-slate-400 font-mono-num flex items-center gap-2">
              <span className="text-amber-300 font-bold">🪙 {state.coins.toLocaleString()} Coins</span>
              <span>·</span>
              <span>Skins grant real combat perks &amp; permanent upgrades</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-white/5 flex flex-wrap gap-1.5">
          {[
            { id: 'char' as const, label: 'Character Skins' },
            { id: 'weapon' as const, label: 'Weapon Skins' },
            { id: 'upgrades' as const, label: 'Permanent Upgrades' },
            { id: 'drops' as const, label: inMatch ? 'Field Drops (Live)' : 'Field Drops' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playUiSelect();
                setTab(item.id);
              }}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-emerald-500 text-[#04130c]'
                  : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:border-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Main Body: Live Loadout Preview + Catalog */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left Column: Live Loadout Preview & Active Perks */}
          <div className="md:col-span-4 flex flex-col gap-3">
            <div className="rounded-xl border border-white/10 bg-[#0d1410] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">Live Loadout Preview</span>
                <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewFaction('zombie')}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                      previewFaction === 'zombie'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Zombie
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFaction('human')}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                      previewFaction === 'human'
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Human
                  </button>
                </div>
              </div>

              <ArmoryPreviewCanvas
                charSkin={activeCharSkin}
                weaponSkin={activeWeaponSkin}
                faction={previewFaction}
              />

              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Model</span>
                  <span className="font-bold text-slate-100 truncate">{activeCharSkin.name}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Weapon</span>
                  <span className="font-bold text-slate-100 truncate">{activeWeaponSkin.name}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0d1410] p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-emerald-300">Active Combat Bonuses</div>
              {activeStatChips.length === 0 ? (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Equip skins or buy Armory upgrades to boost HP, damage, fire rate, speed, and coin drops.
                </p>
              ) : (
                <div className="text-[11px] font-mono-num text-slate-200 leading-relaxed">
                  {activeStatChips.join(' · ')}
                </div>
              )}
            </div>

            {toast && (
              <div className="rounded-lg border border-emerald-400/50 bg-emerald-950/70 px-3 py-2 text-xs font-semibold text-emerald-200">
                {toast}
              </div>
            )}
          </div>

          {/* Right Column: Interactive Catalog */}
          <div className="md:col-span-8">
            {tab === 'char' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHAR_SKINS.map((item) => {
                  const isOwned = state.ownedCharSkins.includes(item.id);
                  const isEquipped = state.equippedCharSkin === item.id;
                  const canAfford = state.coins >= item.price;
                  const rarity = getRarityLabel(item.price);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                        isEquipped
                          ? 'border-emerald-400 bg-emerald-950/25'
                          : 'border-white/10 bg-[#0d1410] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-full shrink-0 border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: item.color,
                            borderColor: item.glow,
                            boxShadow: `0 0 14px ${item.glow}66`,
                          }}
                        >
                          <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-white truncate">{item.name}</div>
                          <div className="text-[11px] font-mono-num flex items-center gap-1.5">
                            <span className={rarity.color}>{rarity.label}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-amber-300 font-semibold">
                              {isOwned ? 'Owned' : `🪙 ${item.price}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-xs font-medium text-emerald-300/95 font-mono-num">
                        {item.perkLabel}
                      </div>

                      <button
                        type="button"
                        disabled={!isOwned && !canAfford}
                        onClick={() => {
                          soundEngine.playUiSelect();
                          const ok = shopStore.selectCharSkin(item.id);
                          if (ok && !isOwned) setToast(`Unlocked & Equipped: ${item.name}`);
                        }}
                        className={`min-h-[42px] w-full rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-emerald-950 border border-emerald-400 text-emerald-200'
                            : isOwned
                              ? 'bg-slate-800 hover:bg-slate-700 text-white'
                              : canAfford
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {isEquipped
                          ? 'Equipped'
                          : isOwned
                            ? 'Equip Skin'
                            : `Unlock · 🪙 ${item.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'weapon' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WEAPON_SKINS.map((item) => {
                  const isOwned = state.ownedWeaponSkins.includes(item.id);
                  const isEquipped = state.equippedWeaponSkin === item.id;
                  const canAfford = state.coins >= item.price;
                  const rarity = getRarityLabel(item.price);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                        isEquipped
                          ? 'border-sky-400 bg-sky-950/25'
                          : 'border-white/10 bg-[#0d1410] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{item.name}</div>
                          <div className="text-[11px] font-mono-num flex items-center gap-1.5">
                            <span className={rarity.color}>{rarity.label}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-amber-300 font-semibold">
                              {isOwned ? 'Owned' : `🪙 ${item.price}`}
                            </span>
                          </div>
                        </div>
                        <svg viewBox="0 0 72 24" className="w-16 h-6 shrink-0">
                          <rect
                            x="6"
                            y="7"
                            width="44"
                            height="8"
                            rx="2"
                            fill="#0f172a"
                            stroke={item.color}
                            strokeWidth="2"
                          />
                          <rect x="16" y="14" width="8" height="8" rx="1.5" fill={item.color} />
                          <rect x="49" y="8" width="16" height="5" rx="1" fill={item.glow} />
                        </svg>
                      </div>

                      <div className="text-xs font-medium text-sky-300/95 font-mono-num">
                        {item.perkLabel}
                      </div>

                      <button
                        type="button"
                        disabled={!isOwned && !canAfford}
                        onClick={() => {
                          soundEngine.playUiSelect();
                          const ok = shopStore.selectWeaponSkin(item.id);
                          if (ok && !isOwned) setToast(`Unlocked & Equipped: ${item.name}`);
                        }}
                        className={`min-h-[42px] w-full rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-sky-950 border border-sky-400 text-sky-200'
                            : isOwned
                              ? 'bg-slate-800 hover:bg-slate-700 text-white'
                              : canAfford
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {isEquipped
                          ? 'Equipped'
                          : isOwned
                            ? 'Equip Finish'
                            : `Unlock · 🪙 ${item.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'upgrades' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ARMORY_UPGRADES.map((spec) => {
                  const rank = state.upgrades[spec.id] ?? 0;
                  const maxed = rank >= spec.maxRank;
                  const cost = shopStore.getUpgradeCost(spec);
                  const canAfford = !maxed && state.coins >= cost;

                  return (
                    <div
                      key={spec.id}
                      className="rounded-xl border border-white/10 bg-[#0d1410] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{spec.name}</span>
                          <span className="font-mono-num text-xs font-bold text-emerald-300">
                            Rank {rank}/{spec.maxRank}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {spec.description}
                        </p>
                      </div>

                      <div className="flex gap-1">
                        {Array.from({ length: spec.maxRank }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 flex-1 rounded-sm ${
                              idx < rank ? 'bg-emerald-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-[11px] font-mono-num text-amber-200">
                        {spec.perRankLabel}
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.playUiSelect();
                          if (shopStore.buyUpgrade(spec.id)) {
                            soundEngine.playLevelUp();
                            setToast(`Upgraded ${spec.name} to Rank ${rank + 1}`);
                          }
                        }}
                        className={`min-h-[42px] w-full rounded-lg text-xs font-bold transition-colors cursor-pointer font-mono-num ${
                          maxed
                            ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-300'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? 'Maxed Out' : `Upgrade · 🪙 ${cost}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'drops' && (
              <div className="space-y-3">
                {!inMatch && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-200">
                    Field Drops can be called anytime during a live Solo or Multiplayer match by opening the Shop mid-fight.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FIELD_DROPS.map((drop) => {
                    const canBuy = inMatch && state.coins >= drop.price;
                    return (
                      <div
                        key={drop.id}
                        className="rounded-xl border border-white/10 bg-[#0d1410] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-sm font-bold"
                              style={{ color: drop.accent }}
                            >
                              {drop.name}
                            </span>
                            <span className="font-mono-num text-xs font-bold text-amber-300">
                              🪙 {drop.price}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            {drop.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => handleFieldDrop(drop.id, drop.price, drop.name)}
                          className={`min-h-[42px] w-full rounded-lg text-xs font-bold transition-colors cursor-pointer font-mono-num ${
                            canBuy
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-[#04130c]'
                              : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {!inMatch
                            ? 'Available In Match'
                            : state.coins >= drop.price
                              ? `Deploy Drop · 🪙 ${drop.price}`
                              : `Need ${drop.price} Coins`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
