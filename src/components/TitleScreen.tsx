import React, { useState } from 'react';
import { HUMAN_CLASSES, MAP_LIST, MAPS } from '../game/data';
import { soundEngine } from '../game/audio';
import { Faction, HumanClassId, MapId } from '../game/types';
import { MiniMapPreview } from './MiniMapPreview';

interface TitleScreenProps {
  faction: Faction;
  humanClass: HumanClassId;
  mapId: MapId;
  coins: number;
  onSelectFaction: (faction: Faction) => void;
  onSelectHumanClass: (humanClass: HumanClassId) => void;
  onSelectMap: (mapId: MapId) => void;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenAchievements: () => void;
  onOpenShop: () => void;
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
  coins,
  onSelectFaction,
  onSelectHumanClass,
  onSelectMap,
  onStartSolo,
  onOpenMultiplayer,
  onOpenAchievements,
  onOpenShop,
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
    <div className="relative w-full h-full overflow-hidden bg-[#070a09] text-slate-100">
      {/* Full-bleed Atmospheric Key Art */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src="/src/assets/images/dead_reign_backdrop_1796045657212.jpg"
          alt="Quarantined night city street under sweeping helicopter searchlights"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center animate-backdrop-pan opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060908] via-[#060908]/85 to-[#060908]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060908] via-transparent to-[#060908]/65" />
      </div>

      {/* Top Utility Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 sm:px-8 pt-3 sm:pt-4">
        <div className="flex items-center gap-2 text-[11px] font-mono-num uppercase tracking-widest text-emerald-300/90">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span>Dead Reign · Tactical Outbreak</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenShop}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0d1411]/90 border border-amber-400/50 text-xs font-bold text-amber-300 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap font-mono-num"
          >
            🪙 {coins} Shop
          </button>
          <button
            type="button"
            onClick={onOpenAchievements}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0d1411]/90 border border-white/15 text-xs font-semibold text-slate-200 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap font-mono-num"
          >
            Badges {unlockedBadges}/{totalBadges}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0d1411]/90 border border-white/15 text-xs font-medium text-slate-200 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap"
          >
            {muted ? 'Audio: Off' : 'Audio: On'}
          </button>
        </div>
      </header>

      {/* Main Responsive Two-Column Tactical Command Stage */}
      <div className="relative z-10 h-[calc(100%-54px)] overflow-y-auto px-4 sm:px-8 lg:px-14 py-3 sm:py-6 flex items-start md:items-center">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-8 items-center">
          {/* Left Column: Brand, Faction, Classes & Primary Launch */}
          <div className="md:col-span-7 flex flex-col">
            <div className="mb-2">
              <svg
                viewBox="0 0 480 112"
                className="w-full max-w-[340px] sm:max-w-[390px] h-auto drop-shadow-[0_8px_24px_rgba(0,0,0,0.9)]"
                role="img"
                aria-label="Dead Reign"
              >
                <defs>
                  <linearGradient id="deadReignGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f8fafc" />
                    <stop offset="62%" stopColor="#bbf7d0" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 20 L36 92 M28 14 L52 88 M44 22 L66 86"
                  stroke="#ef4444"
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <text
                  x="80"
                  y="68"
                  fill="url(#deadReignGrad)"
                  fontFamily="'Barlow Condensed', sans-serif"
                  fontWeight="800"
                  fontSize="74"
                  letterSpacing="4"
                >
                  DEAD REIGN
                </text>
                <text
                  x="82"
                  y="98"
                  fill="#94a3b8"
                  fontFamily="'Plus Jakarta Sans', sans-serif"
                  fontWeight="600"
                  fontSize="13.5"
                  letterSpacing="4.5"
                >
                  REVERSE ZOMBIE SURVIVAL
                </text>
              </svg>
            </div>

            {/* Unboxed Metadata Line */}
            <div className="text-xs sm:text-[13px] text-slate-300 font-mono-num mb-3 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{MAP_LIST.length} Arenas</span>
              <span className="text-slate-600">·</span>
              <span>14 Weapons</span>
              <span className="text-slate-600">·</span>
              <span>Bosses Every Wave 10</span>
              {lifetimeKills > 0 && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-300 font-bold">
                    {lifetimeKills.toLocaleString()} Kills
                  </span>
                </>
              )}
            </div>

