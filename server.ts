import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Faction = 'zombie' | 'human';
type MapId =
  | 'overgrown_grassland'
  | 'scorched_desert'
  | 'plague_swamp'
  | 'cursed_graveyard'
  | 'frostbite_tundra'
  | 'ashen_wasteland';

const VALID_MAPS = new Set<MapId>([
  'overgrown_grassland',
  'scorched_desert',
  'plague_swamp',
  'cursed_graveyard',
  'frostbite_tundra',
  'ashen_wasteland',
]);

interface RoomPlayer {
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
  ws: WebSocket;
}

interface Room {
  code: string;
  isPublic: boolean;
  hostId: string;
  started: boolean;
  mapId: MapId;
  noBots: boolean;
  wave: number;
  zombieScore: number;
  humanScore: number;
  players: Map<string, RoomPlayer>;
}

const rooms = new Map<string, Room>();

function normalizeMapId(raw: unknown): MapId {
  const val = String(raw || 'overgrown_grassland') as MapId;
  return VALID_MAPS.has(val) ? val : 'overgrown_grassland';
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `Z${Math.floor(100 + Math.random() * 899)}`;
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    isPublic: room.isPublic,
    hostId: room.hostId,
    started: room.started,
    mapId: room.mapId,
    noBots: room.noBots,
    wave: room.wave,
    zombieScore: room.zombieScore,
    humanScore: room.humanScore,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      humanClass: p.humanClass,
      x: p.x,
      y: p.y,
      angle: p.angle,
      hp: p.hp,
      maxHp: p.maxHp,
      weapon: p.weapon,
      kills: p.kills,
      score: p.score,
      level: p.level,
      alive: p.alive,
    })),
  };
}

function broadcast(room: Room, payload: unknown, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(msg);
    }
  }
}

