import { achievementStore } from './achievements';
import { shopStore } from './shop';

const FIREBASE_DB_URL = 'https://dead-man-be2fa-default-rtdb.asia-southeast1.firebasedatabase.app';
const ACCOUNT_KEY = 'dead_reign_account_v1';
const FRIENDS_KEY = 'dead_reign_friends_v1';
const CHAT_CACHE_KEY = 'dead_reign_world_chat_v1';

export type AvatarId = 'skull' | 'visor' | 'crown' | 'bio' | 'blade' | 'radar';

export type MemeTemplateId =
  | 'boss_wave10'
  | 'bomber_hug'
  | 'no_ammo'
  | 'friendly_zombie'
  | 'pvp_clutch'
  | 'shop_broke'
  | 'friend_rush'
  | 'overdrive_face';

export type ReactionKey = 'W' | 'GG' | 'RIP' | 'FIRE';

export interface MemeTemplate {
  id: MemeTemplateId;
  title: string;
  defaultTop: string;
  defaultBottom: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
}

export const MEME_TEMPLATES: MemeTemplate[] = [
  {
    id: 'boss_wave10',
    title: 'Wave 10 Arrival',
    defaultTop: 'ME: 10 HP NO RELOAD',
    defaultBottom: 'WAVE 10 BOSS: ALLOW ME TO INTRODUCE MYSELF',
    bgFrom: '#1f0b12',
    bgTo: '#090d0b',
    accent: '#f43f5e',
  },
  {
    id: 'bomber_hug',
    title: 'Bomber Hug',
    defaultTop: 'SUICIDE BOMBER LOCKS ON',
    defaultBottom: 'MY DASH IS ON 1.8S COOLDOWN',
    bgFrom: '#291508',
    bgTo: '#0b0e0d',
    accent: '#fb923c',
  },
  {
    id: 'no_ammo',
    title: 'Empty Mag',
    defaultTop: 'CLUTCHING WITH 1HP LEFT',
    defaultBottom: 'MINIGUN: RELOADING...',
    bgFrom: '#101827',
    bgTo: '#090d0b',
    accent: '#38bdf8',
  },
  {
    id: 'friendly_zombie',
    title: 'Turned Ally',
    defaultTop: 'HUMAN BREACHER DIES TO MELEE',
    defaultBottom: 'WELCOME TO TEAM ZOMBIE BRO',
    bgFrom: '#082317',
    bgTo: '#080c0a',
    accent: '#34d399',
  },
  {
    id: 'pvp_clutch',
    title: '19-19 PvP Match',
    defaultTop: 'SCORE TIED 19 - 19',
    defaultBottom: 'BOTH TEAMS POPPING BOSS ULT',
    bgFrom: '#211408',
    bgTo: '#080c0a',
    accent: '#fbbf24',
  },
  {
    id: 'shop_broke',
    title: 'Mystery Crate Luck',
    defaultTop: 'SPENDS LAST 150 COINS ON CRATE',
    defaultBottom: 'ACTUALLY PULLS ECLIPSE MONARCH',
    bgFrom: '#240f2c',
    bgTo: '#090d0b',
    accent: '#c084fc',
  },
  {
    id: 'friend_rush',
    title: 'Squad Callout',
    defaultTop: 'FRIEND: COVER ME IM LOW',
    defaultBottom: 'ME: LOOTING COIN STASH ACROSS MAP',
    bgFrom: '#0c2126',
    bgTo: '#080c0a',
    accent: '#22d3ee',
  },
  {
    id: 'overdrive_face',
    title: 'Overdrive Surge',
    defaultTop: 'GRABS OVERDRIVE + ROCKET LAUNCHER',
    defaultBottom: 'WHOLE ARENA TURNS INTO CONFETTI',
    bgFrom: '#1f1907',
    bgTo: '#090d0b',
    accent: '#a3e635',
  },
];

