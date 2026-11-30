import { AchievementId, AchievementRecord } from './types';

const STORAGE_KEY = 'dead_reign_achievements_v1';

interface PersistedAchievementData {
  lifetimeKills: number;
  bestStreak: number;
  unlockedIds: AchievementId[];
  maxAlliesSeen: number;
  maxMutationsSeen: number;
  maxWeaponsSeen: number;
}

const DEFAULT_DATA: PersistedAchievementData = {
  lifetimeKills: 0,
  bestStreak: 0,
  unlockedIds: [],
  maxAlliesSeen: 0,
  maxMutationsSeen: 0,
  maxWeaponsSeen: 2,
};

const ACHIEVEMENT_DEFS: Array<{
  id: AchievementId;
  title: string;
  description: string;
  badgeCode: string;
  color: string;
  rewardXp: number;
  target: number;
}> = [
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Eliminate your first opponent in the quarantine zone.',
    badgeCode: '1ST',
    color: '#4ade80',
    rewardXp: 25,
    target: 1,
  },
  {
    id: 'streak_15',
    title: 'Unstoppable Streak',
    description: 'Reach a 15-kill streak without taking damage.',
    badgeCode: '15X',
    color: '#fbbf24',
    rewardXp: 60,
    target: 15,
  },
  {
    id: 'horde_alpha',
    title: 'Horde Alpha',
    description: 'Lead 5 allied fighters alongside you at once.',
    badgeCode: '5+H',
    color: '#34d399',
    rewardXp: 50,
    target: 5,
  },
  {
    id: 'mutation_master',
    title: 'Mutation Master',
    description: 'Unlock 8 total mutation ranks in a single run.',
    badgeCode: 'DNA',
    color: '#a78bfa',
    rewardXp: 75,
    target: 8,
  },
  {
    id: 'armory_scavenger',
    title: 'Armory Scavenger',
    description: 'Unlock all 5 weapons in your faction arsenal.',
    badgeCode: '5WG',
    color: '#fb923c',
    rewardXp: 65,
    target: 5,
  },
  {
    id: 'hunter_purge',
    title: 'Centurion Slayer',
    description: 'Reach 100 lifetime eliminations across all runs.',
    badgeCode: '100',
    color: '#38bdf8',
    rewardXp: 90,
    target: 100,
  },
  {
    id: 'apex_1000',
    title: '1000 Kills',
    description: 'Reach 1,000 lifetime eliminations in Dead Reign.',
    badgeCode: '1K',
    color: '#f43f5e',
    rewardXp: 150,
    target: 1000,
  },
];

export class AchievementStore {
  private data: PersistedAchievementData;

  constructor() {
    this.data = this.load();
  }

  private load(): PersistedAchievementData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_DATA, unlockedIds: [] };
      const parsed = JSON.parse(raw) as Partial<PersistedAchievementData>;
      return {
        lifetimeKills: Math.max(0, Number(parsed.lifetimeKills) || 0),
        bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
        unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
        maxAlliesSeen: Math.max(0, Number(parsed.maxAlliesSeen) || 0),
        maxMutationsSeen: Math.max(0, Number(parsed.maxMutationsSeen) || 0),
        maxWeaponsSeen: Math.max(2, Number(parsed.maxWeaponsSeen) || 2),
      };
    } catch {
      return { ...DEFAULT_DATA, unlockedIds: [] };
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getLifetimeKills(): number {
    return this.data.lifetimeKills;
  }

  public recordProgress(stats: {
    killsDelta?: number;
    combo?: number;
    alliesCount?: number;
    mutationRanksTotal?: number;
    weaponsUnlocked?: number;
  }): AchievementRecord[] {
    if (stats.killsDelta && stats.killsDelta > 0) {
      this.data.lifetimeKills += stats.killsDelta;
    }
    if (stats.combo && stats.combo > this.data.bestStreak) {
      this.data.bestStreak = stats.combo;
    }
    if (stats.alliesCount && stats.alliesCount > this.data.maxAlliesSeen) {
      this.data.maxAlliesSeen = stats.alliesCount;
    }
    if (stats.mutationRanksTotal && stats.mutationRanksTotal > this.data.maxMutationsSeen) {
      this.data.maxMutationsSeen = stats.mutationRanksTotal;
    }
    if (stats.weaponsUnlocked && stats.weaponsUnlocked > this.data.maxWeaponsSeen) {
      this.data.maxWeaponsSeen = stats.weaponsUnlocked;
    }

    const newlyUnlocked: AchievementRecord[] = [];
    const currentSnapshot = this.getAchievements();

    for (const ach of currentSnapshot) {
      if (ach.progress >= ach.target && !this.data.unlockedIds.includes(ach.id)) {
        this.data.unlockedIds.push(ach.id);
        newlyUnlocked.push({ ...ach, unlocked: true });
      }
    }

    this.save();
    return newlyUnlocked;
  }

  public getAchievements(): AchievementRecord[] {
    return ACHIEVEMENT_DEFS.map((def) => {
      let progress = 0;
      if (def.id === 'first_blood' || def.id === 'hunter_purge' || def.id === 'apex_1000') {
        progress = this.data.lifetimeKills;
      } else if (def.id === 'streak_15') {
        progress = this.data.bestStreak;
      } else if (def.id === 'horde_alpha') {
        progress = this.data.maxAlliesSeen;
      } else if (def.id === 'mutation_master') {
        progress = this.data.maxMutationsSeen;
      } else if (def.id === 'armory_scavenger') {
        progress = this.data.maxWeaponsSeen;
      }

      const unlocked = this.data.unlockedIds.includes(def.id) || progress >= def.target;
      return {
        ...def,
        progress: Math.min(def.target, progress),
        unlocked,
      };
    });
  }
}

export const achievementStore = new AchievementStore();
