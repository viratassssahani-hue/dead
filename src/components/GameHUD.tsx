import React from 'react';
import { MAPS, WEAPONS } from '../game/data';
import { HUDStateSnapshot, WeaponId } from '../game/types';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onPause: () => void;
  onOpenMutationTree: () => void;
  onOpenAchievements: () => void;
  onQuickPing: () => void;
  onSelectWeapon: (id: WeaponId) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showTouchControls,
  onToggleMute,
  onToggleTouchControls,
  onPause,
  onOpenMutationTree,
  onOpenAchievements,
  onQuickPing,
  onSelectWeapon,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const comboPct = Math.max(0, Math.min(100, (hud.comboTimer / 6.5) * 100));
  const unlockedBadges = hud.achievements.filter((a) => a.unlocked);
  const isZombie = hud.faction === 'zombie';
  const mapName = MAPS[hud.mapId]?.name ?? 'Quarantine';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Vitality, XP, Mutations / Class & Unlocked Badges */}
        <div className="flex flex-col gap-1.5 min-w-[165px] sm:min-w-[235px]">
          <div className="bg-[#0b100d]/85 border border-slate-700/60 rounded-lg px-3 py-2">
            <div className="flex items-center justify-between text-xs mb-1">
              <span
                className={`font-semibold ${
                  isZombie ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                {isZombie ? 'Zombie Vitality' : 'Operative Armor'}
              </span>
              <span className="font-mono-num text-slate-200 font-bold">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isZombie ? 'bg-emerald-500' : 'bg-sky-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] mt-1.5 mb-1 text-slate-400">
              <span className="font-medium text-slate-200">Level {hud.level}</span>
              <span className="font-mono-num">
                {hud.xp}/{hud.xpToNext} {isZombie ? 'DNA' : 'XP'}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded-sm overflow-hidden">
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
              className={`pointer-events-auto min-h-[44px] px-3 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                hud.mutationPoints > 0
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200 hover:bg-emerald-900/90'
                  : 'bg-[#0b100d]/85 border-slate-700/60 text-slate-300 hover:border-slate-500'
              }`}
            >
              <span className="text-xs font-semibold whitespace-nowrap">
                Mutation Tree
              </span>
              <span className="font-mono-num text-xs font-bold whitespace-nowrap">
                {hud.mutationPoints > 0 ? `+${hud.mutationPoints} Ready` : 'View (E)'}
              </span>
            </button>
          ) : (
            <div className="bg-[#0b100d]/85 border border-sky-500/35 rounded-lg px-3 py-1.5 flex items-center justify-between text-[11px] text-sky-200 font-mono-num">
              <span className="font-semibold uppercase">{hud.humanClass}</span>
              <span>+{Math.round((hud.level - 1) * 9)}% DMG</span>
            </div>
          )}

          {unlockedBadges.length > 0 && (
            <button
              type="button"
              onClick={onOpenAchievements}
              title="View unlocked badges"
              className="pointer-events-auto min-h-[34px] px-2 py-1 rounded-lg bg-[#0b100d]/80 border border-slate-700/60 hover:border-amber-400/50 flex items-center gap-1.5 w-fit cursor-pointer"
            >
              {unlockedBadges.slice(0, 5).map((ach) => (
                <span
                  key={ach.id}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold border"
                  style={{
                    backgroundColor: `${ach.color}1e`,
                    borderColor: ach.color,
                    color: ach.color,
                  }}
                >
                  {ach.badgeCode}
                </span>
              ))}
              {unlockedBadges.length > 5 && (
                <span className="text-[10px] font-mono-num text-slate-300">
                  +{unlockedBadges.length - 5}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Top-Center: Map / Wave / Multiplayer Scoreboard + Combo Streak Multiplier */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          <div className="bg-[#0b100d]/85 border border-slate-700/60 rounded-lg px-4 py-2 flex items-center gap-3 text-xs">
            <span className="font-display text-lg font-bold text-slate-100 tracking-wide">
              {hud.noBots ? 'No-Bot PvP' : `Wave ${hud.wave}`}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-300 font-medium">{mapName}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            {hud.isMultiplayer ? (
              <>
                <span className="font-mono-num text-emerald-300 font-semibold">
                  Z {hud.zombieTeamScore}
                </span>
                <span className="text-slate-500">vs</span>
                <span className="font-mono-num text-sky-300 font-semibold">
                  H {hud.humanTeamScore}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono-num text-amber-300 font-bold">
                  {hud.p2pConnectedPeers > 0
                    ? `P2P (${hud.p2pConnectedPeers})`
                    : hud.roomCode || 'Room'}
                </span>
              </>
            ) : (
              <>
                <span
                  className={`font-mono-num font-semibold ${
                    isZombie ? 'text-emerald-300' : 'text-sky-300'
                  }`}
                >
                  {1 + hud.alliesCount} {isZombie ? 'Zombies' : 'Troopers'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono-num text-rose-300 font-semibold">
                  {hud.enemiesRemaining} {isZombie ? 'Hunters' : 'Undead'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono-num text-slate-300">
                  {hud.kills} Kills
                </span>
              </>
            )}
          </div>

          {hud.comboCount >= 2 && (
            <div
              className={`bg-[#0b100d]/90 border rounded-lg px-3.5 py-1.5 min-w-[190px] transition-transform ${
                hud.comboMultiplier >= 2.25
                  ? 'border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.28)]'
                  : 'border-orange-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs font-mono-num">
                <span className="font-bold text-amber-300">
                  {hud.comboCount}x STREAK
                </span>
                <span className="font-bold text-emerald-300">
                  {hud.comboMultiplier.toFixed(2)}x XP
                </span>
              </div>
              <div className="h-1 w-full bg-slate-900 rounded-sm overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-[width] duration-75"
                  style={{ width: `${comboPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.frenzyTimer > 0 && (
            <div className="text-[11px] font-semibold text-orange-300 bg-[#0b100d]/85 border border-orange-500/40 rounded px-2.5 py-0.5 font-mono-num">
              Blood Feast {hud.frenzyTimer.toFixed(1)}s
            </div>
          )}
        </div>

        {/* Top-Right: Controls + Mobile Stats + Multiplayer Kill Feed */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {hud.isMultiplayer && (
              <button
                type="button"
                onClick={onQuickPing}
                className="pointer-events-auto min-h-[44px] px-3 py-2 rounded-lg bg-amber-950/85 border border-amber-400/50 text-xs font-semibold text-amber-200 hover:bg-amber-900/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                Ping
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAchievements}
              className="pointer-events-auto hidden sm:inline-flex items-center min-h-[44px] px-3 py-2 rounded-lg bg-[#0b100d]/85 border border-slate-700/60 text-xs font-medium text-amber-200 hover:border-amber-400/50 transition-colors cursor-pointer whitespace-nowrap font-mono-num"
            >
              Badges {unlockedBadges.length}/{hud.achievements.length}
            </button>
            <button
              type="button"
              onClick={onToggleTouchControls}
              title="Toggle mobile touch sticks"
              className="pointer-events-auto min-h-[44px] px-2.5 sm:px-3 py-2 rounded-lg bg-[#0b100d]/85 border border-slate-700/60 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showTouchControls ? 'Sticks: On' : 'Sticks: Off'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="pointer-events-auto min-h-[44px] px-2.5 sm:px-3 py-2 rounded-lg bg-[#0b100d]/85 border border-slate-700/60 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              {muted ? 'Muted' : 'Sound'}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="pointer-events-auto min-h-[44px] px-3 sm:px-3.5 py-2 rounded-lg bg-[#0b100d]/85 border border-slate-700/60 text-xs font-semibold text-slate-100 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Pause
            </button>
          </div>

          {/* Mobile Compact Wave + Combo Strip */}
          <div className="sm:hidden flex items-center gap-1.5">
            {hud.comboCount >= 2 && (
              <div className="bg-[#0b100d]/90 border border-amber-400/60 rounded-lg px-2 py-1 text-[11px] font-mono-num font-bold text-amber-300">
                {hud.comboCount}x · {hud.comboMultiplier.toFixed(2)}x XP
              </div>
            )}
            <div className="bg-[#0b100d]/85 border border-slate-700/60 rounded-lg px-2.5 py-1 text-[11px] font-mono-num text-slate-200">
              {hud.isMultiplayer
                ? `${hud.noBots ? 'PvP' : `W${hud.wave}`} · ${hud.zombieTeamScore}Z/${hud.humanTeamScore}H`
                : `W${hud.wave} · ${1 + hud.alliesCount} vs ${hud.enemiesRemaining}`}
            </div>
          </div>

          {hud.isMultiplayer && hud.killFeed.length > 0 && (
            <div className="hidden sm:flex flex-col items-end gap-1 mt-0.5">
              {hud.killFeed.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="bg-[#0b100d]/85 border border-slate-800 rounded px-2.5 py-1 text-[11px] font-mono-num"
                >
                  <span
                    className={
                      item.killerTeam === 'zombie' ? 'text-emerald-300' : 'text-sky-300'
                    }
                  >
                    {item.killerName}
                  </span>{' '}
                  <span className="text-slate-500">[{item.weaponName}]</span>{' '}
                  <span className="text-slate-200">{item.victimName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transient Center Banners (Non-blocking) */}
      <div className="flex flex-col items-center gap-1.5 pointer-events-none">
        {hud.respawnTimer > 0 && (
          <div className="bg-[#160b0d]/95 border border-rose-500/70 rounded-xl px-6 py-3 text-center shadow-2xl">
            <div className="font-display text-3xl font-bold text-rose-300 tracking-wide">
              Eliminated · Respawning in {hud.respawnTimer.toFixed(1)}s
            </div>
          </div>
        )}
        {hud.waveBanner && (
          <div className="bg-[#0b100d]/90 border border-rose-500/40 rounded-lg px-5 py-2 text-center">
            <div className="font-display text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
              {hud.waveBanner}
            </div>
          </div>
        )}
        {hud.lastUnlockBanner && (
          <div className="bg-[#0b100d]/90 border border-amber-400/50 rounded-lg px-4 py-1.5 text-xs sm:text-sm font-semibold text-amber-300">
            {hud.lastUnlockBanner}
          </div>
        )}
        {hud.achievementToast && (
          <div className="bg-[#0b1510]/95 border border-emerald-400 rounded-xl px-4 py-2 flex items-center gap-3 shadow-lg">
            <span
              className="px-2 py-1 rounded font-mono-num text-xs font-bold border"
              style={{
                backgroundColor: `${hud.achievementToast.color}22`,
                borderColor: hud.achievementToast.color,
                color: hud.achievementToast.color,
              }}
            >
              {hud.achievementToast.badgeCode}
            </span>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold font-mono-num">
                Badge Unlocked · +{hud.achievementToast.rewardXp} XP
              </div>
              <div className="text-xs sm:text-sm font-bold text-white">
                {hud.achievementToast.title}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center: Dynamic Faction Weapon Arsenal Bar */}
      <div className="flex justify-center pb-1">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0b100d]/88 border border-slate-700/70 rounded-xl p-1.5 max-w-full overflow-x-auto">
          {hud.weapons.map((ws, idx) => {
            const spec = WEAPONS[ws.id];
            if (!spec) return null;
            const unlocked = ws.unlocked;
            const active = hud.activeWeapon === ws.id;

            return (
              <button
                key={ws.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectWeapon(ws.id)}
                className={`min-h-[44px] min-w-[64px] sm:min-w-[84px] px-2.5 py-1.5 rounded-lg border text-left transition-colors flex flex-col justify-between cursor-pointer ${
                  !unlocked
                    ? 'bg-slate-950/60 border-slate-800/70 text-slate-600 cursor-not-allowed'
                    : active
                      ? isZombie
                        ? 'bg-slate-800/95 border-emerald-400 text-white'
                        : 'bg-slate-800/95 border-sky-400 text-white'
                      : 'bg-slate-900/80 border-slate-700/60 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                  <span className="text-slate-400">{idx + 1}</span>
                  {unlocked ? (
                    <span
                      className={
                        ws.reloading
                          ? 'text-amber-300'
                          : spec.ammoMax === 0
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                      }
                    >
                      {spec.ammoMax === 0
                        ? 'INF'
                        : ws.reloading
                          ? 'RLD'
                          : `${ws.ammo}/${spec.ammoMax}`}
                    </span>
                  ) : (
                    <span>LOCK</span>
                  )}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold truncate">
                  {spec.shortName}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