export const TAG_COLORS = [
  '#34d399',
  '#38bdf8',
  '#fbbf24',
  '#f43f5e',
  '#c084fc',
  '#fb923c',
];

export interface UserAccount {
  friendCode: string;
  name: string;
  tagColor: string;
  avatarId: AvatarId;
  bio: string;
  kills: number;
  charSkin: string;
  roomCode: string | null;
  updatedAt: number;
  createdAt: number;
}

export interface FriendProfile {
  friendCode: string;
  name: string;
  tagColor: string;
  avatarId: AvatarId;
  bio: string;
  kills: number;
  charSkin: string;
  roomCode: string | null;
  updatedAt: number;
  addedAt: number;
}

export interface WorldChatMessage {
  id: string;
  senderCode: string;
  senderName: string;
  senderColor: string;
  senderAvatar: AvatarId;
  text: string;
  memeId?: MemeTemplateId | null;
  memeTop?: string;
  memeBottom?: string;
  roomCode?: string | null;
  createdAt: number;
  reactions: Record<ReactionKey, number>;
}

const CALLSIGN_PREFIXES = [
  'Ash',
  'Vex',
  'Rift',
  'Kilo',
  'Grim',
  'Nova',
  'Nyx',
  'Bane',
  'Volt',
  'Jinx',
  'Dusk',
  'Apex',
];

const CALLSIGN_SUFFIXES = [
  'Fang',
  'Claw',
  'Zero',
  'Viper',
  'Ghost',
  'Reign',
  'Fury',
  'Scout',
  'Hound',
  'Spark',
];

const AVATAR_IDS: AvatarId[] = ['skull', 'visor', 'crown', 'bio', 'blade', 'radar'];

function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'DR-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateCallsign(): string {
  const p = CALLSIGN_PREFIXES[Math.floor(Math.random() * CALLSIGN_PREFIXES.length)];
  const s = CALLSIGN_SUFFIXES[Math.floor(Math.random() * CALLSIGN_SUFFIXES.length)];
  const n = Math.floor(10 + Math.random() * 89);
  return `${p}${s}${n}`.slice(0, 16);
}

export function normalizeFriendCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('DR-') && cleaned.length >= 6) return cleaned.slice(0, 8);
  const bare = cleaned.replace(/^DR/, '').replace(/-/g, '');
  if (bare.length >= 3) return `DR-${bare.slice(0, 5)}`;
  return cleaned;
}

class SocialStore {
  private account: UserAccount;
  private friends: FriendProfile[] = [];
  private messages: WorldChatMessage[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    this.account = this.loadAccount();
    this.friends = this.loadFriends();
    this.messages = this.loadCachedMessages();
  }

