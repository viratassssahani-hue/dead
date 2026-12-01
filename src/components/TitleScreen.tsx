import React, { useState } from 'react';
import { HUMAN_CLASSES, MAP_LIST, MAPS } from '../game/data';
import { soundEngine } from '../game/audio';
import { Faction, HumanClassId, MapId } from '../game/types';
import { MiniMapPreview } from './MiniMapPreview';

interface TitleScreenProps {
  faction: Faction;
  humanClass: HumanClassId;
  mapId: MapId;
  onSelectFaction: (faction: Faction) => void;
  onSelectHumanClass: (humanClass: HumanClassId) => void;
  onSelectMap: (mapId: MapId) => void;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenAchievements: () => void;
  unlockedBadges: number;
  totalBadges: number;
  lifetimeKills: number;
  muted: boolean;
  onToggleMute: () => void;
}

const HUMAN_CLASS_LIST = Object.values(HUMAN_CLASSES);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  faction,
  humanClass,
  mapId,
  onSelectFaction,
  onSelectHumanClass,
  onSelectMap,
  onStartSolo,
  onOpenMultiplayer,
  onOpenAchievements,
  unlockedBadges,
  totalBadges,
  lifetimeKills,
  muted,
  onToggleMute,
}) => {
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const currentMap = MAPS[mapId] ?? MAP_LIST[0];

  const handlePickMap = (id: MapId) => {
    soundEngine.unlock();
    soundEngine.playUiSelect();
    onSelectMap(id);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090d0b] text-slate-100">
      {/* Atmospheric Key Art Backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src="/src/assets/images/dead_reign_backdrop_1796045657212.jpg"
          alt="Quarantined night city street under sweeping helicopter searchlights"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center animate-backdrop-pan opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070b09] via-[#070b09]/85 to-[#070b09]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b09]/95 via-transparent to-[#070b09]/55" />
      </div>

      {/* Top-right Controls */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenAchievements}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#111815]/90 border border-amber-400/35 text-xs font-semibold text-amber-200 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap font-mono-num"
        >
          Badges {unlockedBadges}/{totalBadges}
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#111815]/90 border border-emerald-500/25 text-xs font-medium text-slate-200 hover:border-emerald-400/50 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {muted ? 'Audio: Muted' : 'Audio: On'}
        </button>
      </div>

      {/* Scroll-safe Content Area */}
      <div className="relative z-10 h-full overflow-y-auto flex items-center">
        <div className="w-full max-w-2xl px-5 sm:px-12 lg:px-16 py-16 sm:py-10">
          {/* Bespoke Inline SVG Title Lockup */}
          <div className="mb-3">
            <svg
              viewBox="0 0 460 116"
              className="w-full max-w-[360px] h-auto drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
              role="img"
              aria-label="Dead Reign"
            >
              <defs>
                <linearGradient id="deadReignGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="65%" stopColor="#bbf7d0" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              <path
                d="M14 22 L38 96 M30 16 L54 92 M46 24 L68 90"
                stroke="#ef4444"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.88"
              />
              <text
                x="82"
                y="70"
                fill="url(#deadReignGrad)"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontSize="74"
                letterSpacing="4"
              >
                DEAD REIGN
              </text>
              <text
                x="84"
                y="102"
                fill="#94a3b8"
                fontFamily="'Plus Jakarta Sans', sans-serif"
                fontWeight="600"
                fontSize="14"
                letterSpacing="4.5"
              >
                ZOMBIES VS HUMANS SURVIVAL
              </text>
            </svg>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg mb-4">
            Pick your side and arena. Bosses descend every 10th round—fill your rage meter to transform into an apex boss with special moves.
          </p>

          {/* Faction Side Selector */}
          <div className="grid grid-cols-2 gap-2.5 max-w-lg mb-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                onSelectFaction('zombie');
              }}
              className={`min-h-[58px] p-3 rounded-xl border text-left transition-all cursor-pointer ${
                faction === 'zombie'
                  ? 'bg-emerald-950/85 border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                  : 'bg-[#0d1411]/85 border-slate-700/70 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="font-display text-xl font-bold tracking-wide text-emerald-300">
                Team Zombie
              </div>
              <div className="text-[11px] text-slate-300 leading-tight">
                Claws, Guns &amp; 3 Mutation Trees
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                onSelectFaction('human');
              }}
              className={`min-h-[58px] p-3 rounded-xl border text-left transition-all cursor-pointer ${
                faction === 'human'
                  ? 'bg-sky-950/85 border-sky-400 text-white shadow-[0_0_20px_rgba(56,189,248,0.2)]'
                  : 'bg-[#0d1411]/85 border-slate-700/70 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="font-display text-xl font-bold tracking-wide text-sky-300">
                Team Human
              </div>
              <div className="text-[11px] text-slate-300 leading-tight">
                4 Combat Classes &amp; Squad Support
              </div>
            </button>
          </div>

          {/* Human Class Picker */}
          {faction === 'human' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-lg mb-3">
              {HUMAN_CLASS_LIST.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiSelect();
                    onSelectHumanClass(cls.id);
                  }}
                  className={`min-h-[48px] px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    humanClass === cls.id
                      ? 'bg-sky-900/60 border-sky-400 text-white'
                      : 'bg-[#0c120f]/85 border-slate-700/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{cls.name}</div>
                  <div className="text-[10px] text-slate-400 truncate font-mono-num">
                    {cls.maxHp} HP · {cls.speed} SPD
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Complete Tactical Arena Map Selector */}
          <div className="max-w-lg mb-4 rounded-xl border border-slate-700/75 bg-[#0b110e]/90 p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                  Battlefield Map ({MAP_LIST.length} Arenas)
                </div>
                <div className="text-[11px] text-slate-400 truncate">{currentMap.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-amber-400/50 bg-amber-950/50 text-xs font-bold text-amber-200 hover:bg-amber-900/60 cursor-pointer whitespace-nowrap"
              >
                All Maps ({MAP_LIST.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-1">
                <MiniMapPreview
                  map={currentMap}
                  selected={true}
                  onSelect={() => setMapModalOpen(true)}
                />
              </div>
              <div className="sm:col-span-2 grid grid-cols-2 gap-1.5 max-h-[124px] overflow-y-auto pr-0.5">
                {MAP_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handlePickMap(m.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      mapId === m.id
                        ? 'bg-amber-950/70 border-amber-400 text-amber-100'
                        : 'bg-[#0e1511] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{m.name}</div>
                    <div className="text-[9px] text-slate-400 truncate font-mono-num">
                      {m.obstacles.length} Cover · {m.barrelCount} Barrels
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <button
              type="button"
              onClick={onStartSolo}
              className={`min-h-[48px] px-7 py-3 rounded-lg font-display font-bold text-2xl tracking-wide transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                faction === 'zombie'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-[#05140d] shadow-[0_0_24px_rgba(16,185,129,0.35)]'
                  : 'bg-sky-400 hover:bg-sky-300 text-[#041019] shadow-[0_0_24px_rgba(56,189,248,0.35)]'
              }`}
            >
              Play Solo
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="min-h-[48px] px-6 py-3 rounded-lg bg-[#111915]/95 hover:bg-slate-800 border border-amber-400/50 text-amber-200 font-display font-bold text-2xl tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              P2P / Multiplayer
            </button>
          </div>

          <p className="text-xs text-slate-400 tracking-wide font-medium font-mono-num">
            {lifetimeKills > 0 ? `${lifetimeKills.toLocaleString()} Lifetime Kills · ` : ''}
            WASD Move · Mouse Attack · Shift Dash · G / H Boss Specials · 1–5 Weapons
          </p>
        </div>
      </div>

      {/* Full Tactical Map Selector Modal */}
      {mapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6">
          <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-2xl border border-slate-700/80 bg-[#0b110e] p-4 sm:p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
                  SELECT BATTLEFIELD ARENA
                </h2>
                <p className="text-xs text-slate-400">
                  Green = Zombie Spawn · Blue = Human Spawn · Blocks = Tactical Cover
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Confirm Map
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pr-1">
              {MAP_LIST.map((m) => (
                <MiniMapPreview
                  key={m.id}
                  map={m}
                  featured={true}
                  selected={mapId === m.id}
                  onSelect={() => {
                    handlePickMap(m.id);
                    setMapModalOpen(false);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
