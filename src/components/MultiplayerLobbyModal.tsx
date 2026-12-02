import React, { useEffect, useRef, useState } from 'react';
import { HUMAN_CLASSES, MAP_LIST } from '../game/data';
import { multiplayerClient, RoomMemberInfo, RoomStateInfo } from '../game/multiplayer';
import { BleDeviceSummary, p2pTransport } from '../game/p2p';
import { socialStore } from '../game/social';
import { voiceChat } from '../game/voiceChat';
import { Faction, HumanClassId, MapId } from '../game/types';
import { MiniMapPreview } from './MiniMapPreview';
import { IconMic, IconMicOff } from './TacticalIcons';

interface MultiplayerLobbyModalProps {
  initialFaction: Faction;
  initialHumanClass: HumanClassId;
  initialMapId: MapId;
  initialNoBots: boolean;
  autoJoinCode?: string | null;
  onFactionChange: (faction: Faction) => void;
  onHumanClassChange: (humanClass: HumanClassId) => void;
  onMapChange: (mapId: MapId) => void;
  onNoBotsChange: (noBots: boolean) => void;
  onLaunchDirectP2P: (options: {
    faction: Faction;
    humanClass: HumanClassId;
    mapId: MapId;
    noBots: boolean;
  }) => void;
  onClose: () => void;
}

const HUMAN_CLASS_LIST = Object.values(HUMAN_CLASSES);

function getDefaultName(): string {
  const accName = socialStore.getAccount().name;
  if (accName) return accName;
  try {
    const saved = localStorage.getItem('dead_reign_nick');
    if (saved && saved.trim()) return saved.trim().slice(0, 16);
  } catch {
    // ignore
  }
  return `Hunter${Math.floor(100 + Math.random() * 899)}`;
}

interface SquadPreviewCanvasProps {
  players: RoomMemberInfo[];
  myId: string | null;
}

