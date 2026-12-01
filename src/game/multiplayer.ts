import { p2pTransport } from './p2p';
import { Faction, HumanClassId, KillFeedItem, MapId } from './types';

const FIREBASE_DB_URL = 'https://dead-man-be2fa-default-rtdb.asia-southeast1.firebasedatabase.app';

export interface RoomMemberInfo {
  id: string;
  name: string;
  team: Faction;
  humanClass: string;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  weapon: string;
  kills: number;
  score: number;
  level: number;
  alive: boolean;
  lastSeen?: number;
}

export interface RoomStateInfo {
  code: string;
  isPublic: boolean;
  hostId: string;
  started: boolean;
  mapId: MapId;
  noBots: boolean;
  wave: number;
  zombieScore: number;
  humanScore: number;
  players: RoomMemberInfo[];
}

export type MultiplayerEvent =
  | { type: 'connected'; playerId: string }
  | { type: 'disconnected' }
  | { type: 'error'; message: string }
  | { type: 'joined_room'; playerId: string; room: RoomStateInfo }
  | { type: 'room_update'; room: RoomStateInfo }
  | { type: 'match_started'; room: RoomStateInfo }
  | {
      type: 'peer_state';
      playerId: string;
      x: number;
      y: number;
      angle: number;
      hp: number;
      maxHp: number;
      weapon: string;
      team: Faction;
      humanClass: string;
      level: number;
      kills: number;
      alive: boolean;
    }
  | {
      type: 'peer_attack';
      playerId: string;
      team: Faction;
      x: number;
      y: number;
      angle: number;
      weapon: string;
    }
  | {
      type: 'take_pvp_damage';
      damage: number;
      fromId: string;
      fromName: string;
      weapon: string;
    }
  | {
      type: 'pvp_kill_credit';
      victimId: string;
      victimName: string;
      weapon: string;
    }
  | { type: 'kill_feed'; item: KillFeedItem; zombieScore?: number; humanScore?: number }
  | {
      type: 'team_death';
      victimTeam: Faction;
      victimName: string;
      killerName?: string;
      weaponName?: string;
      zombieScore: number;
      humanScore: number;
    }
  | { type: 'voice_signal'; fromId: string; signal: Record<string, unknown> }
  | { type: 'peer_ping'; name: string; team: Faction; x: number; y: number; text: string }
  | { type: 'wave_update'; wave: number }
  | { type: 'p2p_peers_changed'; count: number };

interface FirebaseRoomDoc {
  code: string;
  isPublic: boolean;
  hostId: string;
  started: boolean;
  mapId: MapId;
  noBots: boolean;
  wave: number;
  zombieScore: number;
  humanScore: number;
  updatedAt: number;
  players?: Record<string, RoomMemberInfo>;
  events?: Record<string, { ts: number; fromId: string; payload: Record<string, unknown> }>;
}

