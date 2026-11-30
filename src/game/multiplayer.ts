import { p2pTransport } from './p2p';
import { Faction, HumanClassId, KillFeedItem, MapId } from './types';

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
      fromId: string;
      fromName: string;
      weapon: string;
      damage: number;
    }
  | {
      type: 'pvp_kill_credit';
      victimName: string;
      weaponName: string;
    }
  | {
      type: 'kill_feed';
      item: Omit<KillFeedItem, 'id'>;
      zombieScore: number;
      humanScore: number;
    }
  | {
      type: 'peer_ping';
      playerId: string;
      name: string;
      team: Faction;
      x: number;
      y: number;
      text: string;
    }
  | { type: 'wave_update'; wave: number }
  | { type: 'p2p_peers_changed'; count: number };

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(event: MultiplayerEvent) => void>();
  private myId: string | null = null;
  private currentRoom: RoomStateInfo | null = null;
  private pendingQueue: Array<Record<string, unknown>> = [];
  private reconnectTimer: number | null = null;

  constructor() {
    p2pTransport.setSignalSender((targetId, signal) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'p2p_signal', targetId, signal }));
      }
    });

    p2pTransport.onMessage(({ fromId, payload }) => {
      this.handleIncomingPayload({ ...payload, playerId: payload.playerId ?? fromId }, true);
    });

    p2pTransport.onPeerCountChange((count) => {
      this.emit({ type: 'p2p_peers_changed', count });
    });
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const isPackagedApk =
      window.location.hostname === 'appassets.androidplatform.net' ||
      window.location.protocol === 'file:';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = isPackagedApk
      ? 'wss://ais-pre-6vt75ntczj7itqzquy5bjy-234586332299.asia-southeast1.run.app/ws'
      : `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
        const next = this.pendingQueue.shift();
        if (next) ws.send(JSON.stringify(next));
      }
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.handleIncomingPayload(msg, false);
    };

    ws.onclose = () => {
      this.ws = null;
      this.emit({ type: 'disconnected' });
      if (this.currentRoom && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 1800);
      }
    };
  }

  private handleIncomingPayload(msg: Record<string, unknown>, fromP2P: boolean): void {
    const type = String(msg.type || '');
    if (type === 'welcome') {
      this.myId = String(msg.playerId || '');
      this.emit({ type: 'connected', playerId: this.myId });
    } else if (type === 'error') {
      this.emit({ type: 'error', message: String(msg.message || 'Connection error') });
    } else if (type === 'joined_room') {
      this.myId = String(msg.playerId || this.myId || '');
      this.currentRoom = msg.room as RoomStateInfo;
      this.syncP2PMesh(this.currentRoom);
      this.emit({
        type: 'joined_room',
        playerId: this.myId,
        room: this.currentRoom,
      });
    } else if (type === 'room_update') {
      this.currentRoom = msg.room as RoomStateInfo;
      this.syncP2PMesh(this.currentRoom);
      this.emit({ type: 'room_update', room: this.currentRoom });
    } else if (type === 'match_started') {
      this.currentRoom = msg.room as RoomStateInfo;
      this.emit({ type: 'match_started', room: this.currentRoom });
    } else if (type === 'p2p_signal') {
      void p2pTransport.handleSignal(
        String(msg.fromId || ''),
        (msg.signal || {}) as Record<string, unknown>
      );
    } else if (type === 'peer_state' || (fromP2P && type === 'player_state')) {
      this.emit({
        type: 'peer_state',
        playerId: String(msg.playerId),
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        angle: Number(msg.angle) || 0,
        hp: Number(msg.hp) || 0,
        maxHp: Number(msg.maxHp) || 100,
        weapon: String(msg.weapon || 'bone_cleaver'),
        team: msg.team === 'human' ? 'human' : 'zombie',
        humanClass: String(msg.humanClass || 'scout'),
        level: Number(msg.level) || 1,
        kills: Number(msg.kills) || 0,
        alive: Boolean(msg.alive ?? (Number(msg.hp) || 100) > 0),
      });
    } else if (type === 'peer_attack' || (fromP2P && type === 'player_attack')) {
      this.emit({
        type: 'peer_attack',
        playerId: String(msg.playerId),
        team: msg.team === 'human' ? 'human' : 'zombie',
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        angle: Number(msg.angle) || 0,
        weapon: String(msg.weapon || 'bone_cleaver'),
      });
    } else if (type === 'take_pvp_damage') {
      this.emit({
        type: 'take_pvp_damage',
        fromId: String(msg.fromId || ''),
        fromName: String(msg.fromName || 'Rival'),
        weapon: String(msg.weapon || ''),
        damage: Number(msg.damage) || 10,
      });
    } else if (type === 'pvp_kill_credit') {
      this.emit({
        type: 'pvp_kill_credit',
        victimName: String(msg.victimName || 'Rival'),
        weaponName: String(msg.weaponName || 'Weapon'),
      });
    } else if (type === 'kill_feed') {
      this.emit({
        type: 'kill_feed',
        item: {
          killerName: String(msg.killerName || 'Player'),
          killerTeam: msg.killerTeam === 'human' ? 'human' : 'zombie',
          victimName: String(msg.victimName || 'Target'),
          weaponName: String(msg.weaponName || 'Weapon'),
        },
        zombieScore: Number(msg.zombieScore) || 0,
        humanScore: Number(msg.humanScore) || 0,
      });
    } else if (type === 'peer_ping') {
      this.emit({
        type: 'peer_ping',
        playerId: String(msg.playerId || ''),
        name: String(msg.name || ''),
        team: msg.team === 'human' ? 'human' : 'zombie',
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        text: String(msg.text || 'Swarm here!'),
      });
    } else if (type === 'wave_update') {
      this.emit({ type: 'wave_update', wave: Number(msg.wave) || 1 });
    }
  }

  private syncP2PMesh(room: RoomStateInfo): void {
    if (!this.myId) return;
    for (const p of room.players) {
      if (p.id === this.myId) continue;
      // Deterministic initiator avoids glare
      if (this.myId < p.id) {
        void p2pTransport.connectToPeer(p.id, true);
      }
    }
  }

  public subscribe(fn: (event: MultiplayerEvent) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(event: MultiplayerEvent): void {
    for (const fn of this.listeners) {
      fn(event);
    }
  }

  public send(payload: Record<string, unknown>): void {
    const type = String(payload.type || '');
    // Prefer direct P2P DataChannel for high-frequency state & attack frames when connected
    if ((type === 'player_state' || type === 'player_attack') && p2pTransport.getOpenPeerCount() > 0) {
      const sentDirect = p2pTransport.broadcastDirect({
        ...payload,
        playerId: this.myId || 'p2p_peer',
      });
      if (sentDirect && !this.ws) return;
      // When in a server room with mixed/WebSocket peers, only skip WS if ALL peers are P2P open
      if (
        sentDirect &&
        this.currentRoom &&
        p2pTransport.getOpenPeerCount() >= Math.max(1, this.currentRoom.players.length - 1)
      ) {
        return;
      }
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }
    this.connect();
    if (this.pendingQueue.length < 20) {
      this.pendingQueue.push(payload);
    }
  }

  public createRoom(
    name: string,
    team: Faction,
    humanClass: HumanClassId,
    mapId: MapId,
    noBots: boolean,
    isPublic = true
  ): void {
    this.send({ type: 'create_room', name, team, humanClass, mapId, noBots, isPublic });
  }

  public quickMatch(
    name: string,
    team: Faction,
    humanClass: HumanClassId,
    mapId: MapId,
    noBots: boolean
  ): void {
    this.send({ type: 'quick_match', name, team, humanClass, mapId, noBots });
  }

  public joinRoom(code: string, name: string, team: Faction, humanClass: HumanClassId): void {
    this.send({ type: 'join_room', code, name, team, humanClass });
  }

  public selectTeam(team: Faction, humanClass: HumanClassId): void {
    this.send({ type: 'select_team', team, humanClass });
  }

  public updateRoomSettings(settings: { mapId?: MapId; noBots?: boolean }): void {
    this.send({ type: 'update_room_settings', ...settings });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public leaveRoom(): void {
    this.currentRoom = null;
    p2pTransport.disconnectAll();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room' }));
    }
  }

  public getMyId(): string | null {
    return this.myId;
  }

  public getRoom(): RoomStateInfo | null {
    return this.currentRoom;
  }
}

export const multiplayerClient = new MultiplayerClient();
