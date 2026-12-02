/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { QuickWeaponBar } from './components/QuickWeaponBar';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { MutationTreeModal } from './components/MutationTreeModal';
import { GameOverModal, PauseModal } from './components/PauseAndGameOverModal';
import { TitleScreen } from './components/TitleScreen';
import { ShopModal } from './components/ShopModal';
import { SocialHubModal } from './components/SocialHubModal';
import { shopStore } from './game/shop';
import { socialStore } from './game/social';
import { bossTransform } from './game/bossTransform';
import { achievementStore } from './game/achievements';
import { soundEngine } from './game/audio';
import { createInitialMutations, WEAPONS, ZOMBIE_WEAPON_ORDER } from './game/data';
import { DeadReignEngine } from './game/engine';
import { multiplayerClient } from './game/multiplayer';
import { voiceChat } from './game/voiceChat';
import {
  Faction,
  HUDStateSnapshot,
  HumanClassId,
  MapId,
  MutationId,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HUDStateSnapshot = {
  phase: 'TITLE_MENU',
  faction: 'zombie',
  humanClass: 'scout',
  hp: 135,
  maxHp: 135,
  level: 1,
  xp: 0,
  xpToNext: 45,
  mutationPoints: 0,
  wave: 1,
  enemiesRemaining: 0,
  alliesCount: 0,
  maxAllies: 5,
  kills: 0,
  lifetimeKills: achievementStore.getLifetimeKills(),
  score: 0,
  comboCount: 0,
  comboMultiplier: 1,
  comboTimer: 0,
  activeWeapon: 'bone_cleaver',
  weapons: ZOMBIE_WEAPON_ORDER.map((id, idx) => ({
    id,
    unlocked: idx < 2,
    ammo: WEAPONS[id].ammoMax,
    reloading: false,
    reloadTimer: 0,
  })),
  dashCooldownRatio: 0,
  frenzyTimer: 0,
  mutations: createInitialMutations(),
  waveBanner: null,
  waveEvent: null,
  lastUnlockBanner: null,
  achievementToast: null,
  achievements: achievementStore.getAchievements(),
  secondWindAvailable: false,
  isMultiplayer: false,
  roomCode: null,
  mapId: 'overgrown_grassland',
  noBots: false,
  respawnTimer: 0,
  p2pConnectedPeers: 0,
  zombieTeamScore: 0,
  humanTeamScore: 0,
  pvpWinner: null,
  killFeed: [],
  remoteCount: 0,
};

function detectMobileDefault(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return coarse || (hasTouch && window.innerWidth < 1024);
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DeadReignEngine | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());

  const [hud, setHud] = useState<HUDStateSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectMobileDefault);
  const [selectedFaction, setSelectedFaction] = useState<Faction>('zombie');
  const [selectedHumanClass, setSelectedHumanClass] = useState<HumanClassId>('scout');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('overgrown_grassland');
  const [noBots, setNoBots] = useState<boolean>(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState(() => {
    if (typeof window === 'undefined') return false;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    return Boolean(roomParam && roomParam.trim().length >= 3);
  });
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [pendingJoinRoomCode, setPendingJoinRoomCode] = useState<string | null>(null);
  const [coins, setCoins] = useState(() => shopStore.getState().coins);
  const [socialAccount, setSocialAccount] = useState(() => socialStore.getAccount());
  const prevKillsRef = useRef(0);
  useEffect(() => shopStore.subscribe(() => setCoins(shopStore.getState().coins)), []);
  useEffect(() => socialStore.subscribe(() => setSocialAccount(socialStore.getAccount())), []);

  // Unlock HTML5 audio & WebAudio on first user gesture so soundtrack starts seamlessly
  useEffect(() => {
    const onFirstGesture = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (hud.kills < prevKillsRef.current) {
      prevKillsRef.current = hud.kills;
      return;
    }
    if (hud.kills > prevKillsRef.current) {
      const gained = hud.kills - prevKillsRef.current;
      shopStore.addCoins(gained * 15);
      bossTransform.addKills(gained);
    }
    prevKillsRef.current = hud.kills;
  }, [hud.kills]);

  useEffect(() => {
    void socialStore.syncPresence({
      roomCode: hud.roomCode ?? null,
      kills: hud.lifetimeKills,
    });
  }, [hud.roomCode, hud.lifetimeKills]);

  const hudRef = useRef<HUDStateSnapshot>(INITIAL_HUD);
  hudRef.current = hud;
  const selectionRef = useRef({
    faction: selectedFaction,
    humanClass: selectedHumanClass,
    mapId: selectedMapId,
    noBots,
  });
  selectionRef.current = {
    faction: selectedFaction,
    humanClass: selectedHumanClass,
    mapId: selectedMapId,
    noBots,
  };

  const syncKeyboardMovement = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const keys = heldKeysRef.current;
    let mx = 0;
    let my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    engine.setMoveVector(mx, my);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new DeadReignEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);

    const onBlur = () => {
      heldKeysRef.current.clear();
      engine.clearInputs();
    };
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Listen for multiplayer match_started events so all lobby players enter together
  useEffect(() => {
    voiceChat.bindMultiplayer();
    const unsub = multiplayerClient.subscribe((ev) => {
      if (ev.type === 'match_started') {
        const engine = engineRef.current;
        if (!engine) return;
        const myId = multiplayerClient.getMyId();
        const me = ev.room.players.find((p) => p.id === myId);
        const faction: Faction = me?.team ?? selectionRef.current.faction;
        const humanClass: HumanClassId =
          (me?.humanClass as HumanClassId) || selectionRef.current.humanClass;

        setSelectedFaction(faction);
        setSelectedHumanClass(humanClass);
        setSelectedMapId(ev.room.mapId);
        setNoBots(ev.room.noBots);
        setShowMultiplayerModal(false);
        setShowAchievementsModal(false);
        heldKeysRef.current.clear();

        engine.startNewGame({
          faction,
          humanClass,
          mapId: ev.room.mapId,
          noBots: ev.room.noBots,
          multiplayer: true,
          room: ev.room,
        });
      }
    });
    return unsub;
  }, []);

  // Keyboard & desktop controls (attached once cleanly via hudRef)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const phase = engine.getPhase();

      if (phase === 'TITLE_MENU') {
        if (e.code === 'Escape') {
          setShowMultiplayerModal(false);
          setShowAchievementsModal(false);
          setShowSocialModal(false);
          setShowShopModal(false);
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (showSocialModal) {
          setShowSocialModal(false);
          return;
        }
        if (showShopModal) {
          setShowShopModal(false);
          return;
        }
        if (showAchievementsModal) {
          setShowAchievementsModal(false);
          return;
        }
        if (phase === 'PLAYING') {
          engine.setPhase('PAUSED');
        } else if (phase === 'PAUSED' || phase === 'MUTATION_TREE') {
          engine.setPhase('PLAYING');
        }
        return;
      }

      if (e.code === 'KeyE' || e.code === 'Tab') {
        if (hudRef.current.faction !== 'zombie') return;
        e.preventDefault();
        if (phase === 'PLAYING') {
          engine.setPhase('MUTATION_TREE');
        } else if (phase === 'MUTATION_TREE') {
          engine.setPhase('PLAYING');
        }
        return;
      }

      if (phase !== 'PLAYING') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        heldKeysRef.current.add(e.code);
        syncKeyboardMovement();
      } else if (e.code === 'Space') {
        e.preventDefault();
        engine.setFiring(true);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        engine.triggerDash();
      } else if (e.code === 'KeyR') {
        engine.triggerReload();
      } else if (
        e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Digit5' ||
        e.code === 'Digit6' ||
        e.code === 'Digit7' ||
        e.code === 'Digit8' ||
        e.code === 'Digit9'
      ) {
        const slotIdx = Number(e.code.replace('Digit', '')) - 1;
        const target = hudRef.current.weapons[slotIdx];
        if (target) {
          engine.selectWeapon(target.id);
        }
      } else if (e.code === 'KeyQ') {
        const cur = hudRef.current;
        const unlocked = cur.weapons.filter((w) => w.unlocked).map((w) => w.id);
        if (unlocked.length > 1) {
          const idx = unlocked.indexOf(cur.activeWeapon);
          engine.selectWeapon(unlocked[(idx + 1) % unlocked.length]);
        }
      } else if (e.code === 'KeyF' && hudRef.current.isMultiplayer) {
        engine.sendQuickPing(
          hudRef.current.faction === 'zombie' ? 'Swarm here!' : 'Need backup!'
        );
      } else if (e.code === 'KeyG') {
        engine.triggerBossUlt();
      } else if (e.code === 'KeyH') {
        engine.triggerBossSpecial2();
      } else if (e.code === 'KeyJ') {
        engine.triggerBossSpecial3();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (heldKeysRef.current.has(e.code)) {
        heldKeysRef.current.delete(e.code);
        syncKeyboardMovement();
      }
      if (e.code === 'Space') {
        engine.setFiring(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [showAchievementsModal, showShopModal, showSocialModal, syncKeyboardMovement]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleStartSolo = () => {
    heldKeysRef.current.clear();
    voiceChat.stop();
    multiplayerClient.leaveRoom();
    engineRef.current?.startNewGame({
      faction: selectedFaction,
      humanClass: selectedHumanClass,
      mapId: selectedMapId,
      noBots: false,
      multiplayer: false,
      room: null,
    });
    window.focus();
  };

  const handleLaunchDirectP2P = (opts: {
    faction: Faction;
    humanClass: HumanClassId;
    mapId: MapId;
    noBots: boolean;
  }) => {
    heldKeysRef.current.clear();
    setShowMultiplayerModal(false);
    engineRef.current?.startNewGame({
      faction: opts.faction,
      humanClass: opts.humanClass,
      mapId: opts.mapId,
      noBots: opts.noBots,
      multiplayer: true,
      room: null,
    });
    window.focus();
  };

  const handleRestart = () => {
    heldKeysRef.current.clear();
    engineRef.current?.startNewGame({
      faction: hud.faction,
      humanClass: hud.humanClass,
      mapId: hud.mapId,
      noBots: hud.noBots,
      multiplayer: hud.isMultiplayer,
      room: hud.isMultiplayer ? multiplayerClient.getRoom() : null,
    });
    window.focus();
  };

  const handleQuitToTitle = () => {
    heldKeysRef.current.clear();
    if (hud.isMultiplayer) {
      voiceChat.stop();
      multiplayerClient.leaveRoom();
    }
    engineRef.current?.setPhase('TITLE_MENU');
  };

  const handleSelectWeapon = (id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  };

  const handleUpgradeMutation = (id: MutationId) => {
    engineRef.current?.upgradeMutation(id);
  };

  const unlockedBadgesCount = hud.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090d0b] select-none">
      {/* Isolated Canvas Mount */}
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => {
          if (hud.phase !== 'PLAYING') return;
          const rect = e.currentTarget.getBoundingClientRect();
          engineRef.current?.setMouseAim(e.clientX - rect.left, e.clientY - rect.top);
        }}
        onMouseDown={(e) => {
          if (hud.phase !== 'PLAYING') return;
          soundEngine.unlock();
          if (e.button === 0) {
            const rect = e.currentTarget.getBoundingClientRect();
            engineRef.current?.setMouseAim(e.clientX - rect.left, e.clientY - rect.top, true);
            engineRef.current?.setFiring(true, true);
          } else if (e.button === 2) {
            engineRef.current?.triggerDash();
          }
        }}
        onMouseUp={(e) => {
          if (e.button === 0) {
            engineRef.current?.setFiring(false, true);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none' }}
        className="block w-full h-full cursor-crosshair"
      />

      {hud.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-30">
          <TitleScreen
            faction={selectedFaction}
            humanClass={selectedHumanClass}
            mapId={selectedMapId}
            coins={coins}
            accountName={socialAccount.name}
            friendCode={socialAccount.friendCode}
            onSelectFaction={setSelectedFaction}
            onSelectHumanClass={setSelectedHumanClass}
            onSelectMap={setSelectedMapId}
            onStartSolo={handleStartSolo}
            onOpenMultiplayer={() => setShowMultiplayerModal(true)}
            onOpenSocial={() => setShowSocialModal(true)}
            onOpenAchievements={() => setShowAchievementsModal(true)}
            onOpenShop={() => setShowShopModal(true)}
            unlockedBadges={unlockedBadgesCount}
            totalBadges={hud.achievements.length}
            lifetimeKills={hud.lifetimeKills}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        </div>
      )}

      {hud.phase !== 'TITLE_MENU' && (
        <GameHUD
          hud={hud}
          muted={muted}
          showTouchControls={showTouchControls}
          coins={coins}
          onToggleMute={handleToggleMute}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
          onPause={() => engineRef.current?.setPhase('PAUSED')}
          onOpenShop={() => setShowShopModal(true)}
          onOpenSocial={() => setShowSocialModal(true)}
          onOpenMutationTree={() => engineRef.current?.setPhase('MUTATION_TREE')}
          onOpenAchievements={() => setShowAchievementsModal(true)}
          onQuickPing={(text) =>
            engineRef.current?.sendQuickPing(
              text || (hud.faction === 'zombie' ? 'Swarm here!' : 'Need backup!')
            )
          }
          onPlayMultiplayerSfx={(sfxId) => engineRef.current?.sendMultiplayerSfx(sfxId)}
          onSelectWeapon={handleSelectWeapon}
        />
      )}

      {hud.phase === 'PLAYING' && showTouchControls && (
        <>
          <QuickWeaponBar
            activeWeapon={hud.activeWeapon}
            weapons={hud.weapons}
            onSelectWeapon={handleSelectWeapon}
          />
          <MobileControls
            dashCooldownRatio={hud.dashCooldownRatio}
            onMoveVector={(x, y) => engineRef.current?.setMoveVector(x, y)}
            onAimStick={(x, y, active) => engineRef.current?.setAimStick(x, y, active)}
            onDash={() => engineRef.current?.triggerDash()}
            onReload={() => engineRef.current?.triggerReload()}
            onBossUlt={() => engineRef.current?.triggerBossUlt()}
            onBossSpecial2={() => engineRef.current?.triggerBossSpecial2()}
            onBossSpecial3={() => engineRef.current?.triggerBossSpecial3()}
          />
        </>
      )}

      {showShopModal && (
        <ShopModal
          inMatch={hud.phase !== 'TITLE_MENU' && hud.phase !== 'GAME_OVER'}
          faction={hud.faction}
          onTriggerFieldDrop={(id) => engineRef.current?.triggerFieldDrop(id) ?? false}
          onClose={() => setShowShopModal(false)}
        />
      )}
      {hud.phase === 'MUTATION_TREE' && (
        <MutationTreeModal
          hud={hud}
          onUpgrade={handleUpgradeMutation}
          onClose={() => engineRef.current?.setPhase('PLAYING')}
        />
      )}

      {hud.phase === 'PAUSED' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('PLAYING')}
          onOpenMutations={() => engineRef.current?.setPhase('MUTATION_TREE')}
          onOpenAchievements={() => setShowAchievementsModal(true)}
          onRestart={handleRestart}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {hud.phase === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          onPlayAgain={handleRestart}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {showMultiplayerModal && (
        <MultiplayerLobbyModal
          initialFaction={selectedFaction}
          initialHumanClass={selectedHumanClass}
          initialMapId={selectedMapId}
          initialNoBots={noBots}
          autoJoinCode={pendingJoinRoomCode}
          onFactionChange={setSelectedFaction}
          onHumanClassChange={setSelectedHumanClass}
          onMapChange={setSelectedMapId}
          onNoBotsChange={setNoBots}
          onLaunchDirectP2P={handleLaunchDirectP2P}
          onClose={() => {
            setPendingJoinRoomCode(null);
            setShowMultiplayerModal(false);
          }}
        />
      )}

      {showSocialModal && (
        <SocialHubModal
          activeRoomCode={hud.roomCode}
          onJoinFriendRoom={(code) => {
            setShowSocialModal(false);
            setPendingJoinRoomCode(code);
            setShowMultiplayerModal(true);
          }}
          onClose={() => setShowSocialModal(false)}
        />
      )}

      {showAchievementsModal && (
        <AchievementsModal
          achievements={hud.achievements}
          lifetimeKills={hud.lifetimeKills}
          onClose={() => setShowAchievementsModal(false)}
        />
      )}
    </div>
  );
}