function sendTo(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  let nextPlayerSeq = 1;

  wss.on('connection', (ws) => {
    const playerId = `p_${nextPlayerSeq++}_${Math.random().toString(36).slice(2, 6)}`;
    let currentRoomCode: string | null = null;

    sendTo(ws, { type: 'welcome', playerId });

    const leaveCurrentRoom = () => {
      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      currentRoomCode = null;
      if (!room) return;

      room.players.delete(playerId);
      if (room.players.size === 0) {
        rooms.delete(room.code);
        return;
      }
      if (room.hostId === playerId) {
        const nextHost = room.players.values().next().value;
        if (nextHost) room.hostId = nextHost.id;
      }
      broadcast(room, { type: 'room_update', room: serializeRoom(room) });
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'create_room' || type === 'quick_match' || type === 'join_room') {
        leaveCurrentRoom();

        const rawName = String(msg.name || 'Survivor').trim().slice(0, 16) || 'Survivor';
        const team: Faction = msg.team === 'human' ? 'human' : 'zombie';
        const humanClass = String(msg.humanClass || 'scout');
        const mapId = normalizeMapId(msg.mapId);
        const noBots = Boolean(msg.noBots);
        let targetRoom: Room | undefined;

        if (type === 'join_room') {
          const code = String(msg.code || '').trim().toUpperCase();
          targetRoom = rooms.get(code);
          if (!targetRoom) {
            sendTo(ws, { type: 'error', message: `Room "${code}" not found.` });
            return;
          }
          if (targetRoom.players.size >= 8) {
            sendTo(ws, { type: 'error', message: 'Room is full (8/8 players).' });
            return;
          }
        } else if (type === 'quick_match') {
          for (const candidate of rooms.values()) {
            if (candidate.isPublic && candidate.players.size < 8) {
              targetRoom = candidate;
              break;
            }
          }
          if (!targetRoom) {
            const code = generateRoomCode();
            targetRoom = {
              code,
              isPublic: true,
              hostId: playerId,
              started: false,
              mapId,
              noBots,
              wave: 1,
              zombieScore: 0,
              humanScore: 0,
              players: new Map(),
            };
            rooms.set(code, targetRoom);
          }
        } else {
          const code = generateRoomCode();
          targetRoom = {
            code,
            isPublic: Boolean(msg.isPublic ?? true),
            hostId: playerId,
            started: false,
            mapId,
            noBots,
            wave: 1,
            zombieScore: 0,
            humanScore: 0,
            players: new Map(),
          };
          rooms.set(code, targetRoom);
        }

        const spawnX = team === 'zombie' ? 760 + (Math.random() - 0.5) * 140 : 1640 + (Math.random() - 0.5) * 140;
        const spawnY = 850 + (Math.random() - 0.5) * 160;

        const player: RoomPlayer = {
          id: playerId,
          name: rawName,
          team,
          humanClass,
          x: spawnX,
          y: spawnY,
          angle: 0,
          hp: team === 'zombie' ? 135 : 115,
          maxHp: team === 'zombie' ? 135 : 115,
          weapon: team === 'zombie' ? 'bone_cleaver' : 'tactical_smg',
          kills: 0,
          score: 0,
          level: 1,
          alive: true,
          ws,
        };

        targetRoom.players.set(playerId, player);
        currentRoomCode = targetRoom.code;

        sendTo(ws, {
          type: 'joined_room',
          playerId,
          room: serializeRoom(targetRoom),
        });
        broadcast(targetRoom, { type: 'room_update', room: serializeRoom(targetRoom) }, playerId);
        return;
      }

      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;
      const me = room.players.get(playerId);
      if (!me) return;

      if (type === 'leave_room') {
        leaveCurrentRoom();
        return;
      }

      if (type === 'select_team') {
        me.team = msg.team === 'human' ? 'human' : 'zombie';
        if (typeof msg.humanClass === 'string') me.humanClass = msg.humanClass;
        me.weapon = me.team === 'zombie' ? 'bone_cleaver' : 'tactical_smg';
        broadcast(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }

      if (type === 'update_room_settings' && room.hostId === playerId) {
        if (msg.mapId !== undefined) room.mapId = normalizeMapId(msg.mapId);
        if (msg.noBots !== undefined) room.noBots = Boolean(msg.noBots);
        broadcast(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }

      if (type === 'start_match') {
        if (room.hostId !== playerId) return;
        room.started = true;
        room.wave = 1;
        room.zombieScore = 0;
        room.humanScore = 0;
        broadcast(room, { type: 'match_started', room: serializeRoom(room) });
        return;
      }

      // Direct WebRTC P2P signaling relay
      if (type === 'p2p_signal' || type === 'voice_signal') {
        const targetId = String(msg.targetId || '');
        if (targetId) {
          const target = room.players.get(targetId);
          if (target && target.ws.readyState === WebSocket.OPEN) {
            sendTo(target.ws, {
              type,
              fromId: playerId,
              signal: msg.signal,
            });
          }
        } else {
          broadcast(
            room,
            {
              type,
              fromId: playerId,
              signal: msg.signal,
            },
            playerId
          );
        }
        return;
      }

      if (type === 'player_state') {
        me.x = Number(msg.x) || me.x;
        me.y = Number(msg.y) || me.y;
        me.angle = Number(msg.angle) || 0;
        me.hp = Math.max(0, Number(msg.hp) || 0);
        me.maxHp = Math.max(1, Number(msg.maxHp) || 100);
        me.weapon = String(msg.weapon || me.weapon);
        me.level = Math.max(1, Number(msg.level) || 1);
        me.kills = Math.max(0, Number(msg.kills) || 0);
        me.score = Math.max(0, Number(msg.score) || 0);
        me.alive = me.hp > 0;
        if (msg.team === 'zombie' || msg.team === 'human') {
          me.team = msg.team;
        }

        broadcast(
          room,
          {
            type: 'peer_state',
            playerId,
            x: me.x,
            y: me.y,
            angle: me.angle,
            hp: me.hp,
            maxHp: me.maxHp,
            weapon: me.weapon,
            team: me.team,
            humanClass: me.humanClass,
            level: me.level,
            kills: me.kills,
            alive: me.alive,
          },
          playerId
        );
        return;
      }

      if (type === 'player_attack') {
        broadcast(
          room,
          {
            type: 'peer_attack',
            playerId,
            team: me.team,
            x: Number(msg.x) || me.x,
            y: Number(msg.y) || me.y,
            angle: Number(msg.angle) || me.angle,
            weapon: String(msg.weapon || me.weapon),
          },
          playerId
        );
        return;
      }

      if (type === 'pvp_hit') {
        const targetId = String(msg.targetId || '');
        const dmg = Math.min(200, Math.max(1, Number(msg.damage) || 10));
        const target = room.players.get(targetId);
        if (!target || target.team === me.team) return;
        sendTo(target.ws, {
          type: 'take_pvp_damage',
          fromId: playerId,
          fromName: me.name,
          weapon: String(msg.weapon || me.weapon),
          damage: dmg,
        });
        return;
      }

      if (type === 'pvp_killed') {
        const killerId = String(msg.killerId || '');
        const weaponName = String(msg.weaponName || 'Weapon').slice(0, 24);
        const killer = room.players.get(killerId);
        if (killer && killer.id !== playerId) {
          killer.kills += 1;
          killer.score += 100;
          if (killer.team === 'zombie') room.zombieScore += 1;
          else room.humanScore += 1;

          sendTo(killer.ws, {
            type: 'pvp_kill_credit',
            victimName: me.name,
            weaponName,
          });

          broadcast(room, {
            type: 'kill_feed',
            killerName: killer.name,
            killerTeam: killer.team,
            victimName: me.name,
            weaponName,
            zombieScore: room.zombieScore,
            humanScore: room.humanScore,
          });
        }
        return;
      }

      if (type === 'team_death') {
        const victimTeam: Faction = msg.victimTeam === 'human' ? 'human' : 'zombie';
        const zScore = Number(msg.zombieScore) || 0;
        const hScore = Number(msg.humanScore) || 0;
        room.zombieScore = Math.max(room.zombieScore, zScore);
        room.humanScore = Math.max(room.humanScore, hScore);
        broadcast(
          room,
          {
            type: 'team_death',
            victimTeam,
            victimName: String(msg.victimName || me.name).slice(0, 20),
            killerName: msg.killerName ? String(msg.killerName).slice(0, 20) : undefined,
            weaponName: msg.weaponName ? String(msg.weaponName).slice(0, 24) : undefined,
            zombieScore: room.zombieScore,
            humanScore: room.humanScore,
          },
          playerId
        );
        return;
      }

      if (type === 'kill_event') {
        const victimName = String(msg.victimName || 'Target').slice(0, 20);
        const weaponName = String(msg.weaponName || 'Weapon').slice(0, 24);
        if (me.team === 'zombie') room.zombieScore += 1;
        else room.humanScore += 1;
        broadcast(room, {
          type: 'kill_feed',
          killerName: me.name,
          killerTeam: me.team,
          victimName,
          weaponName,
          zombieScore: room.zombieScore,
          humanScore: room.humanScore,
        });
        return;
      }

      if (type === 'quick_ping') {
        const text = String(msg.text || 'Swarm here!').slice(0, 32);
        broadcast(room, {
          type: 'peer_ping',
          playerId,
          name: me.name,
          team: me.team,
          x: me.x,
          y: me.y,
          text,
        });
        return;
      }

      if (type === 'wave_sync' && room.hostId === playerId) {
        room.wave = Math.max(1, Number(msg.wave) || room.wave);
        broadcast(
          room,
          {
            type: 'wave_update',
            wave: room.wave,
          },
          playerId
        );
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`Dead Reign server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
