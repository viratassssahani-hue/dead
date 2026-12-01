import React, { useEffect, useState } from 'react';
import { WEAPONS } from '../game/data';
import { HUDStateSnapshot, WeaponId } from '../game/types';
import { voiceChat } from '../game/voiceChat';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  coins: number;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onPause: () => void;
  onOpenShop: () => void;
  onOpenMutationTree: () => void;
  onOpenAchievements: () => void;
  onQuickPing: (text?: string) => void;
  onSelectWeapon: (id: WeaponId) => void;
}

const QUICK_EMOTES = [
  'Swarm here!',
  'Need help!',
  'Push Boss!',
  'Nice shot!',
  'GG!',
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showTouchControls,
  coins,
  onToggleMute,
  onToggleTouchControls,
  onPause,
  onOpenShop,
  onOpenMutationTree,
  onOpenAchievements,
  onQuickPing,
  onSelectWeapon,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [voice, setVoice] = useState(() => voiceChat.getSnapshot());

  useEffect(() => voiceChat.subscribe(() => setVoice(voiceChat.getSnapshot())), []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const comboPct = Math.max(0, Math.min(100, (hud.comboTimer / 6.5) * 100));
  const unlockedBadges = hud.achievements.filter((a) => a.unlocked);
  const isZombie = hud.faction === 'zombie';

  const unlockedWeapons = hud.weapons.filter((w) => w.unlocked);
  const activeWs =
    hud.weapons.find((w) => w.id === hud.activeWeapon) ?? hud.weapons[0];
  const activeSpec = activeWs ? WEAPONS[activeWs.id] : undefined;

  const handleCycleWeapon = () => {
    if (unlockedWeapons.length <= 1) return;
    const idx = unlockedWeapons.findIndex((w) => w.id === hud.activeWeapon);
    const next = unlockedWeapons[(idx + 1) % unlockedWeapons.length];
    if (next) onSelectWeapon(next.id);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-between p-1.5 sm:p-2.5">
      {/* Top Perimeter */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Crisp Tactical Vitals + Mutation/Class */}
        <div className="flex flex-col gap-1 w-[148px] sm:w-[176px]">
          <div className="bg-[#090d0b]/90 border border-white/12 rounded-lg px-2.5 py-1.5 shadow-md">
            <div className="flex items-center justify-between text-[10px] leading-tight mb-1">
              <span
                className={`font-bold tracking-wider ${
                  isZombie ? 'text-emerald-400' : 'text-sky-400'
                }`}
              >
                HP
              </span>
              <span className="font-mono-num text-slate-100 font-bold">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-950 rounded-sm overflow-hidden border border-white/10">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isZombie
                    ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                    : 'bg-gradient-to-r from-sky-600 to-sky-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[9px] leading-tight mt-1.5 mb-0.5 text-slate-400">
              <span className="font-bold text-slate-200">LV.{hud.level}</span>
              <span className="font-mono-num">
                {hud.xp}/{hud.xpToNext}
              </span>
            </div>
            <div className="h-1 w-full bg-slate-950 rounded-sm overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {isZombie ? (
            <button
              type="button"
              onClick={onOpenMutationTree}
              className={`pointer-events-auto px-2.5 py-1 rounded-lg border text-left flex items-center justify-between gap-1 text-[10px] transition-colors cursor-pointer ${
                hud.mutationPoints > 0
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                  : 'bg-[#090d0b]/85 border-white/12 text-slate-300 hover:border-white/25'
              }`}
            >
              <span className="font-semibold truncate">Mutations</span>
              <span className="font-mono-num font-bold whitespace-nowrap">
                {hud.mutationPoints > 0 ? `+${hud.mutationPoints} PT` : 'Tree'}
              </span>
            </button>
          ) : (
            <div className="bg-[#090d0b]/85 border border-sky-500/35 rounded-lg px-2.5 py-1 flex items-center justify-between text-[10px] text-sky-200 font-mono-num">
              <span className="font-bold uppercase truncate">{hud.humanClass}</span>
              <span>+{Math.round((hud.level - 1) * 9)}%</span>
            </div>
          )}

          {hud.isMultiplayer && hud.killFeed.length > 0 && (
            <div className="bg-[#090d0b]/82 border border-white/10 rounded-lg px-2 py-1 space-y-0.5 text-[9px] text-slate-300">
              {hud.killFeed.slice(0, 3).map((item) => (
                <div key={item.id} className="truncate font-mono-num">
                  <span
                    className={
                      item.killerTeam === 'zombie'
                        ? 'text-emerald-300 font-semibold'
                        : 'text-sky-300 font-semibold'
                    }
                  >
                    {item.killerName}
                  </span>
                  <span className="text-slate-500"> · </span>
                  <span className="text-slate-200">{item.victimName}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Compact Single-Line Wave + Streak */}
        <div className="flex flex-col items-center gap-1">
          <div className="bg-[#090d0b]/90 border border-white/12 rounded-lg px-3 py-1 flex items-center gap-2 text-[10px] sm:text-xs whitespace-nowrap shadow-md">
            <span className="font-display font-bold tracking-wide text-slate-100">
              {hud.noBots ? 'PvP' : `W${hud.wave}`}
            </span>
            <span className="text-slate-600">·</span>
            {hud.isMultiplayer ? (
              <>
                <span className="font-mono-num text-emerald-300 font-semibold">
                  {hud.noBots ? `${hud.zombieTeamScore}/20Z` : `${hud.zombieTeamScore}Z`}
                </span>
                <span className="text-slate-500">v</span>
                <span className="font-mono-num text-sky-300 font-semibold">
                  {hud.noBots ? `${hud.humanTeamScore}/20H` : `${hud.humanTeamScore}H`}
                </span>
              </>
            ) : (
              <>
                <span
                  className={`font-mono-num font-semibold ${
                    isZombie ? 'text-emerald-300' : 'text-sky-300'
                  }`}
                >
                  {1 + hud.alliesCount}
                  {isZombie ? 'Z' : 'T'}
                </span>
                <span className="text-slate-500">/</span>
                <span className="font-mono-num text-rose-300 font-semibold">
                  {hud.enemiesRemaining}
                  {isZombie ? 'H' : 'U'}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-slate-200 font-semibold">{hud.kills}K</span>
              </>
            )}
          </div>

          {hud.comboCount >= 2 && (
            <div className="bg-[#090d0b]/92 border border-amber-400/55 rounded-lg px-2.5 py-0.5 min-w-[124px]">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                <span className="font-bold text-amber-300">{hud.comboCount}x</span>
                <span className="font-bold text-emerald-300">
                  {hud.comboMultiplier.toFixed(1)}x XP
                </span>
              </div>
              <div className="h-0.5 w-full bg-slate-900 rounded-sm overflow-hidden mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-300"
                  style={{ width: `${comboPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.waveEvent && (
            <div className="bg-[#090d0b]/92 border border-amber-400/50 rounded-lg px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 tracking-wide whitespace-nowrap shadow">
              {hud.waveEvent}
            </div>
          )}

          {hud.frenzyTimer > 0 && (
            <div className="text-[10px] font-semibold text-orange-300 bg-[#090d0b]/90 border border-orange-500/45 rounded px-2 py-0.5 font-mono-num">
              Feast {hud.frenzyTimer.toFixed(1)}s
            </div>
          )}
        </div>

        {/* Top-Right: Voice + Emotes + Shop + Merged Pause / Menu Controls */}
        <div className="relative flex flex-col items-end">
          <div className="flex items-center gap-1.5">
            {hud.isMultiplayer && (
              <button
                type="button"
                onClick={() => {
                  setEmoteOpen((v) => !v);
                  setMenuOpen(false);
                }}
                title="Squad Emote Ping"
                className={`pointer-events-auto h-9 px-2.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap shadow-md transition-colors ${
                  emoteOpen
                    ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                    : 'bg-[#090d0b]/90 border-white/15 text-slate-200 hover:border-amber-400/60'
                }`}
              >
                <span>💬</span>
                <span className="hidden sm:inline">Ping</span>
              </button>
            )}

            {hud.isMultiplayer && voice.supported && (
              <button
                type="button"
                onClick={() => {
                  if (!voice.active) {
                    void voiceChat.start();
                  } else {
                    voiceChat.toggleMute();
                  }
                }}
                title={
                  voice.active
                    ? voice.muted
                      ? 'Unmute Voice Chat'
                      : 'Mute Voice Chat'
                    : 'Join Free P2P Voice Chat'
                }
                className={`pointer-events-auto h-9 px-2.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap shadow-md font-mono-num transition-colors ${
                  voice.active
                    ? voice.muted
                      ? 'bg-rose-950/90 border-rose-500/60 text-rose-200'
                      : voice.localSpeaking
                        ? 'bg-emerald-900/95 border-emerald-300 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                        : 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                    : 'bg-[#090d0b]/90 border-white/15 text-slate-200 hover:border-emerald-400/60'
                }`}
              >
                <span>{voice.active && voice.muted ? '🔇' : '🎙️'}</span>
                <span className="hidden sm:inline">
                  {voice.connecting
                    ? '...'
                    : voice.active
                      ? voice.muted
                        ? 'Muted'
                        : voice.connectedPeers > 0
                          ? `Live (${voice.connectedPeers})`
                          : 'Live'
                      : 'Voice'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShop}
              className="pointer-events-auto h-9 px-2.5 rounded-lg border border-amber-400/55 bg-[#090d0b]/90 text-xs font-bold text-amber-300 hover:border-amber-300 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-md font-mono-num"
            >
              <span>🪙</span>
              <span>{coins}</span>
              <span className="hidden sm:inline text-amber-100/90">Shop</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setEmoteOpen(false);
              }}
              aria-label="Menu"
              className="pointer-events-auto h-9 w-9 rounded-lg bg-[#090d0b]/90 border border-white/15 text-base flex items-center justify-center text-slate-100 hover:border-white/35 cursor-pointer shadow-md"
            >
              ⏸
            </button>
          </div>

          {emoteOpen && hud.isMultiplayer && (
            <div className="pointer-events-auto mt-1.5 flex flex-col gap-1 bg-[#090d0b]/95 border border-amber-400/40 rounded-lg p-1.5 min-w-[144px] shadow-2xl">
              {QUICK_EMOTES.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => {
                    onQuickPing(text);
                    setEmoteOpen(false);
                  }}
                  className="px-2.5 py-2 rounded bg-slate-900/90 hover:bg-amber-950/80 text-left text-xs font-semibold text-amber-100 cursor-pointer"
                >
                  {text}
                </button>
              ))}
            </div>
          )}

          {menuOpen && (
            <div className="pointer-events-auto mt-1.5 flex flex-col gap-1 bg-[#090d0b]/95 border border-white/15 rounded-lg p-1.5 min-w-[140px] shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onPause();
                }}
                className="px-2.5 py-1.5 rounded bg-slate-800/90 text-left text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                Pause Game
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="px-2.5 py-1.5 rounded bg-slate-900/80 text-left text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {muted ? 'Sound: Off' : 'Sound: On'}
              </button>
              <button
                type="button"
                onClick={onToggleTouchControls}
                className="px-2.5 py-1.5 rounded bg-slate-900/80 text-left text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {showTouchControls ? 'Sticks: On' : 'Sticks: Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAchievements();
                }}
                className="px-2.5 py-1.5 rounded bg-slate-900/80 text-left text-xs text-amber-200 hover:bg-slate-800 cursor-pointer font-mono-num"
              >
                Badges {unlockedBadges.length}/{hud.achievements.length}
              </button>
              {hud.isMultiplayer && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onQuickPing();
                    }}
                    className="px-2.5 py-1.5 rounded bg-amber-950/90 text-left text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    Quick Ping
                  </button>
                  {voice.active && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        voiceChat.stop();
                      }}
                      className="px-2.5 py-1.5 rounded bg-rose-950/90 text-left text-xs font-semibold text-rose-200 cursor-pointer"
                    >
                      Leave Voice Chat
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Transient Top-Center Banners (anchored top-16 so they never block QuickWeaponBar) */}
      <div className="fixed top-16 inset-x-0 z-30 flex flex-col items-center gap-1 pointer-events-none px-2">
        {hud.isMultiplayer && voice.error && (
          <div className="bg-rose-950/90 border border-rose-500/60 rounded-lg px-3 py-0.5 text-[11px] font-semibold text-rose-200">
            {voice.error}
          </div>
        )}
        {hud.respawnTimer > 0 && (
          <div className="bg-[#160b0d]/95 border border-rose-500/70 rounded-xl px-4 py-1.5 text-center shadow-2xl">
            <div className="font-display text-lg font-bold text-rose-300">
              Respawning in {hud.respawnTimer.toFixed(1)}s
            </div>
          </div>
        )}
        {hud.waveBanner && (
          <div className="bg-[#0b100d]/90 border border-rose-500/40 rounded-lg px-4 py-1 text-center">
            <div className="font-display text-base sm:text-lg font-bold text-slate-100">
              {hud.waveBanner}
            </div>
          </div>
        )}
        {hud.lastUnlockBanner && (
          <div className="bg-[#0b100d]/90 border border-amber-400/50 rounded-lg px-3 py-0.5 text-xs font-semibold text-amber-300">
            {hud.lastUnlockBanner}
          </div>
        )}
        {hud.achievementToast && (
          <div className="bg-[#0b1510]/95 border border-emerald-400 rounded-lg px-3 py-1 flex items-center gap-2 shadow-lg">
            <span
              className="px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold border"
              style={{
                backgroundColor: `${hud.achievementToast.color}22`,
                borderColor: hud.achievementToast.color,
                color: hud.achievementToast.color,
              }}
            >
              {hud.achievementToast.badgeCode}
            </span>
            <div className="text-xs font-bold text-white">
              {hud.achievementToast.title} (+{hud.achievementToast.rewardXp} XP)
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center: Single Merged Weapon Box (Tap to Switch, ▲ for List) */}
      <div className={`flex flex-col items-center gap-1 pb-0.5 ${showTouchControls ? 'hidden' : ''}`}>
        {weaponPickerOpen && (
          <div className="pointer-events-auto flex flex-wrap justify-center max-w-md items-center gap-1 bg-[#090d0b]/95 border border-white/15 rounded-lg p-1.5 shadow-2xl">
            {hud.weapons.map((ws) => {
              const spec = WEAPONS[ws.id];
              if (!spec || !ws.unlocked) return null;
              const active = hud.activeWeapon === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    onSelectWeapon(ws.id);
                    setWeaponPickerOpen(false);
                  }}
                  className={`px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                    active
                      ? isZombie
                        ? 'bg-slate-800 border-emerald-400 text-white'
                        : 'bg-slate-800 border-sky-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  {spec.shortName}
                </button>
              );
            })}
          </div>
        )}

        {activeWs && activeSpec && (
          <div className="pointer-events-auto flex items-center bg-[#0b100d]/90 border border-slate-700/80 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={handleCycleWeapon}
              className={`px-3 py-1.5 flex items-center gap-2.5 text-left cursor-pointer border-r border-slate-700/70 ${
                isZombie ? 'active:bg-emerald-950/60' : 'active:bg-sky-950/60'
              }`}
            >
              <span className="text-xs font-bold text-white whitespace-nowrap">
                {activeSpec.shortName}
              </span>
              <span
                className={`text-[11px] font-mono-num font-bold ${
                  activeWs.reloading
                    ? 'text-amber-300'
                    : activeSpec.ammoMax === 0
                      ? 'text-emerald-300'
                      : 'text-slate-300'
                }`}
              >
                {activeSpec.ammoMax === 0
                  ? 'INF'
                  : activeWs.reloading
                    ? 'RLD'
                    : `${activeWs.ammo}/${activeSpec.ammoMax}`}
              </span>
              <span className="text-[10px] text-slate-400">↻</span>
            </button>
            <button
              type="button"
              onClick={() => setWeaponPickerOpen((v) => !v)}
              aria-label="Choose weapon"
              className="px-2 py-1.5 text-[10px] text-slate-300 hover:text-white cursor-pointer"
            >
              {weaponPickerOpen ? '▼' : '▲'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