  private emit() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private loadAccount(): UserAccount {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserAccount>;
        if (parsed.friendCode && parsed.name) {
          const acc: UserAccount = {
            friendCode: parsed.friendCode,
            name: parsed.name.slice(0, 16),
            tagColor: parsed.tagColor || TAG_COLORS[0],
            avatarId: parsed.avatarId || 'skull',
            bio: (parsed.bio || 'Ready for Wave 10').slice(0, 48),
            kills: parsed.kills ?? achievementStore.getLifetimeKills(),
            charSkin: parsed.charSkin || shopStore.getState().equippedCharSkin,
            roomCode: parsed.roomCode ?? null,
            updatedAt: parsed.updatedAt || Date.now(),
            createdAt: parsed.createdAt || Date.now(),
          };
          this.syncLocalNick(acc.name);
          return acc;
        }
      }
    } catch {
      // ignore
    }

    let existingNick = '';
    try {
      existingNick = localStorage.getItem('dead_reign_nick')?.trim() || '';
    } catch {
      // ignore
    }

    const fresh: UserAccount = {
      friendCode: generateFriendCode(),
      name: (existingNick || generateCallsign()).slice(0, 16),
      tagColor: TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)],
      avatarId: AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)],
      bio: 'Hunting in Dead Reign',
      kills: achievementStore.getLifetimeKills(),
      charSkin: shopStore.getState().equippedCharSkin,
      roomCode: null,
      updatedAt: Date.now(),
      createdAt: Date.now(),
    };
    this.saveAccount(fresh);
    return fresh;
  }

  private syncLocalNick(name: string) {
    try {
      localStorage.setItem('dead_reign_nick', name.slice(0, 16));
    } catch {
      // ignore
    }
  }

  private saveAccount(acc: UserAccount) {
    this.account = acc;
    this.syncLocalNick(acc.name);
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acc));
    } catch {
      // ignore
    }
  }

  private loadFriends(): FriendProfile[] {
    try {
      const raw = localStorage.getItem(FRIENDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  }

  private saveFriends() {
    try {
      localStorage.setItem(FRIENDS_KEY, JSON.stringify(this.friends));
    } catch {
      // ignore
    }
  }

  private loadCachedMessages(): WorldChatMessage[] {
    try {
      const raw = localStorage.getItem(CHAT_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(-50);
      }
    } catch {
      // ignore
    }
    return [];
  }

  private saveCachedMessages() {
    try {
      localStorage.setItem(CHAT_CACHE_KEY, JSON.stringify(this.messages.slice(-50)));
    } catch {
      // ignore
    }
  }

  getAccount(): UserAccount {
    return { ...this.account };
  }

  getFriends(): FriendProfile[] {
    return [...this.friends].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  getMessages(): WorldChatMessage[] {
    return [...this.messages].sort((a, b) => a.createdAt - b.createdAt);
  }

  async syncPresence(opts?: { roomCode?: string | null; kills?: number; charSkin?: string }): Promise<void> {
    const next: UserAccount = {
      ...this.account,
      kills: Math.max(this.account.kills, opts?.kills ?? achievementStore.getLifetimeKills()),
      charSkin: opts?.charSkin ?? shopStore.getState().equippedCharSkin,
      roomCode: opts && 'roomCode' in opts ? opts.roomCode ?? null : this.account.roomCode,
      updatedAt: Date.now(),
    };
    this.saveAccount(next);
    this.emit();

    try {
      await fetch(`${FIREBASE_DB_URL}/accounts/${encodeURIComponent(next.friendCode)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
    } catch {
      // network offline is non-fatal
    }
  }

  async generateNewAccount(customName?: string): Promise<UserAccount> {
    const fresh: UserAccount = {
      friendCode: generateFriendCode(),
      name: (customName?.trim() || generateCallsign()).slice(0, 16),
      tagColor: TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)],
      avatarId: AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)],
      bio: 'Fresh survivor profile',
      kills: achievementStore.getLifetimeKills(),
      charSkin: shopStore.getState().equippedCharSkin,
      roomCode: null,
      updatedAt: Date.now(),
      createdAt: Date.now(),
    };
    this.saveAccount(fresh);
    this.emit();
    await this.syncPresence();
    return this.getAccount();
  }

  async updateProfile(
    patch: Partial<Pick<UserAccount, 'name' | 'tagColor' | 'avatarId' | 'bio'>>
  ): Promise<void> {
    const updated: UserAccount = {
      ...this.account,
      name: patch.name !== undefined ? patch.name.trim().slice(0, 16) || this.account.name : this.account.name,
      tagColor: patch.tagColor ?? this.account.tagColor,
      avatarId: patch.avatarId ?? this.account.avatarId,
      bio: patch.bio !== undefined ? patch.bio.trim().slice(0, 48) : this.account.bio,
      updatedAt: Date.now(),
    };
    this.saveAccount(updated);
    this.emit();
    await this.syncPresence();
  }

  async restoreAccountByCode(rawCode: string): Promise<{ ok: boolean; error?: string; account?: UserAccount }> {
    const code = normalizeFriendCode(rawCode);
    if (!code || code.length < 5) {
      return { ok: false, error: 'Enter a valid Friend ID like DR-4K9A.' };
    }
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/accounts/${encodeURIComponent(code)}.json`);
      if (!res.ok) return { ok: false, error: 'Could not reach account registry.' };
      const data = (await res.json()) as Partial<UserAccount> | null;
      if (!data || !data.friendCode || !data.name) {
        return { ok: false, error: `No account found for ${code}.` };
      }
      const restored: UserAccount = {
        friendCode: data.friendCode,
        name: data.name.slice(0, 16),
        tagColor: data.tagColor || TAG_COLORS[0],
        avatarId: data.avatarId || 'skull',
        bio: data.bio || 'Returning Fighter',
        kills: data.kills ?? 0,
        charSkin: data.charSkin || 'default',
        roomCode: null,
        updatedAt: Date.now(),
        createdAt: data.createdAt || Date.now(),
      };
      this.saveAccount(restored);
      this.emit();
      await this.syncPresence();
      return { ok: true, account: restored };
    } catch {
      return { ok: false, error: 'Network error while switching account.' };
    }
  }

  async addFriend(
    rawCode: string,
    hintName?: string,
    hintColor?: string,
    hintAvatar?: AvatarId
  ): Promise<{ ok: boolean; error?: string; friend?: FriendProfile }> {
    const code = normalizeFriendCode(rawCode);
    if (!code || code.length < 5) {
      return { ok: false, error: 'Enter a valid Friend ID (e.g. DR-7X2M).' };
    }
    if (code === this.account.friendCode) {
      return { ok: false, error: 'That is your own Friend ID.' };
    }
    if (this.friends.some((f) => f.friendCode === code)) {
      return { ok: false, error: `${code} is already on your friends list.` };
    }

    let remote: Partial<UserAccount> | null = null;
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/accounts/${encodeURIComponent(code)}.json`);
      if (res.ok) {
        remote = (await res.json()) as Partial<UserAccount> | null;
      }
    } catch {
      // allow graceful local add if offline and hintName provided
    }

    if (!remote && !hintName) {
      return { ok: false, error: `No survivor registered with ID ${code} yet.` };
    }

    const friend: FriendProfile = {
      friendCode: code,
      name: (remote?.name || hintName || code).slice(0, 16),
      tagColor: remote?.tagColor || hintColor || '#38bdf8',
      avatarId: remote?.avatarId || hintAvatar || 'visor',
      bio: remote?.bio || 'Squad Mate',
      kills: remote?.kills ?? 0,
      charSkin: remote?.charSkin || 'default',
      roomCode: remote?.roomCode ?? null,
      updatedAt: remote?.updatedAt ?? Date.now(),
      addedAt: Date.now(),
    };

    this.friends = [friend, ...this.friends];
    this.saveFriends();
    this.emit();
    return { ok: true, friend };
  }

  removeFriend(code: string): void {
    this.friends = this.friends.filter((f) => f.friendCode !== code);
    this.saveFriends();
    this.emit();
  }

  async refreshFriends(): Promise<FriendProfile[]> {
    if (this.friends.length === 0) return [];
    await Promise.all(
      this.friends.map(async (f) => {
        try {
          const res = await fetch(
            `${FIREBASE_DB_URL}/accounts/${encodeURIComponent(f.friendCode)}.json`
          );
          if (!res.ok) return;
          const remote = (await res.json()) as Partial<UserAccount> | null;
          if (!remote) return;
          f.name = remote.name || f.name;
          f.tagColor = remote.tagColor || f.tagColor;
          f.avatarId = remote.avatarId || f.avatarId;
          f.bio = remote.bio ?? f.bio;
          f.kills = remote.kills ?? f.kills;
          f.charSkin = remote.charSkin || f.charSkin;
          f.roomCode = remote.roomCode ?? null;
          f.updatedAt = remote.updatedAt ?? f.updatedAt;
        } catch {
          // ignore per-friend fetch error
        }
      })
    );
    this.saveFriends();
    this.emit();
    return this.getFriends();
  }

  async fetchWorldChat(): Promise<WorldChatMessage[]> {
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/world_chat.json`);
      if (!res.ok) return this.getMessages();
      const raw = (await res.json()) as Record<string, Partial<WorldChatMessage>> | null;
      if (!raw || typeof raw !== 'object') {
        return this.getMessages();
      }
      const list: WorldChatMessage[] = [];
      for (const [key, val] of Object.entries(raw)) {
        if (!val || (!val.text && !val.memeId)) continue;
        list.push({
          id: val.id || key,
          senderCode: val.senderCode || 'DR-0000',
          senderName: (val.senderName || 'Survivor').slice(0, 16),
          senderColor: val.senderColor || '#34d399',
          senderAvatar: val.senderAvatar || 'skull',
          text: (val.text || '').slice(0, 220),
          memeId: val.memeId ?? null,
          memeTop: val.memeTop?.slice(0, 56),
          memeBottom: val.memeBottom?.slice(0, 56),
          roomCode: val.roomCode ?? null,
          createdAt: val.createdAt || Date.now(),
          reactions: {
            W: val.reactions?.W ?? 0,
            GG: val.reactions?.GG ?? 0,
            RIP: val.reactions?.RIP ?? 0,
            FIRE: val.reactions?.FIRE ?? 0,
          },
        });
      }
      list.sort((a, b) => a.createdAt - b.createdAt);
      this.messages = list.slice(-50);
      this.saveCachedMessages();
      this.emit();
    } catch {
      // keep cached messages offline
    }
    return this.getMessages();
  }

  async sendWorldMessage(payload: {
    text?: string;
    memeId?: MemeTemplateId | null;
    memeTop?: string;
    memeBottom?: string;
    shareRoomCode?: string | null;
  }): Promise<{ ok: boolean; error?: string }> {
    const cleanText = (payload.text || '').trim().slice(0, 220);
    if (!cleanText && !payload.memeId) {
      return { ok: false, error: 'Type a message or pick a Meme Card.' };
    }

    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const msg: WorldChatMessage = {
      id: msgId,
      senderCode: this.account.friendCode,
      senderName: this.account.name,
      senderColor: this.account.tagColor,
      senderAvatar: this.account.avatarId,
      text: cleanText,
      memeId: payload.memeId ?? null,
      memeTop: payload.memeId ? (payload.memeTop || '').trim().slice(0, 56) : undefined,
      memeBottom: payload.memeId ? (payload.memeBottom || '').trim().slice(0, 56) : undefined,
      roomCode: payload.shareRoomCode ?? null,
      createdAt: Date.now(),
      reactions: { W: 0, GG: 0, RIP: 0, FIRE: 0 },
    };

    this.messages = [...this.messages, msg].slice(-50);
    this.saveCachedMessages();
    this.emit();

    try {
      await fetch(`${FIREBASE_DB_URL}/world_chat/${encodeURIComponent(msgId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      });
      await this.syncPresence();
    } catch {
      // still retained locally
    }

    return { ok: true };
  }

  async reactWorldMessage(msgId: string, reaction: ReactionKey): Promise<void> {
    const target = this.messages.find((m) => m.id === msgId);
    if (!target) return;
    target.reactions = {
      ...target.reactions,
      [reaction]: (target.reactions[reaction] ?? 0) + 1,
    };
    this.saveCachedMessages();
    this.emit();

    try {
      await fetch(`${FIREBASE_DB_URL}/world_chat/${encodeURIComponent(msgId)}/reactions.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [reaction]: target.reactions[reaction] }),
      });
    } catch {
      // ignore offline
    }
  }
}

export const socialStore = new SocialStore();
