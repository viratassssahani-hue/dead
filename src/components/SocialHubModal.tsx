import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CHAR_SKINS } from '../game/shop';
import {
  AvatarId,
  MEME_TEMPLATES,
  MemeTemplateId,
  ReactionKey,
  TAG_COLORS,
  socialStore,
} from '../game/social';
import { IconCopy, IconGlobe, IconMeme, IconUserCard, IconUsers } from './TacticalIcons';

interface SocialHubModalProps {
  activeRoomCode: string | null;
  onJoinFriendRoom: (roomCode: string) => void;
  onClose: () => void;
}

type SocialTab = 'chat' | 'friends' | 'account';

const AVATAR_OPTIONS: { id: AvatarId; label: string }[] = [
  { id: 'skull', label: 'Skull' },
  { id: 'visor', label: 'Visor' },
  { id: 'crown', label: 'Crown' },
  { id: 'bio', label: 'Biohazard' },
  { id: 'blade', label: 'Cleaver' },
  { id: 'radar', label: 'Radar' },
];

const REACTION_KEYS: ReactionKey[] = ['W', 'GG', 'RIP', 'FIRE'];

const AvatarBadge: React.FC<{ avatarId: AvatarId; color: string; size?: 'sm' | 'md' | 'lg' }> = ({
  avatarId,
  color,
  size = 'sm',
}) => {
  const dim =
    size === 'lg' ? 'w-14 h-14 rounded-2xl' : size === 'md' ? 'w-10 h-10 rounded-xl' : 'w-8 h-8 rounded-lg';
  const iconDim = size === 'lg' ? 'w-7 h-7' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center border`}
      style={{
        backgroundColor: `${color}18`,
        borderColor: `${color}66`,
        color,
      }}
      aria-hidden="true"
    >
      {avatarId === 'skull' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <path
            d="M12 3.5a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3 5.8V19h8v-2.7c1.7-1.2 3-3.3 3-5.8a7 7 0 0 0-7-7Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="10.8" r="1.3" fill="currentColor" />
          <circle cx="14.8" cy="10.8" r="1.3" fill="currentColor" />
          <path d="M10.5 19v-2M13.5 19v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
      {avatarId === 'visor' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <path
            d="M5 11.5a7 7 0 0 1 14 0v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-4Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <rect x="7" y="9" width="10" height="4.2" rx="1.5" fill="currentColor" opacity="0.85" />
        </svg>
      )}
      {avatarId === 'crown' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <path
            d="M4 17.5 5.8 7.5 10 11.8 12 6l2 5.8 4.2-4.3L20 17.5H4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {avatarId === 'bio' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <path
            d="M12 4.5a5 5 0 0 1 4.2 2.3M5.5 15.8A5 5 0 0 1 6 9.2M18.5 15.8a5 5 0 0 1-6 2.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      )}
      {avatarId === 'blade' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <path
            d="M6 18 17.5 6.5l1.5 5-8 8-5-1.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="m4.5 19.5 3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {avatarId === 'radar' && (
        <svg viewBox="0 0 24 24" fill="none" className={iconDim}>
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
          <path d="M12 12 17 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
};

const MemeArtSvg: React.FC<{ memeId: MemeTemplateId; accent: string }> = ({ memeId, accent }) => {
  return (
    <svg viewBox="0 0 160 88" className="w-full h-24 opacity-90" aria-hidden="true">
      {memeId === 'boss_wave10' && (
        <>
          <circle cx="80" cy="46" r="28" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="2" />
          <path d="M62 34 72 22 80 30 88 22 98 34" stroke="#fde047" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
          <circle cx="71" cy="45" r="4" fill="#fef08a" />
          <circle cx="89" cy="45" r="4" fill="#fef08a" />
          <path d="M68 58h24" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {memeId === 'bomber_hug' && (
        <>
          <circle cx="80" cy="44" r="26" fill="#ef4444" fillOpacity="0.18" stroke="#ef4444" strokeDasharray="5 4" strokeWidth="2" />
          <circle cx="80" cy="44" r="14" fill={accent} />
          <path d="M80 24v-7M96 30l5-5M64 30l-5-5" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="75" cy="43" r="2.2" fill="#090d0b" />
          <circle cx="85" cy="43" r="2.2" fill="#090d0b" />
        </>
      )}
      {memeId === 'no_ammo' && (
        <>
          <rect x="42" y="34" width="62" height="16" rx="4" fill="#1e293b" stroke={accent} strokeWidth="2" />
          <rect x="52" y="50" width="14" height="20" rx="2" fill="#334155" stroke={accent} strokeWidth="1.6" />
          <path d="M112 36l14 14M126 36l-14 14" stroke="#f43f5e" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {memeId === 'friendly_zombie' && (
        <>
          <circle cx="58" cy="45" r="16" fill="#0284c7" stroke="#38bdf8" strokeWidth="2" />
          <path d="M80 45h16m-5-5 5 5-5 5" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="112" cy="45" r="17" fill="#166534" stroke={accent} strokeWidth="2" />
          <circle cx="107" cy="42" r="2.5" fill="#bef264" />
          <circle cx="117" cy="42" r="2.5" fill="#bef264" />
        </>
      )}
      {memeId === 'pvp_clutch' && (
        <>
          <text x="50" y="52" textAnchor="middle" fill="#34d399" fontSize="24" fontWeight="800" fontFamily="monospace">
            19
          </text>
          <text x="80" y="50" textAnchor="middle" fill="#94a3b8" fontSize="12" fontWeight="700">
            VS
          </text>
          <text x="110" y="52" textAnchor="middle" fill="#38bdf8" fontSize="24" fontWeight="800" fontFamily="monospace">
            19
          </text>
          <path d="M36 64h88" stroke={accent} strokeWidth="2" strokeDasharray="4 4" />
        </>
      )}
      {memeId === 'shop_broke' && (
        <>
          <rect x="56" y="24" width="48" height="40" rx="6" fill="#3b0764" stroke={accent} strokeWidth="2.2" />
          <path d="M56 38h48M80 24v40" stroke="#fde047" strokeWidth="2" />
          <circle cx="80" cy="44" r="6" fill="#fde047" />
        </>
      )}
      {memeId === 'friend_rush' && (
        <>
          <circle cx="44" cy="46" r="12" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="116" cy="46" r="13" fill="#78350f" stroke="#fbbf24" strokeWidth="2" />
          <path d="M62 46h34" stroke={accent} strokeWidth="2" strokeDasharray="4 4" />
          <text x="116" y="50" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="800">
            $
          </text>
        </>
      )}
      {memeId === 'overdrive_face' && (
        <>
          <circle cx="80" cy="44" r="24" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2.2" />
          <path d="M84 22 68 46h12l-4 20 18-24H82l2-20Z" fill="#fde047" stroke="#f97316" strokeWidth="1.5" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
};

const MemePosterCard: React.FC<{
  memeId: MemeTemplateId;
  topText?: string;
  bottomText?: string;
}> = ({ memeId, topText, bottomText }) => {
  const tpl = MEME_TEMPLATES.find((m) => m.id === memeId) ?? MEME_TEMPLATES[0];
  const top = (topText || tpl.defaultTop).toUpperCase();
  const bottom = (bottomText || tpl.defaultBottom).toUpperCase();

  return (
    <div
      className="mt-2 rounded-xl border overflow-hidden max-w-sm"
      style={{
        background: `linear-gradient(155deg, ${tpl.bgFrom}, ${tpl.bgTo})`,
        borderColor: `${tpl.accent}55`,
      }}
    >
      <div className="px-3 pt-2.5 pb-1 text-center font-display text-sm sm:text-base font-extrabold tracking-wide text-white leading-tight drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
        {top}
      </div>
      <MemeArtSvg memeId={tpl.id} accent={tpl.accent} />
      <div
        className="px-3 pb-2.5 pt-1 text-center font-display text-sm sm:text-base font-extrabold tracking-wide leading-tight drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]"
        style={{ color: tpl.accent }}
      >
        {bottom}
      </div>
    </div>
  );
};

export const SocialHubModal: React.FC<SocialHubModalProps> = ({
  activeRoomCode,
  onJoinFriendRoom,
  onClose,
}) => {
  const [tab, setTab] = useState<SocialTab>('chat');
  const [account, setAccount] = useState(() => socialStore.getAccount());
  const [friends, setFriends] = useState(() => socialStore.getFriends());
  const [messages, setMessages] = useState(() => socialStore.getMessages());

  // Chat & Meme composer
  const [chatText, setChatText] = useState('');
  const [memeDrawerOpen, setMemeDrawerOpen] = useState(false);
  const [selectedMemeId, setSelectedMemeId] = useState<MemeTemplateId>('boss_wave10');
  const [memeTop, setMemeTop] = useState(MEME_TEMPLATES[0].defaultTop);
  const [memeBottom, setMemeBottom] = useState(MEME_TEMPLATES[0].defaultBottom);
  const [attachRoom, setAttachRoom] = useState(false);
  const [chatStatus, setChatStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Friends state
  const [friendCodeIn, setFriendCodeIn] = useState('');
  const [friendStatus, setFriendStatus] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Account editor state
  const [editName, setEditName] = useState(account.name);
  const [editBio, setEditBio] = useState(account.bio);
  const [editColor, setEditColor] = useState(account.tagColor);
  const [editAvatar, setEditAvatar] = useState<AvatarId>(account.avatarId);
  const [switchCodeIn, setSwitchCodeIn] = useState('');
  const [accountStatus, setAccountStatus] = useState<string | null>(null);

  useEffect(() => {
    const unsub = socialStore.subscribe(() => {
      const nextAcc = socialStore.getAccount();
      setAccount(nextAcc);
      setFriends(socialStore.getFriends());
      setMessages(socialStore.getMessages());
    });
    void socialStore.syncPresence({ roomCode: activeRoomCode });
    void socialStore.fetchWorldChat();
    void socialStore.refreshFriends();

    const poll = setInterval(() => {
      void socialStore.fetchWorldChat();
      void socialStore.refreshFriends();
    }, 4500);

    return () => {
      unsub();
      clearInterval(poll);
    };
  }, [activeRoomCode]);

  useEffect(() => {
    if (tab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, tab]);

  const friendCodeSet = useMemo(() => new Set(friends.map((f) => f.friendCode)), [friends]);

  const handleSelectMemeTemplate = (id: MemeTemplateId) => {
    const tpl = MEME_TEMPLATES.find((m) => m.id === id);
    setSelectedMemeId(id);
    if (tpl) {
      setMemeTop(tpl.defaultTop);
      setMemeBottom(tpl.defaultBottom);
    }
  };

  const handleSendChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending) return;
    setSending(true);
    setChatStatus(null);
    const res = await socialStore.sendWorldMessage({
      text: chatText,
      memeId: memeDrawerOpen ? selectedMemeId : null,
      memeTop: memeDrawerOpen ? memeTop : undefined,
      memeBottom: memeDrawerOpen ? memeBottom : undefined,
      shareRoomCode: attachRoom && activeRoomCode ? activeRoomCode : null,
    });
    setSending(false);
    if (!res.ok) {
      setChatStatus(res.error || 'Could not send message.');
      return;
    }
    setChatText('');
    setMemeDrawerOpen(false);
    setAttachRoom(false);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendStatus(null);
    const res = await socialStore.addFriend(friendCodeIn);
    if (!res.ok) {
      setFriendStatus(res.error || 'Could not add friend.');
      return;
    }
    setFriendCodeIn('');
    setFriendStatus(`Added ${res.friend?.name} (${res.friend?.friendCode}) to friends.`);
  };

  const handleQuickAddFromChat = async (
    code: string,
    name: string,
    color: string,
    avatar: AvatarId
  ) => {
    const res = await socialStore.addFriend(code, name, color, avatar);
    setChatStatus(res.ok ? `Added ${name} as friend.` : res.error || null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await socialStore.updateProfile({
      name: editName,
      bio: editBio,
      tagColor: editColor,
      avatarId: editAvatar,
    });
    setAccountStatus('Account profile saved & synced.');
  };

  const handleGenerateNewAccount = async () => {
    const next = await socialStore.generateNewAccount();
    setEditName(next.name);
    setEditBio(next.bio);
    setEditColor(next.tagColor);
    setEditAvatar(next.avatarId);
    setAccountStatus(`Generated new survivor account ${next.name} (${next.friendCode}).`);
  };

  const handleSwitchAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await socialStore.restoreAccountByCode(switchCodeIn);
    if (!res.ok || !res.account) {
      setAccountStatus(res.error || 'Could not switch account.');
      return;
    }
    setEditName(res.account.name);
    setEditBio(res.account.bio);
    setEditColor(res.account.tagColor);
    setEditAvatar(res.account.avatarId);
    setSwitchCodeIn('');
    setAccountStatus(`Switched to ${res.account.name} (${res.account.friendCode}).`);
  };

  const handleCopyFriendCode = () => {
    void navigator.clipboard?.writeText(account.friendCode);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-4xl h-[90dvh] flex flex-col rounded-2xl bg-[#090e0b] border border-white/12 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-none">
              World Chat &amp; Squad Hub
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 font-mono-num">
              <span style={{ color: account.tagColor }} className="font-semibold">
                {account.name}
              </span>
              <span>·</span>
              <span>{account.friendCode}</span>
              <span>·</span>
              <span>{friends.length} Friends</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-white/8 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'chat'
                ? 'bg-emerald-500 text-[#04130c]'
                : 'bg-[#101714] border border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <IconGlobe className="w-4 h-4" />
            <span>World Chat &amp; Memes</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors font-mono-num ${
              tab === 'friends'
                ? 'bg-sky-400 text-[#041019]'
                : 'bg-[#101714] border border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <IconUsers className="w-4 h-4" />
            <span className="font-sans">Friends ({friends.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('account')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'account'
                ? 'bg-amber-400 text-[#120d04]'
                : 'bg-[#101714] border border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <IconUserCard className="w-4 h-4" />
            <span>Account &amp; Profile</span>
          </button>
        </div>

        {/* TAB 1: WORLD CHAT & MEME MESSAGING */}
        {tab === 'chat' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 divide-y divide-white/6">
              {messages.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <div className="font-display text-2xl font-bold text-slate-200">
                    Global Channel Clear
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Say hello to other survivors, share your room code, or create a Meme Card below.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.senderCode === account.friendCode;
                  const alreadyFriend = friendCodeSet.has(msg.senderCode);
                  const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div key={msg.id} className="py-3.5 first:pt-0 flex items-start gap-3">
                      <AvatarBadge avatarId={msg.senderAvatar} color={msg.senderColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs min-w-0">
                            <span className="font-bold truncate" style={{ color: msg.senderColor }}>
                              {msg.senderName}
                            </span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              {msg.senderCode}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="font-mono-num text-[11px] text-slate-500">
                              {timeStr}
                            </span>
                          </div>

                          {!isMe && !alreadyFriend && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickAddFromChat(
                                  msg.senderCode,
                                  msg.senderName,
                                  msg.senderColor,
                                  msg.senderAvatar
                                )
                              }
                              className="px-2.5 py-1 rounded-md border border-white/12 bg-white/[0.04] hover:border-sky-400/60 text-[11px] font-semibold text-sky-300 cursor-pointer whitespace-nowrap"
                            >
                              + Add Friend
                            </button>
                          )}
                        </div>

                        {msg.text && (
                          <p className="mt-1 text-sm text-slate-100 break-words leading-relaxed">
                            {msg.text}
                          </p>
                        )}

                        {msg.memeId && (
                          <MemePosterCard
                            memeId={msg.memeId}
                            topText={msg.memeTop}
                            bottomText={msg.memeBottom}
                          />
                        )}

                        {msg.roomCode && (
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onJoinFriendRoom(msg.roomCode!)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-200 cursor-pointer font-mono-num"
                            >
                              Join Room {msg.roomCode}
                            </button>
                          </div>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {REACTION_KEYS.map((rk) => {
                            const count = msg.reactions?.[rk] ?? 0;
                            return (
                              <button
                                key={rk}
                                type="button"
                                onClick={() => void socialStore.reactWorldMessage(msg.id, rk)}
                                className={`min-h-[28px] px-2.5 py-0.5 rounded-md border text-[11px] font-mono-num font-semibold cursor-pointer transition-colors ${
                                  count > 0
                                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                                    : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/25 hover:text-slate-200'
                                }`}
                              >
                                {rk} {count > 0 ? count : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Meme Studio Drawer */}
            {memeDrawerOpen && (
              <div className="border-t border-white/10 bg-[#0d1410] px-4 sm:px-6 py-3.5 space-y-3 max-h-[48dvh] overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">Meme Message Studio</span>
                  <button
                    type="button"
                    onClick={() => setMemeDrawerOpen(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Hide Studio
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {MEME_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectMemeTemplate(tpl.id)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold truncate cursor-pointer transition-colors ${
                        selectedMemeId === tpl.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-[#090e0b] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {tpl.title}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="space-y-2">
                    <input
                      type="text"
                      maxLength={56}
                      value={memeTop}
                      onChange={(e) => setMemeTop(e.target.value)}
                      placeholder="Top caption..."
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#090e0b] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      maxLength={56}
                      value={memeBottom}
                      onChange={(e) => setMemeBottom(e.target.value)}
                      placeholder="Bottom caption..."
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#090e0b] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="flex justify-center">
                    <MemePosterCard
                      memeId={selectedMemeId}
                      topText={memeTop}
                      bottomText={memeBottom}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Chat Input Footer */}
            <form
              onSubmit={handleSendChat}
              className="border-t border-white/10 bg-[#070b09] px-4 sm:px-6 py-3 space-y-2"
            >
              {chatStatus && <div className="text-xs text-amber-300">{chatStatus}</div>}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMemeDrawerOpen((v) => !v)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    memeDrawerOpen
                      ? 'bg-amber-400 text-[#120d04] border-amber-300'
                      : 'bg-[#101714] border-white/15 text-slate-200 hover:border-white/30'
                  }`}
                >
                  <IconMeme className="w-4 h-4" />
                  <span>{memeDrawerOpen ? 'Meme Attached' : 'Meme'}</span>
                </button>

                {activeRoomCode && (
                  <button
                    type="button"
                    onClick={() => setAttachRoom((v) => !v)}
                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer whitespace-nowrap ${
                      attachRoom
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#101714] border-white/15 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    + Room {activeRoomCode}
                  </button>
                )}

                <input
                  type="text"
                  maxLength={220}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={
                    memeDrawerOpen
                      ? 'Optional message with your meme...'
                      : 'Message survivors worldwide...'
                  }
                  className="flex-1 min-w-[160px] min-h-[42px] px-3.5 rounded-lg bg-[#101714] border border-white/15 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-emerald-400"
                />

                <button
                  type="submit"
                  disabled={sending}
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#04130c] font-semibold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: FRIENDS LIST */}
        {tab === 'friends' && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101714] border border-white/10 p-4">
              <div>
                <div className="text-xs text-slate-400">Your Friend Code</div>
                <div className="font-mono-num text-2xl font-bold tracking-widest text-emerald-300">
                  {account.friendCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyFriendCode}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-xs font-semibold text-emerald-200 cursor-pointer flex items-center gap-2"
              >
                <IconCopy className="w-4 h-4" />
                <span>{copiedId ? 'Copied ID!' : 'Copy Friend ID'}</span>
              </button>
            </div>

            <form onSubmit={handleAddFriend} className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Add Friend by Survivor ID
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={friendCodeIn}
                  onChange={(e) => setFriendCodeIn(e.target.value.toUpperCase())}
                  placeholder="Enter ID (e.g. DR-7K2M)"
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#101714] border border-white/15 font-mono-num text-sm uppercase tracking-wider text-slate-100 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#041019] font-semibold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Add Friend
                </button>
              </div>
              {friendStatus && <p className="text-xs text-amber-300">{friendStatus}</p>}
            </form>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Squad Friends</h3>
                <button
                  type="button"
                  onClick={() => void socialStore.refreshFriends()}
                  className="text-xs text-sky-300 hover:underline cursor-pointer"
                >
                  Refresh Status
                </button>
              </div>

              {friends.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0d1310] p-8 text-center text-xs text-slate-400">
                  No friends added yet. Add someone by their DR-XXXX code or click + Add Friend in World Chat.
                </div>
              ) : (
                <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#0d1310]">
                  {friends.map((f) => {
                    const isOnline = Date.now() - f.updatedAt < 95_000;
                    const skinName =
                      CHAR_SKINS.find((s) => s.id === f.charSkin)?.name ?? 'Classic Survivor';
                    return (
                      <div
                        key={f.friendCode}
                        className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarBadge avatarId={f.avatarId} color={f.tagColor} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-white truncate">
                                {f.name}
                              </span>
                              <span className="font-mono-num text-xs text-slate-400">
                                {f.friendCode}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 font-mono-num flex flex-wrap items-center gap-x-2">
                              <span className={isOnline ? 'text-emerald-300 font-semibold' : 'text-slate-500'}>
                                {isOnline ? 'Online' : 'Offline'}
                              </span>
                              <span>·</span>
                              <span>{f.kills.toLocaleString()} Kills</span>
                              <span>·</span>
                              <span className="font-sans">{skinName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {f.roomCode && (
                            <button
                              type="button"
                              onClick={() => onJoinFriendRoom(f.roomCode!)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04130c] font-semibold text-xs cursor-pointer font-mono-num"
                            >
                              Join {f.roomCode}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => socialStore.removeFriend(f.friendCode)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/12 text-xs text-rose-300 hover:bg-rose-950/50 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: ACCOUNT GENERATION & PROFILE */}
        {tab === 'account' && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
            <div className="rounded-xl bg-[#101714] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AvatarBadge avatarId={editAvatar} color={editColor} size="lg" />
                <div>
                  <div className="font-display text-2xl font-bold text-white leading-none">
                    {editName || account.name}
                  </div>
                  <div className="mt-1 text-xs font-mono-num text-slate-400">
                    {account.friendCode} · {account.kills.toLocaleString()} Eliminations
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    {editBio || account.bio}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleGenerateNewAccount()}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#120d04] font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                Generate New Account
              </button>
            </div>

            {accountStatus && (
              <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/45 px-3.5 py-2 text-xs text-emerald-200">
                {accountStatus}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Callsign
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#101714] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Status Bio
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#101714] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-300">Avatar Emblem</span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {AVATAR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditAvatar(opt.id)}
                      className={`min-h-[56px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        editAvatar === opt.id
                          ? 'bg-white/10 border-emerald-400 text-white'
                          : 'bg-[#101714] border-white/10 text-slate-400 hover:border-white/25'
                      }`}
                    >
                      <AvatarBadge avatarId={opt.id} color={editColor} size="sm" />
                      <span className="text-[11px]">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-300">Callsign Color</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {TAG_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`w-9 h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                        editColor === hex ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04130c] font-semibold text-sm cursor-pointer"
              >
                Save Account Profile
              </button>
            </form>

            <form
              onSubmit={handleSwitchAccount}
              className="pt-4 border-t border-white/10 space-y-2"
            >
              <label className="block text-xs font-semibold text-slate-300">
                Switch / Recover Account by Friend ID
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={switchCodeIn}
                  onChange={(e) => setSwitchCodeIn(e.target.value.toUpperCase())}
                  placeholder="Enter saved ID (e.g. DR-4K9A)"
                  className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-[#101714] border border-white/15 font-mono-num text-sm uppercase tracking-wider text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-lg bg-[#101714] hover:bg-white/10 border border-white/18 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
                >
                  Load Account
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
