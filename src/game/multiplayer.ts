import { type MultiplayerSfxId } from './audio';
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
  vx?: number;
  vy?: number;
  seq?: number;
  angle: number;
  hp: number;
  maxHp: number;
  weapon: string;
  charSkin?: string;
  weaponSkin?: string;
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
      vx?: number;
      vy?: number;
      seq?: number;
      angle: number;
      hp: number;
      maxHp: number;
      weapon: string;
      charSkin?: string;
      weaponSkin?: string;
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
  | {
      type: 'peer_sfx';
      playerId: string;
      name: string;
      team: Faction;
      sfxId: MultiplayerSfxId;
      isKill?: boolean;
    }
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
  private pollingInFlight = false;
  private lastStatePush = 0;
  private lastEventTs = Date.now();
  private seenEventIds = new Set<string>();
  private matchStartedEmitted = false;
  private lastP2pPacketAt = new Map<string, number>();
  private lastPeerSeq = new Map<string, number>();
  private myLatestState: { name: string; team: Faction; x: number; y: number } = {
    name: 'Survivor',
    team: 'zombie',
    x: 400,
    y: 400,
  };

  private emit(ev: MultiplayerEvent): void {
    this.listeners.forEach((fn) => {
      try {
        fn(ev);
      } catch {
        // ignore listener errors
      }
    });
  }

  private sendP2PSignal(targetId: string, signal: Record<string, unknown>): void {
    if (!this.room || !this.playerId || this.room.code === 'OFFLINE') return;
    void fetch(`${FIREBASE_DB_URL}/rooms/${this.room.code}/events.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ts: Date.now(),
        fromId: this.playerId,
        payload: {
          type: 'p2p_signal',
          targetId,
          signal,
        },
      }),
    }).catch(() => {});
  }

  private syncDataChannels(room: RoomStateInfo): void {
    if (!this.playerId || room.code === 'OFFLINE') return;
    for (const member of room.players) {
      if (!member.id || member.id === this.playerId) continue;
      if (this.playerId < member.id) {
        void p2pTransport.connectToPeer(member.id, true);
      }
    }
  }

  public connect(): void {
    if (!this.playerId) {
      this.playerId = `P_${genId(6)}`;
    }
    p2pTransport.setSignalSender((targetId, signal) => this.sendP2PSignal(targetId, signal));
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
          const senderId = String(msg.playerId || fromId);
          const seq = typeof msg.seq === 'number' ? msg.seq : undefined;
          const prevSeq = this.lastPeerSeq.get(senderId) ?? 0;
          if (seq !== undefined && seq > 5 && seq < prevSeq) return;
          if (seq !== undefined) this.lastPeerSeq.set(senderId, seq);
          this.lastP2pPacketAt.set(senderId, performance.now());

          this.emit({
            type: 'peer_state',
            playerId: senderId,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            vx: typeof msg.vx === 'number' ? msg.vx : undefined,
            vy: typeof msg.vy === 'number' ? msg.vy : undefined,
            seq,
            angle: Number(msg.angle) || 0,
            hp: Number(msg.hp) || 100,
            maxHp: Number(msg.maxHp) || 100,
            weapon: String(msg.weapon || 'bone_cleaver'),
            charSkin: typeof msg.charSkin === 'string' ? msg.charSkin : undefined,
            weaponSkin: typeof msg.weaponSkin === 'string' ? msg.weaponSkin : undefined,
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
        } else if (msg.type === 'quick_ping') {
          this.emit({
            type: 'peer_ping',
            name: String(msg.name || 'Squad'),
            team: (msg.team as Faction) || 'zombie',
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            text: String(msg.text || 'Swarm here!'),
          });
        } else if (msg.type === 'peer_sfx' && msg.sfxId) {
          const senderId = String(msg.playerId || fromId);
          if (senderId !== this.playerId) {
            this.emit({
              type: 'peer_sfx',
              playerId: senderId,
              name: String(msg.name || 'Player'),
              team: (msg.team as Faction) || 'zombie',
              sfxId: msg.sfxId as MultiplayerSfxId,
              isKill: Boolean(msg.isKill),
            });
          }
        } else if (msg.type === 'kill_event') {
          this.emit({
            type: 'kill_feed',
            item: {
              id: Date.now(),
              killerName: String(msg.killerName || 'Player'),
              killerTeam: (msg.killerTeam as Faction) || 'zombie',
              victimName: String(msg.victimName || 'Target'),
              weaponName: String(msg.weaponName || 'Weapon'),
            },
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
    this.lastP2pPacketAt.clear();
    this.lastPeerSeq.clear();
    this.matchStartedEmitted = false;
    this.pollingInFlight = false;

    this.pollTimer = setInterval(() => {
      void this.pollRoom(code);
    }, 105);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.pollingInFlight = false;
  }

  private async pollRoom(code: string): Promise<void> {
    if (!this.playerId || this.pollingInFlight) return;
    this.pollingInFlight = true;
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/rooms/${code}.json`);
      if (!res.ok) return;
      const doc = (await res.json()) as FirebaseRoomDoc | null;
      if (!doc) return;

      const nextRoom = this.toRoomState(doc);
      this.room = nextRoom;
      this.syncDataChannels(nextRoom);
      this.emit({ type: 'room_update', room: nextRoom });
      this.emit({
        type: 'p2p_peers_changed',
        count: Math.max(p2pTransport.getOpenPeerCount(), Math.max(0, nextRoom.players.length - 1)),
      });

      if (nextRoom.started && !this.matchStartedEmitted) {
        this.matchStartedEmitted = true;
        this.emit({ type: 'match_started', room: nextRoom });
      }

      // Emit peer states from HTTP ONLY if direct WebRTC DataChannel hasn't updated this peer recently
      const nowPerf = performance.now();
      for (const p of nextRoom.players) {
        if (p.id === this.playerId) continue;
        const lastP2P = this.lastP2pPacketAt.get(p.id) ?? 0;
        if (nowPerf - lastP2P < 650) continue;

        const seq = typeof p.seq === 'number' ? p.seq : undefined;
        const prevSeq = this.lastPeerSeq.get(p.id) ?? 0;
        if (seq !== undefined && seq > 5 && seq < prevSeq) continue;
        if (seq !== undefined) this.lastPeerSeq.set(p.id, seq);

        this.emit({
          type: 'peer_state',
          playerId: p.id,
          x: p.x,
          y: p.y,
          vx: typeof p.vx === 'number' ? p.vx : undefined,
          vy: typeof p.vy === 'number' ? p.vy : undefined,
          seq,
          angle: p.angle,
          hp: p.hp,
          maxHp: p.maxHp,
          weapon: p.weapon || 'bone_cleaver',
          charSkin: p.charSkin,
          weaponSkin: p.weaponSkin,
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
          } else if (msg.type === 'quick_ping') {
            this.emit({
              type: 'peer_ping',
              name: String(msg.name || 'Squad'),
              team: (msg.team as Faction) || 'zombie',
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              text: String(msg.text || 'Swarm here!'),
            });
          } else if (msg.type === 'peer_sfx' && msg.sfxId) {
            this.emit({
              type: 'peer_sfx',
              playerId: entry.fromId,
              name: String(msg.name || 'Player'),
              team: (msg.team as Faction) || 'zombie',
              sfxId: msg.sfxId as MultiplayerSfxId,
              isKill: Boolean(msg.isKill),
            });
          } else if (msg.type === 'kill_event') {
            this.emit({
              type: 'kill_feed',
              item: {
                id: Date.now(),
                killerName: String(msg.killerName || 'Player'),
                killerTeam: (msg.killerTeam as Faction) || 'zombie',
                victimName: String(msg.victimName || 'Target'),
                weaponName: String(msg.weaponName || 'Weapon'),
              },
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
            msg.type === 'p2p_signal' &&
            msg.signal &&
            (!msg.targetId || msg.targetId === this.playerId)
          ) {
            void p2pTransport.handleSignal(entry.fromId, msg.signal as Record<string, unknown>);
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
    } finally {
      this.pollingInFlight = false;
    }
  }

  public send(payload: Record<string, unknown>): void {
    if (!this.room || !this.playerId) return;

    if (payload.type === 'player_state') {
      this.myLatestState = {
        name: this.myLatestState.name,
        team: (payload.team as Faction) || this.myLatestState.team,
        x: Number(payload.x) || this.myLatestState.x,
        y: Number(payload.y) || this.myLatestState.y,
      };
    }

    const enrichedPayload =
      payload.type === 'quick_ping'
        ? {
            ...payload,
            name: this.myLatestState.name,
            team: this.myLatestState.team,
            x: this.myLatestState.x,
            y: this.myLatestState.y,
          }
        : payload.type === 'peer_sfx'
          ? {
              ...payload,
              name: this.myLatestState.name,
              team: this.myLatestState.team,
            }
          : payload.type === 'kill_event'
            ? {
                ...payload,
                killerName: this.myLatestState.name,
                killerTeam: this.myLatestState.team,
              }
            : payload;

    const p2pPeers = p2pTransport.getOpenPeerCount();
    if (p2pPeers > 0) {
      p2pTransport.broadcastDirect({ ...enrichedPayload, playerId: this.playerId });
      if (this.room.code === 'OFFLINE') return;
      // When all peers are directly linked over WebRTC DataChannel, avoid hammering Firebase with high-frequency player_state
      if (
        enrichedPayload.type === 'player_state' &&
        p2pPeers >= Math.max(1, this.room.players.length - 1)
      ) {
        const now = Date.now();
        if (now - this.lastStatePush < 900) return;
      }
    }

    const code = this.room.code;
    const now = Date.now();

    if (enrichedPayload.type === 'player_state') {
      if (now - this.lastStatePush < 85) return;
      this.lastStatePush = now;
      void fetch(`${FIREBASE_DB_URL}/rooms/${code}/players/${this.playerId}.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          x: enrichedPayload.x,
          y: enrichedPayload.y,
          vx: enrichedPayload.vx ?? 0,
          vy: enrichedPayload.vy ?? 0,
          seq: enrichedPayload.seq ?? 0,
          angle: enrichedPayload.angle,
          hp: enrichedPayload.hp,
          maxHp: enrichedPayload.maxHp,
          weapon: enrichedPayload.weapon,
          charSkin: enrichedPayload.charSkin,
          weaponSkin: enrichedPayload.weaponSkin,
          kills: enrichedPayload.kills,
          level: enrichedPayload.level,
          alive: enrichedPayload.alive !== false,
          lastSeen: now,
        }),
      }).catch(() => {});
      return;
    }

    if (
      enrichedPayload.type === 'player_attack' ||
      enrichedPayload.type === 'quick_ping' ||
      enrichedPayload.type === 'peer_sfx' ||
      enrichedPayload.type === 'kill_event' ||
      enrichedPayload.type === 'pvp_hit' ||
      enrichedPayload.type === 'pvp_kill' ||
      enrichedPayload.type === 'pvp_killed' ||
      enrichedPayload.type === 'team_death' ||
      enrichedPayload.type === 'voice_signal'
    ) {
      if (enrichedPayload.type === 'team_death') {
        const zScore = Number(enrichedPayload.zombieScore) || 0;
        const hScore = Number(enrichedPayload.humanScore) || 0;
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
          payload: enrichedPayload,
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
    const cleanName = name.trim() || 'Survivor';
    this.myLatestState = { name: cleanName, team, x: 400, y: 400 };
    const code = genId(4);
    const member: RoomMemberInfo = {
      id: pid,
      name: cleanName,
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
        const cleanName = name.trim() || 'Survivor';
        this.myLatestState = { name: cleanName, team, x: 420, y: 420 };
        const member: RoomMemberInfo = {
          id: pid,
          name: cleanName,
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
        this.syncDataChannels(roomState);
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
    this.lastP2pPacketAt.clear();
    this.lastPeerSeq.clear();
    this.seenEventIds.clear();
    p2pTransport.disconnectAll();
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
