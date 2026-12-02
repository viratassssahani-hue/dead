import React, { useEffect, useState } from 'react';
import {
  MULTIPLAYER_SOUNDBOARD_CLIPS,
  type MultiplayerSfxId,
  soundEngine,
} from '../game/audio';
import { WEAPONS } from '../game/data';
import { HUDStateSnapshot, WeaponId } from '../game/types';
import { voiceChat } from '../game/voiceChat';
import {
  IconChat,
  IconCoin,
  IconMic,
  IconMicOff,
  IconPause,
  IconSwap,
  IconVolume,
} from './TacticalIcons';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  coins: number;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onPause: () => void;
  onOpenShop: () => void;
  onOpenSocial: () => void;
  onOpenMutationTree: () => void;
  onOpenAchievements: () => void;
  onQuickPing: (text?: string) => void;
  onPlayMultiplayerSfx: (sfxId: MultiplayerSfxId) => void;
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
  onOpenSocial,
  onOpenMutationTree,
  onOpenAchievements,
  onQuickPing,
  onPlayMultiplayerSfx,
  onSelectWeapon,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [customChatText, setCustomChatText] = useState('');
  const [sfxCooldown, setSfxCooldown] = useState<MultiplayerSfxId | null>(null);
  const [musicMuted, setMusicMuted] = useState(() => soundEngine.isMusicMuted());
  const [musicVolume, setMusicVolume] = useState(() => soundEngine.getMusicVolume());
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
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-between p-2 sm:p-3">
      {/* Top Perimeter */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Unified Vitals + Class/Mutation Strip + Multiplayer Kill Feed */}
        <div className="flex flex-col gap-1.5 w-[164px] sm:w-[196px]">
          <div className="bg-[#080c0a]/82 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden shadow-lg">
            <div className="px-2.5 pt-2 pb-1.5">
              <div className="flex items-center justify-between text-[11px] leading-none mb-1.5">
                <span
                  className={`font-bold tracking-wider ${
                    isZombie ? 'text-emerald-400' : 'text-sky-400'
                  }`}
                >
                  HP
                </span>
                <span className="font-mono-num text-slate-100 font-semibold">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="h-2 w-full bg-black/60 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    isZombie ? 'bg-emerald-400' : 'bg-sky-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] leading-none mt-2 mb-1 text-slate-400 font-mono-num">
                <span className="font-semibold text-slate-200">Lv {hud.level}</span>
                <span>
                  {hud.xp}/{hud.xpToNext} XP
                </span>
              </div>
              <div className="h-1 w-full bg-black/60 rounded-sm overflow-hidden">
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
                className={`pointer-events-auto w-full px-2.5 py-1.5 border-t border-white/10 text-left flex items-center justify-between gap-1 text-[11px] transition-colors cursor-pointer ${
                  hud.mutationPoints > 0
                    ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <span className="font-semibold truncate">Mutations</span>
                <span className="font-mono-num font-bold whitespace-nowrap">
                  {hud.mutationPoints > 0 ? `+${hud.mutationPoints} PT` : 'Open'}
                </span>
              </button>
            ) : (
              <div className="px-2.5 py-1.5 border-t border-white/10 bg-white/[0.03] flex items-center justify-between text-[11px] text-sky-200 font-mono-num">
                <span className="font-semibold capitalize truncate">{hud.humanClass}</span>
                <span>+{Math.round((hud.level - 1) * 9)}%</span>
              </div>
            )}
          </div>

          {hud.isMultiplayer && hud.killFeed.length > 0 && (
            <div className="bg-[#080c0a]/75 backdrop-blur-sm border border-white/8 rounded-lg px-2.5 py-1.5 space-y-0.5 text-[10px] text-slate-300">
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

        {/* Top-Center: Clean Match Status Strip */}
        <div className="flex flex-col items-center gap-1">
          <div className="bg-[#080c0a]/82 backdrop-blur-md border border-white/10 rounded-xl px-3.5 py-1.5 flex items-center gap-2.5 text-xs whitespace-nowrap shadow-lg">
            <span className="font-display font-bold tracking-wide text-slate-100 text-sm">
              {hud.noBots ? 'PvP' : `Wave ${hud.wave}`}
            </span>
            <span className="text-slate-600">·</span>
            {hud.isMultiplayer ? (
              <>
                <span className="font-mono-num text-emerald-300 font-semibold">
                  {hud.noBots ? `${hud.zombieTeamScore}/20 Z` : `${hud.zombieTeamScore} Z`}
                </span>
                <span className="text-slate-500">vs</span>
                <span className="font-mono-num text-sky-300 font-semibold">
                  {hud.noBots ? `${hud.humanTeamScore}/20 H` : `${hud.humanTeamScore} H`}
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
                  {isZombie ? ' Z' : ' T'}
                </span>
                <span className="text-slate-600">/</span>
                <span className="font-mono-num text-rose-300 font-semibold">
                  {hud.enemiesRemaining}
                  {isZombie ? ' H' : ' U'}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-slate-200 font-semibold">{hud.kills} K</span>
              </>
            )}
          </div>

          {hud.comboCount >= 2 && (
            <div className="bg-[#080c0a]/85 backdrop-blur-md border border-amber-400/40 rounded-lg px-2.5 py-1 min-w-[132px]">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                <span className="font-bold text-amber-300">{hud.comboCount}x Streak</span>
                <span className="font-semibold text-emerald-300">
                  {hud.comboMultiplier.toFixed(1)}x XP
                </span>
              </div>
              <div className="h-0.5 w-full bg-slate-900 rounded-sm overflow-hidden mt-1">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${comboPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.waveEvent && (
            <div className="bg-[#080c0a]/85 backdrop-blur-md border border-amber-400/35 rounded-lg px-3 py-0.5 text-[11px] font-medium text-amber-200 whitespace-nowrap">
              {hud.waveEvent}
            </div>
          )}

          {hud.frenzyTimer > 0 && (
            <div className="text-[11px] font-semibold text-orange-300 bg-[#080c0a]/85 backdrop-blur-md border border-orange-400/40 rounded-lg px-2.5 py-0.5 font-mono-num">
              Feast {hud.frenzyTimer.toFixed(1)}s
            </div>
          )}
        </div>

        {/* Top-Right: Tactical Action Bar */}
        <div className="relative flex flex-col items-end">
          <div className="flex items-center gap-1.5">
            {hud.isMultiplayer && (
              <button
                type="button"
                onClick={() => {
                  setEmoteOpen((v) => !v);
                  setMenuOpen(false);
                }}
                title="Multiplayer Chat & Sound Effects"
                className={`pointer-events-auto h-10 px-2.5 rounded-xl border backdrop-blur-md text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-md transition-colors ${
                  emoteOpen
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-[#080c0a]/82 border-white/12 text-slate-200 hover:border-white/30'
                }`}
              >
                <IconChat className="w-4 h-4 text-amber-300" />
                <span>Chat</span>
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
                className={`pointer-events-auto h-10 px-2.5 rounded-xl border backdrop-blur-md text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-md font-mono-num transition-colors ${
                  voice.active
                    ? voice.muted
                      ? 'bg-rose-950/85 border-rose-400/60 text-rose-200'
                      : voice.localSpeaking
                        ? 'bg-emerald-900/90 border-emerald-300 text-emerald-100'
                        : 'bg-emerald-950/85 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#080c0a]/82 border-white/12 text-slate-200 hover:border-white/30'
                }`}
              >
                {voice.active && voice.muted ? (
                  <IconMicOff className="w-4 h-4 text-rose-300" />
                ) : (
                  <IconMic className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {voice.connecting
                    ? '...'
                    : voice.active
                      ? voice.muted
                        ? 'Muted'
                        : voice.connectedPeers > 0
                          ? `Voice (${voice.connectedPeers})`
                          : 'Voice'
                      : 'Voice'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShop}
              className="pointer-events-auto h-10 px-3 rounded-xl border border-amber-400/45 bg-[#080c0a]/82 backdrop-blur-md text-xs font-semibold text-amber-200 hover:border-amber-300 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-md font-mono-num transition-colors"
            >
              <IconCoin className="w-4 h-4 text-amber-300" />
              <span>{coins}</span>
              <span className="hidden sm:inline text-slate-200 font-sans">Armory</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setEmoteOpen(false);
              }}
              aria-label="Menu"
              className="pointer-events-auto h-10 w-10 rounded-xl bg-[#080c0a]/82 backdrop-blur-md border border-white/12 flex items-center justify-center text-slate-100 hover:border-white/30 cursor-pointer shadow-md transition-colors"
            >
              <IconPause className="w-4 h-4" />
            </button>
          </div>

          {emoteOpen && hud.isMultiplayer && (
            <div className="pointer-events-auto mt-1.5 flex flex-col gap-2 bg-[#0a0f0d]/95 backdrop-blur-md border border-white/15 rounded-xl p-2.5 w-[236px] sm:w-[258px] shadow-2xl">
              <div>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Sound Effects
                  </span>
                  <span className="text-[10px] text-slate-400">All Players Hear</span>
                </div>
                <div className="flex flex-col gap-1">
                  {MULTIPLAYER_SOUNDBOARD_CLIPS.map((clip, index) => {
                    const active = sfxCooldown === clip.id;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        disabled={sfxCooldown !== null}
                        onClick={() => {
                          if (sfxCooldown !== null) return;
                          onPlayMultiplayerSfx(clip.id);
                          setSfxCooldown(clip.id);
                          setTimeout(() => setSfxCooldown(null), 1200);
                          setEmoteOpen(false);
                        }}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                            : 'bg-white/[0.05] border-white/10 hover:bg-amber-500/18 hover:border-amber-400/45 text-slate-100 disabled:opacity-60'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className="text-[10px] font-mono-num text-amber-300/90">
                            {index + 1}.
                          </span>
                          <span className="truncate">{clip.label}</span>
                        </span>
                        <IconVolume className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/10 pt-2">
                <div className="px-1 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Chat
                </div>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {QUICK_EMOTES.map((text) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => {
                        onQuickPing(text);
                        setEmoteOpen(false);
                      }}
                      className="min-h-[28px] px-2 py-1 rounded-md bg-white/[0.04] hover:bg-emerald-500/20 text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = customChatText.trim();
                    if (!trimmed) return;
                    onQuickPing(trimmed);
                    setCustomChatText('');
                    setEmoteOpen(false);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={customChatText}
                    onChange={(e) => setCustomChatText(e.target.value)}
                    maxLength={36}
                    placeholder="Say something..."
                    className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04130c] text-xs font-bold cursor-pointer"
                  >
                    Send
                  </button>
                </form>
              </div>
            </div>
          )}

          {menuOpen && (
            <div className="pointer-events-auto mt-1.5 flex flex-col gap-1 bg-[#0a0f0d]/95 backdrop-blur-md border border-white/15 rounded-xl p-1.5 min-w-[152px] shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onPause();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 text-left text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                Pause Match
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/8 text-left text-xs text-slate-200 cursor-pointer"
              >
                {muted ? 'All Audio: Muted' : 'All Audio: On'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !musicMuted;
                  setMusicMuted(next);
                  soundEngine.setMusicMuted(next);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/8 text-left text-xs text-slate-200 cursor-pointer"
              >
                {musicMuted ? 'Music: Off' : 'Music: On'}
              </button>
              <div className="px-3 py-1.5 rounded-lg bg-white/[0.03] flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono-num">
                  <span>BGM Vol</span>
                  <span>{Math.round(musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={Math.round(musicVolume * 100)}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setMusicVolume(next);
                    soundEngine.setMusicVolume(next);
                    if (next > 0 && musicMuted) {
                      setMusicMuted(false);
                      soundEngine.setMusicMuted(false);
                    }
                  }}
                  aria-label="Background Music Volume"
                  className="w-full accent-emerald-400 cursor-pointer h-1.5"
                />
              </div>
              <button
                type="button"
                onClick={onToggleTouchControls}
                className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/8 text-left text-xs text-slate-200 cursor-pointer"
              >
                {showTouchControls ? 'Touch Sticks: On' : 'Touch Sticks: Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSocial();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/8 text-left text-xs text-sky-200 cursor-pointer"
              >
                World Chat &amp; Friends
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAchievements();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/8 text-left text-xs text-amber-200 cursor-pointer font-mono-num"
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
                    className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-amber-500/15 text-left text-xs font-medium text-amber-200 cursor-pointer"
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
                      className="min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-rose-500/20 text-left text-xs font-medium text-rose-200 cursor-pointer"
                    >
                      Leave Voice
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Transient Center Banners */}
      <div className="fixed top-16 inset-x-0 z-30 flex flex-col items-center gap-1.5 pointer-events-none px-2">
        {hud.isMultiplayer && voice.error && (
          <div className="bg-rose-950/90 border border-rose-500/50 rounded-lg px-3 py-1 text-xs font-medium text-rose-200">
            {voice.error}
          </div>
        )}
        {hud.respawnTimer > 0 && (
          <div className="bg-[#160b0d]/92 backdrop-blur-md border border-rose-500/60 rounded-xl px-5 py-1.5 text-center shadow-2xl">
            <div className="font-display text-lg font-bold text-rose-200">
              Respawning in {hud.respawnTimer.toFixed(1)}s
            </div>
          </div>
        )}
        {hud.waveBanner && (
          <div className="bg-[#080c0a]/88 backdrop-blur-md border border-white/15 rounded-xl px-4 py-1 text-center shadow-lg">
            <div className="font-display text-base sm:text-lg font-bold text-white tracking-wide">
              {hud.waveBanner}
            </div>
          </div>
        )}
        {hud.lastUnlockBanner && (
          <div className="bg-[#080c0a]/88 backdrop-blur-md border border-amber-400/45 rounded-lg px-3 py-1 text-xs font-semibold text-amber-200">
            {hud.lastUnlockBanner}
          </div>
        )}
        {hud.achievementToast && (
          <div className="bg-[#080c0a]/92 backdrop-blur-md border border-emerald-400/60 rounded-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
            <span
              className="font-mono-num text-xs font-bold"
              style={{ color: hud.achievementToast.color }}
            >
              {hud.achievementToast.badgeCode}
            </span>
            <span className="text-slate-600">·</span>
            <div className="text-xs font-semibold text-white">
              {hud.achievementToast.title} (+{hud.achievementToast.rewardXp} XP)
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center: Desktop Weapon Selector */}
      <div className={`flex flex-col items-center gap-1.5 pb-1 ${showTouchControls ? 'hidden' : ''}`}>
        {weaponPickerOpen && (
          <div className="pointer-events-auto flex flex-wrap justify-center max-w-md items-center gap-1 bg-[#080c0a]/94 backdrop-blur-md border border-white/12 rounded-xl p-1.5 shadow-2xl">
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
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? isZombie
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {spec.shortName}
                </button>
              );
            })}
          </div>
        )}

        {activeWs && activeSpec && (
          <div className="pointer-events-auto flex items-center bg-[#080c0a]/86 backdrop-blur-md border border-white/12 rounded-xl overflow-hidden shadow-lg">
            <button
              type="button"
              onClick={handleCycleWeapon}
              className="min-h-[38px] px-3.5 py-1.5 flex items-center gap-2.5 text-left cursor-pointer border-r border-white/10 hover:bg-white/[0.04] transition-colors"
            >
              <span className="text-xs font-semibold text-white whitespace-nowrap">
                {activeSpec.shortName}
              </span>
              <span
                className={`text-xs font-mono-num font-bold ${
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
              <IconSwap className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => setWeaponPickerOpen((v) => !v)}
              aria-label="Choose weapon"
              className="min-h-[38px] px-2.5 py-1.5 text-[10px] text-slate-300 hover:text-white cursor-pointer"
            >
              {weaponPickerOpen ? '▼' : '▲'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
