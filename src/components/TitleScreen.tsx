import React from 'react';
import { HUMAN_CLASSES, MAP_LIST } from '../game/data';
import { Faction, HumanClassId, MapId } from '../game/types';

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
            Pick your side and arena. Evolve as the infected apex with mutation trees or deploy as a human hunter squad—solo, online, or P2P without bots.
          </p>

          {/* Faction Side Selector */}
          <div className="grid grid-cols-2 gap-2.5 max-w-lg mb-3">
            <button
              type="button"
              onClick={() => onSelectFaction('zombie')}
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
              onClick={() => onSelectFaction('human')}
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
                  onClick={() => onSelectHumanClass(cls.id)}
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

          {/* Arena Map Picker */}
          <div className="max-w-lg mb-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
              Battlefield Map
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MAP_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMap(m.id)}
                  className={`min-h-[46px] px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    mapId === m.id
                      ? 'bg-amber-950/60 border-amber-400 text-amber-100'
                      : 'bg-[#0c120f]/85 border-slate-700/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{m.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {m.obstacles.length} Cover
                  </div>
                </button>
              ))}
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
            WASD / Left Stick Move · Mouse / Right Stick Attack · Shift Dash · 1–5 Weapons
          </p>
        </div>
      </div>
    </div>
  );
};
