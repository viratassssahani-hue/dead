import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import { HUMAN_CLASSES, MAP_LIST, MAPS } from '../game/data';
import { Faction, HumanClassId, MapId } from '../game/types';
import { MiniMapPreview } from './MiniMapPreview';
import { IconCoin, IconGlobe, IconTrophy, IconUsers, IconVolume, IconVolumeOff } from './TacticalIcons';

interface TitleScreenProps {
  faction: Faction;
  humanClass: HumanClassId;
  mapId: MapId;
  coins: number;
  accountName: string;
  friendCode: string;
  onSelectFaction: (faction: Faction) => void;
  onSelectHumanClass: (humanClass: HumanClassId) => void;
  onSelectMap: (mapId: MapId) => void;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenSocial: () => void;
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
  accountName,
  friendCode,
  onSelectFaction,
  onSelectHumanClass,
  onSelectMap,
  onStartSolo,
  onOpenMultiplayer,
  onOpenSocial,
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
          className="w-full h-full object-cover object-center animate-backdrop-pan opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060908] via-[#060908]/88 to-[#060908]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060908] via-transparent to-[#060908]/70" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-8 lg:px-14 h-14 border-b border-white/8 bg-[#070a09]/55 backdrop-blur-md">
        <span className="font-display text-lg font-bold tracking-[0.14em] text-slate-100 uppercase whitespace-nowrap shrink-0">
          Dead Reign
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenShop}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#101714]/90 border border-amber-400/40 text-xs font-semibold text-amber-200 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 font-mono-num"
          >
            <IconCoin className="w-3.5 h-3.5 text-amber-300" />
            <span>{coins.toLocaleString()}</span>
            <span className="text-slate-300 font-sans">Armory</span>
          </button>

          <button
            type="button"
            onClick={onOpenAchievements}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#101714]/90 border border-white/12 text-xs font-medium text-slate-200 hover:border-white/30 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 font-mono-num"
          >
            <IconTrophy className="w-3.5 h-3.5 text-slate-300" />
            <span>
              {unlockedBadges}/{totalBadges}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#101714]/90 border border-white/12 text-xs font-medium text-slate-200 hover:border-white/30 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
          >
            {muted ? <IconVolumeOff className="w-3.5 h-3.5 text-rose-300" /> : <IconVolume className="w-3.5 h-3.5 text-emerald-300" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>
        </div>
      </header>

      {/* Main Command Stage */}
      <main className="relative z-10 h-[calc(100%-56px)] overflow-y-auto px-4 sm:px-8 lg:px-14 py-4 sm:py-8 flex items-start md:items-center">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left Column: Identity, Side, Class & Launch */}
          <div className="md:col-span-7 flex flex-col">
            <div className="mb-3">
              <div className="flex items-center gap-3 mb-1.5">
                <svg
                  viewBox="0 0 42 42"
                  className="w-9 h-9 sm:w-10 sm:h-10 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    d="M7 8 L17 34 M18 6 L28 33 M29 10 L37 32"
                    stroke="#ef4444"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                </svg>
                <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-[0.06em] text-white leading-none">
                  DEAD REIGN
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 tracking-wide max-w-xl">
                Reverse Zombie Survival · Command the infected swarm or lead tactical human squads across 6 arenas.
              </p>
            </div>

