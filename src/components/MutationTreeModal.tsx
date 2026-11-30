import React, { useState } from 'react';
import {
  BRANCH_META,
  MUTATION_NODES,
  canUpgradeMutation,
  isMutationUnlocked,
} from '../game/data';
import { HUDStateSnapshot, MutationBranch, MutationId, MutationNode } from '../game/types';

interface MutationTreeModalProps {
  hud: HUDStateSnapshot;
  onUpgrade: (id: MutationId) => void;
  onClose: () => void;
}

const BRANCH_ORDER: MutationBranch[] = ['feral', 'toxic', 'revenant'];

export const MutationTreeModal: React.FC<MutationTreeModalProps> = ({
  hud,
  onUpgrade,
  onClose,
}) => {
  const [mobileBranch, setMobileBranch] = useState<MutationBranch>('feral');

  const renderBranchColumn = (branch: MutationBranch) => {
    const meta = BRANCH_META[branch];
    const nodes = MUTATION_NODES.filter((n) => n.branch === branch);
    const tier1 = nodes.filter((n) => n.tier === 1);
    const tier2 = nodes.filter((n) => n.tier === 2);
    const tier3 = nodes.filter((n) => n.tier === 3);
    const tier4 = nodes.filter((n) => n.tier === 4);

    const renderNodeCard = (node: MutationNode) => {
      const rank = hud.mutations[node.id] ?? 0;
      const maxed = rank >= node.maxRank;
      const unlocked = isMutationUnlocked(node, hud.mutations);
      const upgradable = canUpgradeMutation(node, hud.mutations, hud.mutationPoints);

      return (
        <button
          key={node.id}
          type="button"
          disabled={!upgradable}
          onClick={() => onUpgrade(node.id)}
          className={`w-full min-h-[76px] p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-1.5 ${
            maxed
              ? 'bg-emerald-950/60 border-emerald-400/70 text-slate-100'
              : upgradable
                ? 'bg-slate-800/95 border-amber-400/80 hover:border-amber-300 text-white cursor-pointer active:scale-[0.98]'
                : unlocked
                  ? 'bg-slate-900/90 border-slate-700/80 text-slate-300'
                  : 'bg-slate-950/80 border-slate-800/70 text-slate-500 opacity-75'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold leading-tight">
              {node.isKeystone ? `Keystone · ${node.name}` : node.name}
            </span>
            <span
              className={`font-mono-num text-xs font-bold shrink-0 ${
                maxed
                  ? 'text-emerald-300'
                  : upgradable
                    ? 'text-amber-300'
                    : 'text-slate-400'
              }`}
            >
              {maxed ? 'MAX' : `${rank}/${node.maxRank}`}
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-snug">{node.summary}</p>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
            <span className={meta.badgeText}>{node.perRankText}</span>
            {upgradable && (
              <span className="font-semibold text-amber-300 shrink-0">Evolve</span>
            )}
            {!unlocked && (
              <span className="text-slate-500 shrink-0">Locked</span>
            )}
          </div>
        </button>
      );
    };

    return (
      <div
        key={branch}
        className="flex flex-col gap-3 p-3.5 rounded-xl bg-[#0e1511] border border-slate-800"
      >
        {/* Branch Header */}
        <div className="pb-2 border-b border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold tracking-wide text-slate-100">
              {meta.title}
            </h3>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: meta.color }}
              aria-hidden="true"
            />
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
        </div>

        {/* Tier 1 */}
        <div className="flex flex-col gap-2">{tier1.map(renderNodeCard)}</div>

        <div className="flex justify-center">
          <div className="w-px h-3 bg-slate-700" aria-hidden="true" />
        </div>

        {/* Tier 2 (1 or 2 nodes side-by-side) */}
        <div
          className={`grid gap-2 ${
            tier2.length > 1 ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {tier2.map(renderNodeCard)}
        </div>

        <div className="flex justify-center">
          <div className="w-px h-3 bg-slate-700" aria-hidden="true" />
        </div>

        {/* Tier 3 */}
        <div
          className={`grid gap-2 ${
            tier3.length > 1 ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {tier3.map(renderNodeCard)}
        </div>

        <div className="flex justify-center">
          <div className="w-px h-3 bg-slate-700" aria-hidden="true" />
        </div>

        {/* Tier 4 Keystone */}
        <div className="flex flex-col gap-2">{tier4.map(renderNodeCard)}</div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="w-full max-w-6xl max-h-[92dvh] flex flex-col rounded-xl bg-[#0a0f0c] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-800 bg-[#0e1511]">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
              Zombie Mutation Trees
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Level {hud.level} · Choose an upgrade path to evolve your zombie and arsenal
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Available Points</div>
              <div className="font-mono-num text-xl font-bold text-amber-300">
                {hud.mutationPoints}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05140d] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume Hunt
            </button>
          </div>
        </div>

        {/* Mobile Branch Switcher (< md) */}
        <div className="md:hidden flex items-center gap-1 p-2 border-b border-slate-800 bg-[#0b110e]">
          {BRANCH_ORDER.map((branch) => {
            const active = mobileBranch === branch;
            return (
              <button
                key={branch}
                type="button"
                onClick={() => setMobileBranch(branch)}
                className={`flex-1 min-h-[42px] px-2 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'bg-slate-800 text-white border border-slate-600'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {BRANCH_META[branch].title}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tree Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          {/* Mobile single branch view */}
          <div className="md:hidden">{renderBranchColumn(mobileBranch)}</div>

          {/* Desktop 3-column tree view */}
          <div className="hidden md:grid md:grid-cols-3 gap-4 items-start">
            {BRANCH_ORDER.map(renderBranchColumn)}
          </div>
        </div>
      </div>
    </div>
  );
};
