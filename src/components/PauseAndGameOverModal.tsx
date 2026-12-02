import React from 'react';
import { HUDStateSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HUDStateSnapshot;
  onResume: () => void;
  onOpenMutations: () => void;
  onOpenAchievements: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onOpenMutations,
  onOpenAchievements,
  onRestart,
  onQuitToTitle,
}) => {
  const isZombie = hud.faction === 'zombie';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#090e0b] border border-white/12 p-6 text-slate-100 shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wide mb-1">
          {hud.isMultiplayer ? 'Match Paused' : 'Hunt Paused'}
        </h2>
        <p className="text-xs text-slate-400 font-mono-num mb-6">
          Wave {hud.wave} · Level {hud.level} · {hud.kills} Eliminations
          {hud.isMultiplayer && hud.roomCode ? ` · Room ${hud.roomCode}` : ''}
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#05140d] font-bold text-sm transition-colors cursor-pointer"
          >
            Resume Match
          </button>
          {isZombie && (
            <button
              type="button"
              onClick={onOpenMutations}
              className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
            >
              Mutation Trees ({hud.mutationPoints} Pts)
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAchievements}
            className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-amber-200 font-medium text-sm transition-colors cursor-pointer"
          >
            Badges ({hud.achievements.filter((a) => a.unlocked).length}/{hud.achievements.length})
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 text-slate-200 font-medium text-sm transition-colors cursor-pointer"
          >
            Restart Run
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="min-h-[44px] w-full px-4 py-2.5 rounded-xl text-slate-400 hover:text-slate-200 font-medium text-sm transition-colors cursor-pointer"
          >
            {hud.isMultiplayer ? 'Leave Room & Return' : 'Return to Title'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HUDStateSnapshot;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  onPlayAgain,
  onQuitToTitle,
}) => {
  const isZombie = hud.faction === 'zombie';
  const totalMutations = Object.values(hud.mutations).reduce((sum, r) => sum + r, 0);
  const unlockedWeapons = hud.weapons.filter((w) => w.unlocked).length;
  const isPvpWinScreen = Boolean(hud.isMultiplayer && hud.noBots && hud.pvpWinner);
  const localWon = isPvpWinScreen && hud.pvpWinner === hud.faction;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-md rounded-2xl bg-[#090e0b] border p-6 text-slate-100 shadow-2xl ${
          localWon ? 'border-emerald-400/50' : 'border-rose-500/40'
        }`}
      >
        <h2
          className={`font-display text-4xl font-bold tracking-wide mb-1 ${
            isPvpWinScreen
              ? localWon
                ? 'text-emerald-300'
                : 'text-rose-400'
              : 'text-rose-400'
          }`}
        >
          {isPvpWinScreen
            ? hud.pvpWinner === 'zombie'
              ? 'Team Zombie Wins!'
              : 'Team Human Wins!'
            : isZombie
              ? 'Specimen Neutralized'
              : 'Operative Down'}
        </h2>
        <p className="text-sm text-slate-400 mb-6">
          {isPvpWinScreen
            ? hud.pvpWinner === 'zombie'
              ? 'Team Human reached 20 deaths — Team Zombie claims PvP victory!'
              : 'Team Zombie reached 20 deaths — Team Human claims PvP victory!'
            : isZombie
              ? `The hunter squad overwhelmed your bio-armor on Wave ${hud.wave}.`
              : `The infected swarm broke your defensive line on Wave ${hud.wave}.`}
        </p>

        <div className="grid grid-cols-2 gap-3 mb-6">
          {isPvpWinScreen ? (
            <>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-emerald-500/30">
                <div className="text-xs text-slate-400">Team Zombie (H Deaths)</div>
                <div className="font-mono-num text-2xl font-bold text-emerald-300">
                  {hud.zombieTeamScore}/20
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-sky-500/30">
                <div className="text-xs text-slate-400">Team Human (Z Deaths)</div>
                <div className="font-mono-num text-2xl font-bold text-sky-300">
                  {hud.humanTeamScore}/20
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="text-xs text-slate-400">Wave Reached</div>
                <div className="font-mono-num text-2xl font-bold text-slate-100">{hud.wave}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="text-xs text-slate-400">
                  {isZombie ? 'Hunters Slain' : 'Zombies Slain'}
                </div>
                <div className="font-mono-num text-2xl font-bold text-rose-300">{hud.kills}</div>
              </div>
            </>
          )}
          <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
            <div className="text-xs text-slate-400">Lifetime Kills</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-300">
              {hud.lifetimeKills.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
            <div className="text-xs text-slate-400">
              {isPvpWinScreen
                ? 'Your Kills'
                : isZombie
                  ? 'Mutations / Guns'
                  : 'Level / Arsenal'}
            </div>
            <div className="font-mono-num text-2xl font-bold text-amber-300">
              {isPvpWinScreen
                ? hud.kills
                : isZombie
                  ? `${totalMutations} / ${unlockedWeapons}`
                  : `Lv${hud.level} / ${unlockedWeapons}`}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="min-h-[46px] flex-1 px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#05140d] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
