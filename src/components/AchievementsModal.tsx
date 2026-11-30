import React from 'react';
import { AchievementRecord } from '../game/types';

interface AchievementsModalProps {
  achievements: AchievementRecord[];
  lifetimeKills: number;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  achievements,
  lifetimeKills,
  onClose,
}) => {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-xl bg-[#0c120f] border border-slate-700/80 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-slate-100">
              Combat Badges &amp; Milestones
            </h2>
            <p className="text-xs text-slate-400 font-mono-num">
              {unlockedCount}/{achievements.length} Unlocked · {lifetimeKills.toLocaleString()} Lifetime Eliminations
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Achievement List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {achievements.map((ach) => {
            const pct = Math.max(
              0,
              Math.min(100, (ach.progress / Math.max(1, ach.target)) * 100)
            );
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                  ach.unlocked
                    ? 'bg-[#101c16] border-emerald-500/45'
                    : 'bg-slate-950/75 border-slate-800/80'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center font-mono-num text-xs font-bold shrink-0 border"
                    style={{
                      backgroundColor: ach.unlocked ? `${ach.color}22` : '#0f172a',
                      borderColor: ach.unlocked ? ach.color : '#334155',
                      color: ach.unlocked ? ach.color : '#64748b',
                    }}
                  >
                    {ach.badgeCode}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-bold truncate ${
                          ach.unlocked ? 'text-slate-100' : 'text-slate-300'
                        }`}
                      >
                        {ach.title}
                      </h3>
                      <span
                        className={`text-[10px] font-mono-num font-semibold shrink-0 ${
                          ach.unlocked ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {ach.unlocked ? 'EARNED' : 'LOCKED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-snug mt-0.5">
                      {ach.description}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400 mb-1">
                    <span>Progress</span>
                    <span>
                      {ach.progress.toLocaleString()} / {ach.target.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
                    <div
                      className="h-full transition-[width] duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: ach.unlocked ? ach.color : '#475569',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