function genId(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

class MultiplayerClient {
  private playerId: string | null = null;
  private room: RoomStateInfo | null = null;
  private listeners = new Set<(event: MultiplayerEvent) => void>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private lastStatePush = 0;
  private lastEventTs = Date.now();
  private seenEventIds = new Set<string>();
  private matchStartedEmitted = false;

  private emit(ev: MultiplayerEvent): void {
    this.listeners.forEach((fn) => {
      try {
        fn(ev);
      } catch {
        // ignore listener errors
      }
    });
  }

  public connect(): void {
    if (!this.playerId) {
      this.playerId = `P_${genId(6)}`;
    }
    this.emit({ type: 'connected', playerId: this.playerId });
    this.emit({ type: 'p2p_peers_changed', count: p2pTransport.getOpenPeerCount() });
    if (!(this as any)._p2pBound) {
      (this as any)._p2pBound = true;
      p2pTransport.onPeerCountChange((count) => {
        this.emit({ type: 'p2p_peers_changed', count });
        if (count > 0 && !this.room && this.playerId) {
          // Auto-create local offline room when paired with no internet
          const localRoom: RoomStateInfo = {
            code: 'OFFLINE',
            isPublic: false,
            hostId: this.playerId,
            started: false,
            mapId: 'overgrown_grassland',
            noBots: false,
            wave: 1,
            zombieScore: 0,
            humanScore: 0,
            players: [
              {
                id: this.playerId,
                name: 'Player 1',
                team: 'zombie',
                humanClass: 'scout',
                x: 400,
                y: 400,
                angle: 0,
                hp: 100,
                maxHp: 100,
                weapon: 'bone_cleaver',
                kills: 0,
                score: 0,
                level: 1,
                alive: true,
              },
            ],
          };
          this.room = localRoom;
          this.emit({ type: 'joined_room', playerId: this.playerId, room: localRoom });
          p2pTransport.broadcastDirect({ type: 'offline_hello', player: localRoom.players[0] });
        }
      });

      p2pTransport.onMessage(({ fromId, payload }) => {
        if (!this.playerId) return;
        const msg = payload || {};
        if (msg.type === 'offline_hello' && msg.player && this.room) {
          const peer = msg.player as RoomMemberInfo;
          if (!this.room.players.some((p) => p.id === peer.id)) {
            this.room.players.push(peer);
            this.emit({ type: 'room_update', room: { ...this.room, players: [...this.room.players] } });
            p2pTransport.broadcastDirect({ type: 'offline_hello', player: this.room.players[0] });
          }
        } else if (msg.type === 'offline_start' && this.room) {
          this.room.started = true;
          this.emit({ type: 'match_started', room: { ...this.room } });
        } else if (msg.type === 'player_state') {
          this.emit({
            type: 'peer_state',
            playerId: String(msg.playerId || fromId),
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            angle: Number(msg.angle) || 0,
            hp: Number(msg.hp) || 100,
            maxHp: Number(msg.maxHp) || 100,
            weapon: String(msg.weapon || 'bone_cleaver'),
            team: (msg.team as Faction) || 'human',
            humanClass: String(msg.humanClass || 'scout'),
            level: Number(msg.level) || 1,
            kills: Number(msg.kills) || 0,
            alive: msg.alive !== false,
          });
        } else if (msg.type === 'player_attack') {
          this.emit({
            type: 'peer_attack',
            playerId: String(msg.playerId || fromId),
            team: (msg.team as Faction) || 'human',
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            angle: Number(msg.angle) || 0,
            weapon: String(msg.weapon || 'bone_cleaver'),
          });
        } else if (msg.type === 'pvp_hit' && msg.targetId === this.playerId) {
          this.emit({
            type: 'take_pvp_damage',
            damage: Number(msg.damage) || 10,
            fromId: String(msg.fromId || fromId),
            fromName: String(msg.fromName || 'Enemy'),
            weapon: String(msg.weapon || 'rifle'),
          });
        } else if (
          (msg.type === 'pvp_kill' || msg.type === 'pvp_killed') &&
          msg.killerId === this.playerId
        ) {
          this.emit({
            type: 'pvp_kill_credit',
            victimId: String(msg.victimId || fromId),
            victimName: String(msg.victimName || 'Player'),
            weapon: String(msg.weaponName || msg.weapon || 'Weapon'),
          });
        } else if (msg.type === 'team_death') {
          const victimTeam: Faction = msg.victimTeam === 'human' ? 'human' : 'zombie';
          const zScore = Number(msg.zombieScore) || 0;
          const hScore = Number(msg.humanScore) || 0;
          if (this.room) {
            this.room.zombieScore = Math.max(this.room.zombieScore, zScore);
            this.room.humanScore = Math.max(this.room.humanScore, hScore);
          }
          this.emit({
            type: 'team_death',
            victimTeam,
            victimName: String(msg.victimName || 'Player'),
            killerName: msg.killerName ? String(msg.killerName) : undefined,
            weaponName: msg.weaponName ? String(msg.weaponName) : undefined,
            zombieScore: zScore,
            humanScore: hScore,
          });
        } else if (
          msg.type === 'voice_signal' &&
          msg.signal &&
          (!msg.targetId || msg.targetId === this.playerId)
        ) {
          this.emit({
            type: 'voice_signal',
            fromId: String(msg.fromId || fromId),
            signal: msg.signal as Record<string, unknown>,
          });
        }
      });
    }
  }

  public subscribe(fn: (event: MultiplayerEvent) => void): () => void {
    this.listeners.add(fn);
    if (this.playerId) {
      fn({ type: 'connected', playerId: this.playerId });
    }
    return () => {
      this.listeners.delete(fn);
    };
  }

  private toRoomState(doc: FirebaseRoomDoc): RoomStateInfo {
    const playersObj = doc.players || {};
    const players = Object.values(playersObj).filter(Boolean);
    return {
      code: doc.code,
      isPublic: Boolean(doc.isPublic),
      hostId: doc.hostId,
      started: Boolean(doc.started),
      mapId: doc.mapId || 'overgrown_grassland',
      noBots: Boolean(doc.noBots),
      wave: doc.wave || 1,
      zombieScore: doc.zombieScore || 0,
      humanScore: doc.humanScore || 0,
      players,
    };
  }

  private startPolling(code: string): void {
    this.stopPolling();
    this.lastEventTs = Date.now() - 1000;
    this.seenEventIds.clear();
    this.matchStartedEmitted = false;

    this.pollTimer = setInterval(() => {
      void this.pollRoom(code);
    }, 180);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private async pollRoom(code: string): Promise<void> {
    if (!this.playerId) return;
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/rooms/${code}.json`);
      if (!res.ok) return;
      const doc = (await res.json()) as FirebaseRoomDoc | null;
      if (!doc) return;

      const nextRoom = this.toRoomState(doc);
      this.room = nextRoom;
      this.emit({ type: 'room_update', room: nextRoom });
      this.emit({
        type: 'p2p_peers_changed',
        count: Math.max(0, nextRoom.players.length - 1),
      });

      if (nextRoom.started && !this.matchStartedEmitted) {
        this.matchStartedEmitted = true;
        this.emit({ type: 'match_started', room: nextRoom });
      }

      // Emit peer states for other players
      for (const p of nextRoom.players) {
        if (p.id === this.playerId) continue;
        this.emit({
          type: 'peer_state',
          playerId: p.id,
          x: p.x,
          y: p.y,
          angle: p.angle,
          hp: p.hp,
          maxHp: p.maxHp,
          weapon: p.weapon || 'bone_cleaver',
          team: p.team,
          humanClass: p.humanClass || 'scout',
          level: p.level || 1,
          kills: p.kills || 0,
          alive: p.alive !== false,
        });
      }

      // Process recent gameplay events
      if (doc.events) {
        for (const [evId, entry] of Object.entries(doc.events)) {
          if (this.seenEventIds.has(evId)) continue;
          this.seenEventIds.add(evId);
          if (!entry || entry.ts < this.lastEventTs || entry.fromId === this.playerId) continue;

          const msg = entry.payload || {};
          if (msg.type === 'player_attack') {
            this.emit({
              type: 'peer_attack',
              playerId: entry.fromId,
              team: (msg.team as Faction) || 'human',
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              angle: Number(msg.angle) || 0,
              weapon: String(msg.weapon || 'bone_cleaver'),
            });
          } else if (msg.type === 'pvp_hit' && msg.targetId === this.playerId) {
            this.emit({
              type: 'take_pvp_damage',
              damage: Number(msg.damage) || 10,
              fromId: entry.fromId,
              fromName: String(msg.fromName || 'Enemy'),
              weapon: String(msg.weapon || 'rifle'),
            });
          } else if (
            (msg.type === 'pvp_kill' || msg.type === 'pvp_killed') &&
            msg.killerId === this.playerId
          ) {
            this.emit({
              type: 'pvp_kill_credit',
              victimId: entry.fromId,
              victimName: String(msg.victimName || 'Player'),
              weapon: String(msg.weaponName || msg.weapon || 'Weapon'),
            });
          } else if (msg.type === 'team_death') {
            this.emit({
              type: 'team_death',
              victimTeam: msg.victimTeam === 'human' ? 'human' : 'zombie',
              victimName: String(msg.victimName || 'Player'),
              killerName: msg.killerName ? String(msg.killerName) : undefined,
              weaponName: msg.weaponName ? String(msg.weaponName) : undefined,
              zombieScore: Number(msg.zombieScore) || 0,
              humanScore: Number(msg.humanScore) || 0,
            });
          } else if (
            msg.type === 'voice_signal' &&
            msg.signal &&
            (!msg.targetId || msg.targetId === this.playerId)
          ) {
            this.emit({
              type: 'voice_signal',
              fromId: entry.fromId,
              signal: msg.signal as Record<string, unknown>,
            });
          }
        }
      }
    } catch {
      // network hiccup; retry on next poll
    }
  }

  public send(payload: Record<string, unknown>): void {
    if (!this.room || !this.playerId) return;
    if (p2pTransport.getOpenPeerCount() > 0) {
      p2pTransport.broadcastDirect({ ...payload, playerId: this.playerId });
      if (this.room.code === 'OFFLINE') return;
    }
    const code = this.room.code;
    const now = Date.now();

    if (payload.type === 'player_state') {
      if (now - this.lastStatePush < 140) return;
      this.lastStatePush = now;
      void fetch(`${FIREBASE_DB_URL}/rooms/${code}/players/${this.playerId}.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          x: payload.x,
          y: payload.y,
          angle: payload.angle,
          hp: payload.hp,
          maxHp: payload.maxHp,
          weapon: payload.weapon,
          kills: payload.kills,
          level: payload.level,
          alive: payload.alive,
          lastSeen: now,
        }),
      }).catch(() => {});
      return;
    }

    if (
      payload.type === 'player_attack' ||
      payload.type === 'pvp_hit' ||
      payload.type === 'pvp_kill' ||
      payload.type === 'pvp_killed' ||
      payload.type === 'team_death' ||
      payload.type === 'voice_signal'
    ) {
      if (payload.type === 'team_death') {
        const zScore = Number(payload.zombieScore) || 0;
        const hScore = Number(payload.humanScore) || 0;
        this.room.zombieScore = Math.max(this.room.zombieScore, zScore);
        this.room.humanScore = Math.max(this.room.humanScore, hScore);
        void fetch(`${FIREBASE_DB_URL}/rooms/${code}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zombieScore: this.room.zombieScore,
            humanScore: this.room.humanScore,
            updatedAt: now,
          }),
        }).catch(() => {});
      }
      void fetch(`${FIREBASE_DB_URL}/rooms/${code}/events.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ts: now,
          fromId: this.playerId,
          payload,
        }),
      }).catch(() => {});
    }
  }

  public sendVoiceSignal(targetId: string, signal: Record<string, unknown>): void {
    if (!this.playerId) return;
    if (p2pTransport.getOpenPeerCount() > 0) {
      p2pTransport.broadcastDirect({
        type: 'voice_signal',
        fromId: this.playerId,
        targetId,
        signal,
      });
    }
    if (this.room && this.room.code !== 'OFFLINE') {
      void fetch(`${FIREBASE_DB_URL}/rooms/${this.room.code}/events.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ts: Date.now(),
          fromId: this.playerId,
          payload: {
            type: 'voice_signal',
            targetId,
            signal,
          },
        }),
      }).catch(() => {});
    }
  }

  public createRoom(
    name: string,
    team: Faction,
    humanClass: HumanClassId,
    mapId: MapId = 'overgrown_grassland',
    noBots = false,
    isPublic = true
  ): void {
    if (!this.playerId) this.connect();
    const pid = this.playerId!;
    const code = genId(4);
    const member: RoomMemberInfo = {
      id: pid,
      name: name.trim() || 'Survivor',
      team,
      humanClass,
      x: 400,
      y: 400,
      angle: 0,
      hp: 100,
      maxHp: 100,
      weapon: team === 'zombie' ? 'bone_cleaver' : 'tactical_smg',
      kills: 0,
      score: 0,
      level: 1,
      alive: true,
      lastSeen: Date.now(),
    };

    const doc: FirebaseRoomDoc = {
      code,
      isPublic,
      hostId: pid,
      started: false,
      mapId,
      noBots,
      wave: 1,
      zombieScore: 0,
      humanScore: 0,
      updatedAt: Date.now(),
      players: { [pid]: member },
    };

    void fetch(`${FIREBASE_DB_URL}/rooms/${code}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(doc),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Firebase write failed');
        const roomState = this.toRoomState(doc);
        this.room = roomState;
        this.startPolling(code);
        this.emit({ type: 'joined_room', playerId: pid, room: roomState });
      })
      .catch(() => {
        this.emit({ type: 'error', message: 'Could not reach Firebase. Check internet connection.' });
      });
  }

  public quickMatch(
    name: string,
    team: Faction,
    humanClass: HumanClassId,
    mapId: MapId = 'overgrown_grassland',
    noBots = false
  ): void {
    if (!this.playerId) this.connect();
    void fetch(`${FIREBASE_DB_URL}/rooms.json`)
      .then((res) => res.json())
      .then((all: Record<string, FirebaseRoomDoc> | null) => {
        const now = Date.now();
        const openRoom = all
          ? Object.values(all).find(
              (r) =>
                r &&
                r.isPublic &&
                !r.started &&
                now - (r.updatedAt || 0) < 1000 * 60 * 15 &&
                Object.keys(r.players || {}).length < 8
            )
          : null;

        if (openRoom) {
          this.joinRoom(openRoom.code, name, team, humanClass);
        } else {
          this.createRoom(name, team, humanClass, mapId, noBots, true);
        }
      })
      .catch(() => {
        this.createRoom(name, team, humanClass, mapId, noBots, true);
      });
  }

  public joinRoom(code: string, name: string, team: Faction, humanClass: HumanClassId): void {
    if (!this.playerId) this.connect();
    const pid = this.playerId!;
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      this.emit({ type: 'error', message: 'Enter a valid room code.' });
      return;
    }

    void fetch(`${FIREBASE_DB_URL}/rooms/${cleanCode}.json`)
      .then((res) => res.json())
      .then(async (doc: FirebaseRoomDoc | null) => {
        if (!doc) {
          this.emit({ type: 'error', message: `Room ${cleanCode} not found.` });
          return;
        }
        const member: RoomMemberInfo = {
          id: pid,
          name: name.trim() || 'Survivor',
          team,
          humanClass,
          x: 420,
          y: 420,
          angle: 0,
          hp: 100,
          maxHp: 100,
          weapon: team === 'zombie' ? 'bone_cleaver' : 'tactical_smg',
          kills: 0,
          score: 0,
          level: 1,
          alive: true,
          lastSeen: Date.now(),
        };

        await fetch(`${FIREBASE_DB_URL}/rooms/${cleanCode}/players/${pid}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(member),
        });

        const updatedPlayers = { ...(doc.players || {}), [pid]: member };
        const roomState = this.toRoomState({ ...doc, players: updatedPlayers });
        this.room = roomState;
        this.startPolling(cleanCode);
        this.emit({ type: 'joined_room', playerId: pid, room: roomState });
      })
      .catch(() => {
        this.emit({ type: 'error', message: 'Could not join room. Check internet connection.' });
      });
  }

  public selectTeam(team: Faction, humanClass: HumanClassId): void {
    if (!this.room || !this.playerId) return;
    const me = this.room.players.find((p) => p.id === this.playerId);
    if (me) {
      me.team = team;
      me.humanClass = humanClass;
      me.weapon = team === 'zombie' ? 'bone_cleaver' : 'tactical_smg';
      this.emit({ type: 'room_update', room: { ...this.room, players: [...this.room.players] } });
    }
    if (this.room.code === 'OFFLINE') return;
    void fetch(`${FIREBASE_DB_URL}/rooms/${this.room.code}/players/${this.playerId}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team, humanClass }),
    }).catch(() => {});
  }

  public updateRoomSettings(settings: { mapId?: MapId; noBots?: boolean }): void {
    if (!this.room) return;
    void fetch(`${FIREBASE_DB_URL}/rooms/${this.room.code}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...settings, updatedAt: Date.now() }),
    }).catch(() => {});
  }

  public startMatch(): void {
    if (!this.room) return;
    this.room.zombieScore = 0;
    this.room.humanScore = 0;
    if (this.room.code === 'OFFLINE' || p2pTransport.getOpenPeerCount() > 0) {
      this.room.started = true;
      p2pTransport.broadcastDirect({ type: 'offline_start' });
      this.emit({ type: 'match_started', room: { ...this.room } });
      if (this.room.code === 'OFFLINE') return;
    }
    void fetch(`${FIREBASE_DB_URL}/rooms/${this.room.code}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        started: true,
        zombieScore: 0,
        humanScore: 0,
        updatedAt: Date.now(),
      }),
    }).catch(() => {});
  }

  public leaveRoom(): void {
    const code = this.room?.code;
    const pid = this.playerId;
    this.stopPolling();
    this.room = null;
    if (code && code !== 'OFFLINE' && pid) {
      void fetch(`${FIREBASE_DB_URL}/rooms/${code}/players/${pid}.json`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  }

  public getMyId(): string | null {
    return this.playerId;
  }

  public getRoom(): RoomStateInfo | null {
    return this.room;
  }
}

export const multiplayerClient = new MultiplayerClient();