const SquadPreviewCanvas: React.FC<SquadPreviewCanvasProps> = ({ players, myId }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playersRef = useRef(players);
  playersRef.current = players;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(260, Math.round(rect.width || 560));
      const h = 112;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      return { w, h, dpr };
    };

    let dims = resize();
    const ro = new ResizeObserver(() => {
      dims = resize();
    });
    ro.observe(canvas);

    let raf = 0;
    const draw = (now: number) => {
      const { w, h, dpr } = dims;
      const t = now * 0.0022;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#070b09';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 24; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      const list = playersRef.current.slice(0, 8);
      const spacing = Math.min(110, Math.max(68, w / Math.max(1, list.length)));
      const startX = w / 2 - ((list.length - 1) * spacing) / 2;

      list.forEach((p, idx) => {
        const cx = startX + idx * spacing;
        const cy = 50 + Math.sin(t * 1.4 + idx * 1.1) * 2.5;
        const isZombie = p.team === 'zombie';
        const isMe = p.id === myId;
        const accent = isZombie ? '#34d399' : '#38bdf8';
        const fill = isZombie ? '#10b981' : '#0284c7';

        if (isMe) {
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, 22, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 16, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(t + idx) * 0.14);
        ctx.fillStyle = fill;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-10, -14, 20, 28, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (isZombie) {
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(4, -3, 2, 0, Math.PI * 2);
          ctx.arc(4, 3, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(3, -5, 4, 10);
        }
        ctx.restore();

        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isMe ? '#fde68a' : '#e2e8f0';
        ctx.fillText(p.name.slice(0, 10), cx, 96);
      });

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [myId]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[112px] rounded-xl border border-white/10 bg-[#070b09]"
    />
  );
};

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  initialFaction,
  initialHumanClass,
  initialMapId,
  initialNoBots,
  autoJoinCode,
  onFactionChange,
  onHumanClassChange,
  onMapChange,
  onNoBotsChange,
  onLaunchDirectP2P,
  onClose,
}) => {
  const [nickname, setNickname] = useState<string>(getDefaultName);
  const [joinCode, setJoinCode] = useState<string>(() => {
    if (autoJoinCode) return autoJoinCode.trim().toUpperCase().slice(0, 6);
    if (typeof window === 'undefined') return '';
    const roomParam = new URLSearchParams(window.location.search).get('room');
    return roomParam ? roomParam.trim().toUpperCase().slice(0, 6) : '';
  });
  const [room, setRoom] = useState<RoomStateInfo | null>(() => multiplayerClient.getRoom());
  const [myId, setMyId] = useState<string | null>(() => multiplayerClient.getMyId());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [p2pCount, setP2pCount] = useState<number>(() => p2pTransport.getOpenPeerCount());

  const [showP2PTools, setShowP2PTools] = useState<boolean>(false);
  const [directOfferOut, setDirectOfferOut] = useState<string>('');
  const [directCodeIn, setDirectCodeIn] = useState<string>('');
  const [directStatus, setDirectStatus] = useState<string | null>(null);
  const [bleInfo, setBleInfo] = useState<BleDeviceSummary>(() => p2pTransport.getBleState());
  const [voice, setVoice] = useState(() => voiceChat.getSnapshot());

  useEffect(() => {
    multiplayerClient.connect();
    voiceChat.bindMultiplayer();
    const unsubVoice = voiceChat.subscribe(() => setVoice(voiceChat.getSnapshot()));
    const unsub = multiplayerClient.subscribe((ev) => {
      if (ev.type === 'connected') {
        setConnected(true);
        setMyId(ev.playerId);
      } else if (ev.type === 'disconnected') {
        setConnected(false);
      } else if (ev.type === 'error') {
        setErrorMsg(ev.message);
      } else if (ev.type === 'joined_room') {
        setErrorMsg(null);
        setMyId(ev.playerId);
        setRoom(ev.room);
        void socialStore.syncPresence({ roomCode: ev.room.code });
      } else if (ev.type === 'room_update') {
        setRoom(ev.room);
      } else if (ev.type === 'p2p_peers_changed') {
        setP2pCount(ev.count);
      }
    });
    return () => {
      unsubVoice();
      unsub();
    };
  }, []);

  useEffect(() => {
    if (autoJoinCode && autoJoinCode.trim().length >= 3 && !room) {
      const clean = autoJoinCode.trim().toUpperCase().slice(0, 6);
      setJoinCode(clean);
      multiplayerClient.joinRoom(clean, getDefaultName(), initialFaction, initialHumanClass);
    }
  }, [autoJoinCode, initialFaction, initialHumanClass, room]);

  const persistName = (name: string) => {
    const cleaned = name.trim().slice(0, 16) || 'Survivor';
    try {
      localStorage.setItem('dead_reign_nick', cleaned);
    } catch {
      // ignore
    }
    void socialStore.updateProfile({ name: cleaned });
    return cleaned;
  };

  const handleQuickMatch = () => {
    setErrorMsg(null);
    multiplayerClient.quickMatch(
      persistName(nickname),
      initialFaction,
      initialHumanClass,
      initialMapId,
      initialNoBots
    );
  };

  const handleCreateRoom = () => {
    setErrorMsg(null);
    multiplayerClient.createRoom(
      persistName(nickname),
      initialFaction,
      initialHumanClass,
      initialMapId,
      initialNoBots,
      true
    );
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase();
    if (cleanCode.length < 3) {
      setErrorMsg('Enter a valid 4-character room code.');
      return;
    }
    setErrorMsg(null);
    multiplayerClient.joinRoom(cleanCode, persistName(nickname), initialFaction, initialHumanClass);
  };

  const handleSwitchTeam = (nextTeam: Faction) => {
    onFactionChange(nextTeam);
    if (room) {
      multiplayerClient.selectTeam(nextTeam, initialHumanClass);
    }
  };

  const handleSwitchHumanClass = (nextClass: HumanClassId) => {
    onHumanClassChange(nextClass);
    if (room && initialFaction === 'human') {
      multiplayerClient.selectTeam('human', nextClass);
    }
  };

  const handleMapSelect = (nextMap: MapId) => {
    onMapChange(nextMap);
    if (room && myId === room.hostId) {
      multiplayerClient.updateRoomSettings({ mapId: nextMap });
    }
  };

  const handleSelectMode = (nextNoBots: boolean) => {
    onNoBotsChange(nextNoBots);
    if (room && myId === room.hostId) {
      multiplayerClient.updateRoomSettings({ noBots: nextNoBots });
    }
  };

  const handleCopyInviteLink = () => {
    if (!room || typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleLeaveRoom = () => {
    voiceChat.stop();
    multiplayerClient.leaveRoom();
    setRoom(null);
    void socialStore.syncPresence({ roomCode: null });
  };

  const handleCreateDirectOffer = async () => {
    try {
      setDirectStatus('Generating WebRTC P2P offer...');
      const code = await p2pTransport.createDirectOfferCode();
      setDirectOfferOut(code);
      setDirectStatus('Offer ready! Share this code with your friend and paste their Answer.');
    } catch (err) {
      setDirectStatus(err instanceof Error ? err.message : 'Failed to create P2P offer.');
    }
  };

  const handleAcceptDirectOffer = async () => {
    try {
      setDirectStatus('Accepting offer and generating answer...');
      const answer = await p2pTransport.acceptDirectOfferCode(directCodeIn);
      setDirectOfferOut(answer);
      setDirectCodeIn('');
      setDirectStatus('Answer generated! Send it back to the host to link P2P.');
    } catch {
      setDirectStatus('Invalid Offer code. Copy the full text from the host.');
    }
  };

  const handleFinalizeDirectAnswer = async () => {
    try {
      await p2pTransport.finalizeDirectAnswerCode(directCodeIn);
      setDirectCodeIn('');
      setDirectStatus('Direct WebRTC P2P link established!');
    } catch {
      setDirectStatus('Invalid Answer code.');
    }
  };

  const handleBleScan = async () => {
    const res = await p2pTransport.scanBluetoothDevice();
    setBleInfo(res);
  };

  const isHost = Boolean(room && myId && room.hostId === myId);
  const activeMapId = room ? room.mapId : initialMapId;
  const activeNoBots = room ? room.noBots : initialNoBots;
  const zombiePlayers = room ? room.players.filter((p) => p.team === 'zombie') : [];
  const humanPlayers = room ? room.players.filter((p) => p.team === 'human') : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl bg-[#090e0b] border border-white/12 text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
              Multiplayer &amp; P2P Arena
            </h2>
            <p className="text-xs text-slate-400 font-mono-num">
              {connected ? 'Signaling Ready' : 'Connecting...'} · Direct P2P Links: {p2pCount}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (room) handleLeaveRoom();
              onClose();
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Back
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/45 px-4 py-2.5 text-xs text-rose-200 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Side & Class Selector */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">Choose Your Side</label>
              {!room && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Callsign</span>
                  <input
                    type="text"
                    maxLength={16}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Player Name"
                    className="min-h-[40px] w-40 px-3 rounded-lg bg-[#101714] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSwitchTeam('zombie')}
                className={`min-h-[54px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  initialFaction === 'zombie'
                    ? 'bg-emerald-950/65 border-emerald-400/75 text-emerald-100'
                    : 'bg-[#101714] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-xl font-bold tracking-wide">Team Zombie</div>
                <div className="text-xs text-slate-400">Cleaver, Guns &amp; Mutations</div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchTeam('human')}
                className={`min-h-[54px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  initialFaction === 'human'
                    ? 'bg-sky-950/65 border-sky-400/75 text-sky-100'
                    : 'bg-[#101714] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-xl font-bold tracking-wide">Team Human</div>
                <div className="text-xs text-slate-400">6 Classes &amp; Firearms</div>
              </button>
            </div>

            {initialFaction === 'human' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {HUMAN_CLASS_LIST.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => handleSwitchHumanClass(cls.id)}
                    className={`min-h-[46px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      initialHumanClass === cls.id
                        ? 'bg-sky-900/50 border-sky-400 text-white'
                        : 'bg-[#101714] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{cls.name}</div>
                    <div className="text-[11px] text-slate-400 truncate font-mono-num">
                      {cls.maxHp} HP
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Match Rules: Mode + Map */}
          <div className="space-y-3 pt-4 border-t border-white/8">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Match Mode &amp; Map {room && !isHost ? '(Host Controlled)' : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={Boolean(room && !isHost)}
                onClick={() => handleSelectMode(false)}
                className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  !activeNoBots
                    ? 'bg-emerald-950/60 border-emerald-400/75 text-emerald-100'
                    : 'bg-[#101714] border-white/10 text-slate-300 hover:border-white/25'
                } ${room && !isHost ? 'opacity-65 cursor-not-allowed' : ''}`}
              >
                <div className="text-xs font-bold tracking-wide">Co-op Horde + Bosses</div>
                <div className="text-[11px] text-slate-400">
                  Team aura (+12% RoF, +2 HP/s) · Waves &amp; Arena Events
                </div>
              </button>

              <button
                type="button"
                disabled={Boolean(room && !isHost)}
                onClick={() => handleSelectMode(true)}
                className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  activeNoBots
                    ? 'bg-rose-950/65 border-rose-400/75 text-rose-100'
                    : 'bg-[#101714] border-white/10 text-slate-300 hover:border-white/25'
                } ${room && !isHost ? 'opacity-65 cursor-not-allowed' : ''}`}
              >
                <div className="text-xs font-bold tracking-wide">Pure PvP · 20 Deaths</div>
                <div className="text-[11px] text-slate-400">
                  Zero AI bots · First team to 20 eliminations wins
                </div>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MAP_LIST.map((m) => (
                <div
                  key={m.id}
                  className={room && !isHost ? 'opacity-70 pointer-events-none' : ''}
                >
                  <MiniMapPreview
                    map={m}
                    selected={activeMapId === m.id}
                    onSelect={() => {
                      if (room && !isHost) return;
                      handleMapSelect(m.id);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {!room ? (
            <div className="space-y-4 pt-4 border-t border-white/8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleQuickMatch}
                  className="min-h-[48px] px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05140d] font-display font-bold text-xl tracking-wide transition-colors cursor-pointer"
                >
                  Quick Match
                </button>
                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="min-h-[48px] px-5 py-3 rounded-lg bg-[#101714] hover:bg-[#17211d] border border-white/15 text-slate-100 font-display font-bold text-xl tracking-wide transition-colors cursor-pointer"
                >
                  Create P2P Room
                </button>
              </div>

              <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter Room Code (e.g. X7K2)"
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#101714] border border-white/15 font-mono-num text-sm uppercase tracking-widest text-slate-100 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#120d04] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Join Code
                </button>
              </form>

              {/* Serverless Direct P2P + Web Bluetooth (BLE) Section */}
              <div className="pt-4 border-t border-white/8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-sky-300">
                      Direct Serverless P2P &amp; Bluetooth (BLE)
                    </div>
                    <div className="text-xs text-slate-400">
                      Pair WebRTC peer-to-peer directly or link a BLE gamepad / nearby device.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowP2PTools((prev) => !prev)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#101714] hover:bg-[#17211d] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {showP2PTools ? 'Hide Tools' : 'Open P2P / BLE'}
                  </button>
                </div>

                {showP2PTools && (
                  <div className="space-y-3 pt-2 border-t border-white/8">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#101714] rounded-xl p-3 border border-white/10">
                      <div className="text-xs">
                        <div className="font-semibold text-slate-200">
                          Bluetooth (BLE) Device Link
                        </div>
                        <div className="text-xs text-slate-400">
                          {bleInfo.connected
                            ? `Paired: ${bleInfo.deviceName}${bleInfo.batteryLevel !== null ? ` · Battery ${bleInfo.batteryLevel}%` : ''}`
                            : bleInfo.error ||
                              (bleInfo.supported
                                ? 'Ready to scan nearby BLE controllers/devices.'
                                : 'Web Bluetooth unavailable in this browser.')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleBleScan}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#041019] text-xs font-bold cursor-pointer"
                      >
                        Scan BLE Device
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCreateDirectOffer}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 text-xs font-semibold cursor-pointer"
                        >
                          1. Create P2P Offer
                        </button>
                        <button
                          type="button"
                          onClick={handleAcceptDirectOffer}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-950/70 border border-amber-400/50 text-amber-200 text-xs font-semibold cursor-pointer"
                        >
                          2. Accept Offer &rarr; Answer
                        </button>
                        <button
                          type="button"
                          onClick={handleFinalizeDirectAnswer}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-sky-950/70 border border-sky-400/50 text-sky-200 text-xs font-semibold cursor-pointer"
                        >
                          3. Connect Answer
                        </button>
                      </div>

                      {directStatus && (
                        <div className="text-xs text-emerald-300 font-medium">
                          {directStatus}
                        </div>
                      )}

                      {directOfferOut && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            readOnly
                            value={directOfferOut}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#101714] border border-white/15 font-mono-num text-xs text-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(directOfferOut)}
                            className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-xs text-slate-200 cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      )}

                      <input
                        type="text"
                        value={directCodeIn}
                        onChange={(e) => setDirectCodeIn(e.target.value)}
                        placeholder="Paste peer Offer or Answer code here..."
                        className="w-full px-3 py-2 rounded-lg bg-[#101714] border border-white/15 font-mono-num text-xs text-slate-200"
                      />

                      {p2pCount > 0 && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#101714] border border-white/10 px-3 py-2.5">
                            <div className="text-xs">
                              <span className="font-semibold text-emerald-300">Free Voice Chat</span>
                              <span className="text-slate-400 ml-2 font-mono-num">
                                {voice.active
                                  ? voice.muted
                                    ? 'Muted'
                                    : voice.localSpeaking
                                      ? 'Speaking...'
                                      : `Live (${voice.connectedPeers} audio)`
                                  : 'Off'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {!voice.active ? (
                                <button
                                  type="button"
                                  disabled={!voice.supported || voice.connecting}
                                  onClick={() => void voiceChat.start()}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04120b] text-xs font-bold cursor-pointer flex items-center gap-1.5"
                                >
                                  <IconMic className="w-3.5 h-3.5" />
                                  <span>{voice.connecting ? 'Connecting...' : 'Join Voice'}</span>
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => voiceChat.toggleMute()}
                                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer flex items-center gap-1.5"
                                  >
                                    {voice.muted ? (
                                      <IconMicOff className="w-3.5 h-3.5 text-rose-300" />
                                    ) : (
                                      <IconMic className="w-3.5 h-3.5" />
                                    )}
                                    <span>{voice.muted ? 'Unmute' : 'Mute'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => voiceChat.stop()}
                                    className="px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/45 text-xs font-semibold text-rose-200 cursor-pointer"
                                  >
                                    Leave
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          {voice.error && (
                            <div className="text-xs text-rose-300 font-medium">{voice.error}</div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchDirectP2P({
                                faction: initialFaction,
                                humanClass: initialHumanClass,
                                mapId: initialMapId,
                                noBots: initialNoBots,
                              })
                            }
                            className="w-full min-h-[46px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05140d] font-display font-bold text-xl tracking-wide cursor-pointer"
                          >
                            Start Direct P2P Match ({p2pCount} Peer Connected)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-4 border-t border-white/8">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101714] border border-white/10 px-4 py-3">
                <div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    Room Code · {activeNoBots ? 'Pure PvP (20 Deaths)' : 'Co-op Horde'}
                  </div>
                  <div className="font-mono-num text-3xl font-bold tracking-[0.2em] text-emerald-300">
                    {room.code}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-xs font-semibold text-emerald-200 cursor-pointer"
                  >
                    {copiedLink ? 'Link Copied!' : 'Copy Invite Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(room.code)}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Copy Code
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveRoom}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-xs font-medium text-rose-200 cursor-pointer"
                  >
                    Leave
                  </button>
                </div>
              </div>

              {/* HiDPI Live Squad Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Squad Preview</span>
                  <span className="font-mono-num">{room.players.length}/8 Players</span>
                </div>
                <SquadPreviewCanvas players={room.players} myId={myId} />
              </div>

              {/* Roster Split */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0e1913] border border-emerald-500/25 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-300 mb-2">
                    <span>Team Zombie</span>
                    <span className="font-mono-num">{zombiePlayers.length}</span>
                  </div>
                  <div className="space-y-1">
                    {zombiePlayers.length === 0 ? (
                      <div className="text-xs text-slate-500 py-2">No zombies in lobby</div>
                    ) : (
                      zombiePlayers.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between py-1.5 border-t border-white/6 text-xs"
                        >
                          <span className="font-semibold text-slate-100 truncate">
                            {p.name} {p.id === myId ? '(You)' : ''}
                          </span>
                          <span className="text-[11px] font-mono-num text-emerald-300">
                            {p.id === room.hostId ? 'HOST' : 'READY'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0e161d] border border-sky-500/25 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-sky-300 mb-2">
                    <span>Team Human</span>
                    <span className="font-mono-num">{humanPlayers.length}</span>
                  </div>
                  <div className="space-y-1">
                    {humanPlayers.length === 0 ? (
                      <div className="text-xs text-slate-500 py-2">No humans in lobby</div>
                    ) : (
                      humanPlayers.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between py-1.5 border-t border-white/6 text-xs"
                        >
                          <span className="font-semibold text-slate-100 truncate">
                            {p.name} {p.id === myId ? '(You)' : ''}
                          </span>
                          <span className="text-[11px] font-mono-num text-sky-300">
                            {p.id === room.hostId ? 'HOST' : p.humanClass.toUpperCase()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Free WebRTC P2P Voice Chat Bar */}
              <div className="rounded-xl bg-[#101714] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-emerald-300 flex items-center gap-2">
                    <IconMic className="w-3.5 h-3.5" />
                    <span>Free P2P Voice Chat</span>
                    {voice.active && (
                      <span
                        className={`text-[11px] font-mono-num ${
                          voice.muted
                            ? 'text-rose-300'
                            : voice.localSpeaking
                              ? 'text-emerald-200'
                              : 'text-slate-300'
                        }`}
                      >
                        ·{' '}
                        {voice.muted
                          ? 'Muted'
                          : voice.localSpeaking
                            ? 'Speaking'
                            : `Live (${voice.connectedPeers} peer${voice.connectedPeers === 1 ? '' : 's'})`}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    {voice.error
                      ? voice.error
                      : voice.supported
                        ? 'Talk peer-to-peer with room players using your mic.'
                        : 'Microphone voice chat unavailable on this browser.'}
                  </div>
                </div>
                {voice.supported && (
                  <div className="flex items-center gap-2">
                    {!voice.active ? (
                      <button
                        type="button"
                        disabled={voice.connecting}
                        onClick={() => void voiceChat.start()}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05140d] text-xs font-bold cursor-pointer"
                      >
                        {voice.connecting ? 'Connecting...' : 'Join Voice'}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => voiceChat.toggleMute()}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            voice.muted
                              ? 'bg-rose-950/80 border-rose-400/55 text-rose-200'
                              : 'bg-white/[0.06] border-white/15 text-slate-100 hover:bg-white/[0.12]'
                          }`}
                        >
                          {voice.muted ? 'Unmute Mic' : 'Mute Mic'}
                        </button>
                        <button
                          type="button"
                          onClick={() => voiceChat.stop()}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-xs font-semibold text-rose-200 cursor-pointer"
                        >
                          Leave Voice
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                {isHost ? (
                  <button
                    type="button"
                    onClick={() => multiplayerClient.startMatch()}
                    className="min-h-[48px] w-full sm:w-auto px-8 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05140d] font-display font-bold text-2xl tracking-wide transition-colors cursor-pointer"
                  >
                    Start Match ({room.players.length} Players)
                  </button>
                ) : (
                  <div className="w-full text-center py-2.5 rounded-lg bg-[#101714] border border-white/10 text-xs font-medium text-amber-300">
                    Waiting for room host to launch the match...
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