            {/* Faction Selector */}
            <div className="grid grid-cols-2 gap-2.5 mb-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiSelect();
                  onSelectFaction('zombie');
                }}
                className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  faction === 'zombie'
                    ? 'bg-emerald-950/90 border-emerald-400 text-white shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                    : 'bg-[#0c120f]/85 border-white/12 text-slate-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl sm:text-2xl font-bold tracking-wide text-emerald-300">
                    Team Zombie
                  </span>
                  {faction === 'zombie' && (
                    <span className="text-[10px] font-mono-num uppercase text-emerald-300 font-bold">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 leading-tight">
                  Cleaver, Rocket, Minigun &amp; 3 Mutation Trees
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiSelect();
                  onSelectFaction('human');
                }}
                className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  faction === 'human'
                    ? 'bg-sky-950/90 border-sky-400 text-white shadow-[0_0_24px_rgba(56,189,248,0.22)]'
                    : 'bg-[#0c120f]/85 border-white/12 text-slate-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl sm:text-2xl font-bold tracking-wide text-sky-300">
                    Team Human
                  </span>
                  {faction === 'human' && (
                    <span className="text-[10px] font-mono-num uppercase text-sky-300 font-bold">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 leading-tight">
                  6 Combat Classes &amp; Heavy Squad Support
                </div>
              </button>
            </div>

            {/* 6 Human Combat Classes */}
            {faction === 'human' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-3">
                {HUMAN_CLASS_LIST.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiSelect();
                      onSelectHumanClass(cls.id);
                    }}
                    className={`min-h-[46px] px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      humanClass === cls.id
                        ? 'bg-sky-900/70 border-sky-400 text-white'
                        : 'bg-[#0b100e]/85 border-white/10 text-slate-300 hover:border-white/25'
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

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 mt-1 mb-2.5">
              <button
                type="button"
                onClick={onStartSolo}
                className={`min-h-[48px] px-7 py-2.5 rounded-lg font-display font-bold text-2xl tracking-wide transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  faction === 'zombie'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#04130c] shadow-[0_0_26px_rgba(16,185,129,0.4)]'
                    : 'bg-sky-400 hover:bg-sky-300 text-[#041019] shadow-[0_0_26px_rgba(56,189,248,0.4)]'
                }`}
              >
                Play Solo
              </button>

              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="min-h-[48px] px-5 py-2.5 rounded-lg bg-[#0d1411]/95 hover:bg-slate-800 border border-amber-400/55 text-amber-200 font-display font-bold text-2xl tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                Multiplayer / P2P
              </button>
            </div>

            <p className="text-[11px] text-slate-400 tracking-wide font-mono-num">
              WASD Move · Mouse Shoot · Shift Dash · G/H/J Boss Skills · 1–9 &amp; Q Weapons
            </p>
          </div>

          {/* Right Column: Tactical Battlefield Selector */}
          <div className="md:col-span-5 rounded-xl border border-white/12 bg-[#090d0b]/88 p-3.5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300 font-bold">
                  Battlefield Arena
                </div>
                <div className="text-sm font-bold text-slate-100 truncate">
                  {currentMap.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-amber-400/50 bg-amber-950/50 text-[11px] font-bold text-amber-200 hover:bg-amber-900/60 cursor-pointer whitespace-nowrap"
              >
                All {MAP_LIST.length} Maps
              </button>
            </div>

            <div className="mb-2.5">
              <MiniMapPreview
                map={currentMap}
                featured={true}
                selected={true}
                onSelect={() => setMapModalOpen(true)}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 max-h-[144px] overflow-y-auto pr-0.5">
              {MAP_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handlePickMap(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    mapId === m.id
                      ? 'bg-amber-950/75 border-amber-400 text-amber-100'
                      : 'bg-[#0e1411] border-white/10 text-slate-300 hover:border-white/25'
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
      </div>

      {/* Full Tactical Map Selector Modal */}
      {mapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6">
          <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-2xl border border-white/15 bg-[#090d0b] p-4 sm:p-5 shadow-2xl">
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