            {/* Clean Unboxed Stats Line */}
            <div className="text-xs text-slate-400 font-mono-num mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="text-sky-300 font-semibold">
                {accountName} · {friendCode}
              </span>
              <span className="text-slate-600">·</span>
              <span>{MAP_LIST.length} Arenas</span>
              <span className="text-slate-600">·</span>
              <span>14 Weapons</span>
              <span className="text-slate-600">·</span>
              <span>Wave 10 Bosses</span>
              {lifetimeKills > 0 && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-300 font-semibold">
                    {lifetimeKills.toLocaleString()} Eliminations
                  </span>
                </>
              )}
            </div>

            {/* Side Selector */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiSelect();
                  onSelectFaction('zombie');
                }}
                className={`min-h-[62px] px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                  faction === 'zombie'
                    ? 'bg-emerald-950/75 border-emerald-400/80 text-white'
                    : 'bg-[#0e1411]/85 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-xl sm:text-2xl font-bold tracking-wide text-emerald-300 leading-none mb-1">
                  Team Zombie
                </div>
                <div className="text-xs text-slate-300 truncate">
                  Mutations, Cleaver &amp; Heavy Arms
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiSelect();
                  onSelectFaction('human');
                }}
                className={`min-h-[62px] px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                  faction === 'human'
                    ? 'bg-sky-950/75 border-sky-400/80 text-white'
                    : 'bg-[#0e1411]/85 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-xl sm:text-2xl font-bold tracking-wide text-sky-300 leading-none mb-1">
                  Team Human
                </div>
                <div className="text-xs text-slate-300 truncate">
                  6 Classes &amp; Precision Firearms
                </div>
              </button>
            </div>

            {/* 6 Human Combat Classes */}
            {faction === 'human' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
                {HUMAN_CLASS_LIST.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiSelect();
                      onSelectHumanClass(cls.id);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      humanClass === cls.id
                        ? 'bg-sky-900/60 border-sky-400 text-white'
                        : 'bg-[#0d1310]/85 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{cls.name}</div>
                    <div className="text-[11px] text-slate-400 truncate font-mono-num">
                      {cls.maxHp} HP · {cls.speed} SPD
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Primary CTA + Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 mt-1 mb-4">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  onStartSolo();
                }}
                className={`min-h-[48px] px-8 py-2.5 rounded-lg font-display font-bold text-2xl tracking-wide transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  faction === 'zombie'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#04130c]'
                    : 'bg-sky-400 hover:bg-sky-300 text-[#041019]'
                }`}
              >
                Play Solo
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  onOpenMultiplayer();
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-lg bg-[#101714]/95 hover:bg-[#17221d] border border-white/18 text-slate-100 font-display font-bold text-2xl tracking-wide transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <IconUsers className="w-5 h-5 text-amber-300" />
                <span>Multiplayer Arena</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  onOpenSocial();
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-lg bg-[#101714]/95 hover:bg-[#17221d] border border-sky-400/30 text-sky-100 font-display font-bold text-xl tracking-wide transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <IconGlobe className="w-5 h-5 text-sky-300" />
                <span>World Chat &amp; Friends</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 font-mono-num">
              WASD Move · Mouse Shoot · Shift Dash · G/H/J Boss Skills · 1–9 &amp; Q Switch
            </p>
          </div>

          {/* Right Column: Clean Battlefield Arena Preview */}
          <div className="md:col-span-5 rounded-2xl border border-white/12 bg-[#0a0f0d]/90 backdrop-blur-md p-4">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/8">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-amber-300">Selected Arena</div>
                <div className="text-base font-bold text-white truncate">{currentMap.name}</div>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:border-white/30 cursor-pointer whitespace-nowrap"
              >
                All {MAP_LIST.length} Maps
              </button>
            </div>

            <div className="mb-3">
              <MiniMapPreview
                map={currentMap}
                featured={true}
                selected={true}
                onSelect={() => setMapModalOpen(true)}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {MAP_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handlePickMap(m.id)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    mapId === m.id
                      ? 'bg-amber-500/15 border-amber-400/75 text-amber-100'
                      : 'bg-[#101714] border-white/8 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-[11px] font-semibold truncate">{m.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Full Tactical Map Selector Modal */}
      {mapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6">
          <div className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-white/12 bg-[#0a0f0d] p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5 mb-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
                  Select Battlefield Arena
                </h2>
                <p className="text-xs text-slate-400">
                  Green marks Zombie spawn · Blue marks Human spawn · Blocks show tactical cover
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04130c] font-semibold text-xs cursor-pointer whitespace-nowrap"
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
