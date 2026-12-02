import {
  bossTransform,
  drawHumanVariantGear,
  drawPlayerSkinModelAccents,
  drawZombieVariantSkin,
} from './bossTransform';
import {
  clearBossState,
  drawAnimatedEquippedWeapon,
  drawBossArrivalEffect,
  drawBossSpecialTelegraph,
  drawHumanCommander,
  drawMutationKing,
  drawZombieMeleeWeapon,
  getBossState,
  renderMapFloorDetails,
} from './bossesAndWeapons';
import { drawSkinAura } from './skinFx';
import { CHAR_SKINS, FieldDropId, shopStore, WEAPON_SKINS } from './shop';
import { achievementStore } from './achievements';
import { MULTIPLAYER_SFX_META, type MultiplayerSfxId, soundEngine } from './audio';
import {
  createInitialMutations,
  HUMAN_CLASSES,
  HUMAN_WEAPON_ORDER,
  MAPS,
  MUTATION_NODES,
  WEAPONS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZOMBIE_WEAPON_ORDER,
  canUpgradeMutation,
} from './data';
import { multiplayerClient, RoomStateInfo } from './multiplayer';
import { p2pTransport } from './p2p';
import {
  AcidPool,
  AchievementRecord,
  AllyZombie,
  Barrel,
  BloodDecal,
  Enemy,
  EnemyKind,
  Faction,
  FloatingText,
  GamePhase,
  HUDStateSnapshot,
  HumanClassId,
  InputState,
  KillFeedItem,
  MapId,
  MutationId,
  Obstacle,
  Particle,
  Pickup,
  PingMarker,
  PlayerWeaponState,
  Projectile,
  RemotePlayer,
  SlashArcEffect,
  WeaponId,
  ZombieStats,
} from './types';

const PARTICLE_POOL_SIZE = 300;

export class DeadReignEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHUDChange: (snapshot: HUDStateSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudSyncAccumulator = 0;
  private netSyncAccumulator = 0;
  private nextId = 1;

  // Core game state
  private phase: GamePhase = 'TITLE_MENU';
  private faction: Faction = 'zombie';
  private humanClass: HumanClassId = 'scout';
  private wave = 1;
  private waveRemainingToSpawn = 0;
  private waveSpawnTimer = 0;
  private waveClearDelay = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private lastUnlockBanner: string | null = null;
  private unlockBannerTimer = 0;
  private bossSpawnedWave = 0;
  private bossComboStep = 0;
  private lastComboTime = 0;

  private kills = 0;
  private score = 0;
  private level = 1;
  private xp = 0;
  private xpToNext = 50;
  private mutationPoints = 0;
  private mutations: Record<MutationId, number> = createInitialMutations();
  private pendingLevelUpOpenTimer = 0;

  // Combo & XP Multiplier
  private comboCount = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;

  // Achievements
  private achievementToast: AchievementRecord | null = null;
  private achievementToastTimer = 0;

  // Multiplayer & Match Mode state
  private isMultiplayer = false;
  private roomCode: string | null = null;
  private mapId: MapId = 'overgrown_grassland';
  private noBots = false;
  private respawnTimer = 0;
  private noBotCrateTimer = 0;
  private soloSupplyTimer = 14.0;
  private p2pConnectedPeers = 0;
  private netStateSeq = 0;
  private isHost = true;
  private zombieTeamScore = 0;
  private humanTeamScore = 0;
  private pvpWinner: Faction | null = null;
  private waveEvent: string | null = null;
  private overdriveTimer = 0;
  private squadAuraActive = false;
  private localPingBubble: { text: string; life: number } | null = null;
  private remotePingBubbles = new Map<string, { text: string; life: number }>();
  private remotePlayers = new Map<string, RemotePlayer>();
  private killFeed: KillFeedItem[] = [];
  private pingMarkers: PingMarker[] = [];
  private unsubscribeNet: (() => void) | null = null;
  private unsubscribeShop: (() => void) | null = null;

  // Player state
  private player = {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    vx: 0,
    vy: 0,
    radius: 20,
    angle: 0,
    walkPhase: 0,
    hitFlash: 0,
    invulnTimer: 0,
    squash: 1,
    attackTimer: 0,
    attackSwingTimer: 0,
    weaponRecoilTimer: 0,
    weaponRecoilMax: 0.14,
    swingDir: 1,
    meleeComboCount: 0,
    dashCooldown: 0,
    dashCooldownMax: 2.0,
    dashActiveTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    frenzyTimer: 0,
    secondWindUsedThisWave: false,
    orbitAngle: 0,
  };

  private activeWeapon: WeaponId = 'bone_cleaver';
  private weapons: Record<WeaponId, PlayerWeaponState> = this.createInitialWeapons('zombie', 'scout', false);
  private stats: ZombieStats = this.computeStats(false);

  // Camera
  private cam = {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    zoom: 1,
    targetZoom: 1,
    shake: 0,
    hitstop: 0,
  };

  private killcam = {
    active: false,
    timer: 0,
    duration: 1.05,
    cooldown: 0,
    targetX: WORLD_WIDTH / 2,
    targetY: WORLD_HEIGHT / 2,
    label: '',
  };

  // Input state
  private input: InputState = {
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    hasAimVector: false,
    firing: false,
    dashJustPressed: false,
    mouseScreenX: 0,
    mouseScreenY: 0,
    usingMouse: false,
  };
  private mouseActiveTimer = 0;
  private mouseDownFiring = false;

  // World entities
  private obstacles: Obstacle[] = [];
  private barrels: Barrel[] = [];
  private allies: AllyZombie[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private acidPools: AcidPool[] = [];
  private bloodDecals: BloodDecal[] = [];
  private pickups: Pickup[] = [];
  private slashEffects: SlashArcEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private sporePulse = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHUDChange: (snapshot: HUDStateSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D context');
    }
    this.ctx = context;
    this.onHUDChange = onHUDChange;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 1,
        drag: 4,
      });
    }

    this.p2pConnectedPeers = p2pTransport.getOpenPeerCount();
    this.unsubscribeNet = multiplayerClient.subscribe((ev) => {
      this.handleNetworkEvent(ev);
    });
    this.unsubscribeShop = shopStore.subscribe(() => {
      if (this.phase !== 'TITLE_MENU') {
        this.stats = this.computeStats(true);
        this.emitHUD();
      }
    });

    this.buildArena(this.mapId);
    this.handleResize();
    soundEngine.setMusicDucked(false);
    soundEngine.setMusicTrack('menu');
    this.emitHUD();
  }

  private getWeaponOrder(): WeaponId[] {
    return this.faction === 'zombie' ? ZOMBIE_WEAPON_ORDER : HUMAN_WEAPON_ORDER;
  }

  private createInitialWeapons(
    faction: Faction,
    humanClass: HumanClassId,
    isMultiplayer = false
  ): Record<WeaponId, PlayerWeaponState> {
    const cls = HUMAN_CLASSES[humanClass] ?? HUMAN_CLASSES.scout;
    const humanPrimary = cls.primaryWeapon;
    const allIds: WeaponId[] = [
      ...ZOMBIE_WEAPON_ORDER,
      'tactical_smg',
      'riot_shotgun',
      'laser_rifle',
      'pyro_thrower',
      'stun_baton',
    ];
    const map = {} as Record<WeaponId, PlayerWeaponState>;
    for (const id of allIds) {
      let unlocked = false;
      if (faction === 'zombie') {
        unlocked = isMultiplayer
          ? ZOMBIE_WEAPON_ORDER.includes(id)
          : id === 'bone_cleaver' ||
            id === 'chainsaw' ||
            id === 'scrap_revolver' ||
            id === 'bio_scattergun' ||
            id === 'minigun' ||
            id === 'rocket_launcher';
      } else {
        unlocked = isMultiplayer
          ? HUMAN_WEAPON_ORDER.includes(id)
          : id === humanPrimary ||
            id === 'tactical_smg' ||
            id === 'riot_shotgun' ||
            id === 'minigun' ||
            id === 'rocket_launcher' ||
            id === 'stun_baton';
      }
      map[id] = {
        id,
        unlocked,
        ammo: WEAPONS[id].ammoMax,
        reloading: false,
        reloadTimer: 0,
      };
    }
    return map;
  }

  private computeStats(preserveHpRatio = false): ZombieStats {
    const prevMax = this.stats?.maxHp ?? 130;
    const prevHp = this.stats?.hp ?? 130;
    const shopBonus = shopStore.getCombinedBonuses();

    if (this.faction === 'human') {
      const cls = HUMAN_CLASSES[this.humanClass] ?? HUMAN_CLASSES.scout;
      const maxHp = cls.maxHp + (this.level - 1) * 10 + shopBonus.hpBonus;
      let hp = maxHp;
      if (preserveHpRatio && prevMax > 0) {
        hp = Math.min(maxHp, prevHp + Math.max(0, maxHp - prevMax));
      }
      return {
        maxHp,
        hp,
        moveSpeed: (cls.speed + (this.level - 1) * 4) * (1 + shopBonus.speedMult),
        armor: Math.min(
          0.65,
          (this.level - 1) * 0.03 + (this.humanClass === 'heavy' ? 0.12 : 0) + shopBonus.armorBonus
        ),
        meleeDamageMult: 1 + shopBonus.damageMult,
        meleeArcMult: 1,
        rangedDamageMult: (1 + (this.level - 1) * 0.09) * (1 + shopBonus.damageMult),
        fireRateMult: (1 + (this.level - 1) * 0.07) * (1 + shopBonus.fireRateMult),
        reloadMult: (1 + (this.level - 1) * 0.08) * (1 + shopBonus.reloadMult),
        bonusPierce: (this.level >= 5 ? 1 : 0) + shopBonus.bonusPierce,
        dashCooldownMult:
          Math.pow(0.95, Math.min(6, this.level - 1)) * Math.max(0.45, 1 - shopBonus.cooldownMult),
        dashDamage: 0,
        killHeal: this.humanClass === 'medic' ? 6 : 3,
        regenPerSec: (this.humanClass === 'medic' ? 4.0 : 1.2) + shopBonus.regenBonus,
        acidDps: 0,
        sporeRadius: 0,
        sporeDps: 0,
        volatileBurst: false,
        causticDeathPools: false,
        plagueChain: false,
        apexExecute: false,
        twinShot: this.level >= 7,
        boneShieldOrbit: false,
        secondWindReady: false,
      };
    }

    const feralClaws = this.mutations.feral_claws;
    const adrenalRush = this.mutations.adrenal_rush;
    const predatorLeap = this.mutations.predator_leap;
    const bloodFrenzy = this.mutations.blood_frenzy;
    const apexStalker = this.mutations.apex_stalker;

    const acidGlands = this.mutations.acid_glands;
    const sporeAura = this.mutations.spore_aura;
    const volatilePus = this.mutations.volatile_pus;
    const causticBlood = this.mutations.caustic_blood;
    const plagueSovereign = this.mutations.plague_sovereign;

    const bonePlating = this.mutations.bone_plating;
    const scavengerGrip = this.mutations.scavenger_grip;
    const hollowMarrow = this.mutations.hollow_marrow;
    const undyingRegen = this.mutations.undying_regen;
    const ironLich = this.mutations.iron_lich;

    const maxHp = 135 + bonePlating * 35 + (this.level - 1) * 9 + shopBonus.hpBonus;
    let hp = maxHp;
    if (preserveHpRatio && prevMax > 0) {
      const gainedMax = Math.max(0, maxHp - prevMax);
      hp = Math.min(maxHp, prevHp + gainedMax);
    }

    return {
      maxHp,
      hp,
      moveSpeed: 248 * (1 + adrenalRush * 0.12) * (1 + shopBonus.speedMult),
      armor: Math.min(0.65, bonePlating * 0.09 + shopBonus.armorBonus),
      meleeDamageMult: (1 + feralClaws * 0.28) * (1 + shopBonus.damageMult),
      meleeArcMult: 1 + feralClaws * 0.16,
      rangedDamageMult: (1 + hollowMarrow * 0.22) * (1 + shopBonus.damageMult),
      fireRateMult: (1 + scavengerGrip * 0.18) * (1 + shopBonus.fireRateMult),
      reloadMult: (1 + scavengerGrip * 0.25) * (1 + shopBonus.reloadMult),
      bonusPierce: hollowMarrow + shopBonus.bonusPierce,
      dashCooldownMult: Math.pow(0.85, adrenalRush) * Math.max(0.45, 1 - shopBonus.cooldownMult),
      dashDamage: predatorLeap > 0 ? 45 * predatorLeap : 0,
      killHeal: bloodFrenzy * 5,
      regenPerSec: undyingRegen * 3.5 + shopBonus.regenBonus,
      acidDps: acidGlands * 12,
      sporeRadius: sporeAura > 0 ? 90 + sporeAura * 28 : 0,
      sporeDps: sporeAura * 14,
      volatileBurst: volatilePus > 0,
      causticDeathPools: causticBlood > 0,
      plagueChain: plagueSovereign > 0,
      apexExecute: apexStalker > 0,
      twinShot: ironLich > 0,
      boneShieldOrbit: ironLich > 0,
      secondWindReady: undyingRegen > 0 && !this.player.secondWindUsedThisWave,
    };
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unsubscribeNet?.();
    this.unsubscribeNet = null;
    this.unsubscribeShop?.();
    this.unsubscribeShop = null;
  }

  public handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(320, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.updateTargetCameraZoom();
  }

  private updateTargetCameraZoom(): void {
    // Give phone screens crisp zoomed-out tactical awareness
    const minDim = Math.min(this.viewW, this.viewH);
    if (minDim < 500) {
      this.cam.targetZoom = 0.78;
    } else if (minDim < 760) {
      this.cam.targetZoom = 0.88;
    } else {
      this.cam.targetZoom = 1.0;
    }
    if (this.phase === 'TITLE_MENU') {
      this.cam.zoom = this.cam.targetZoom;
    }
  }

  public startNewGame(options?: {
    faction?: Faction;
    humanClass?: HumanClassId;
    mapId?: MapId;
    noBots?: boolean;
    multiplayer?: boolean;
    room?: RoomStateInfo | null;
  }): void {
    soundEngine.unlock();

    this.faction = options?.faction ?? this.faction;
    this.humanClass = options?.humanClass ?? this.humanClass;
    this.isMultiplayer = Boolean(options?.multiplayer);

    const room = options?.room ?? (this.isMultiplayer ? multiplayerClient.getRoom() : null);
    this.mapId = room?.mapId ?? options?.mapId ?? this.mapId;
    this.noBots = room?.noBots ?? options?.noBots ?? false;
    this.roomCode = room?.code ?? null;
    this.isHost = !this.isMultiplayer || !room || room.hostId === multiplayerClient.getMyId();
    this.zombieTeamScore = 0;
    this.humanTeamScore = 0;
    this.pvpWinner = null;
    this.p2pConnectedPeers = p2pTransport.getOpenPeerCount();

    if (room) {
      this.syncRemotePlayersFromRoom(room);
    } else {
      this.remotePlayers.clear();
    }

    this.wave = 1;
    this.bossSpawnedWave = 0;
    this.bossComboStep = 0;
    bossTransform.reset();
    this.kills = 0;
    this.score = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 45;
    this.mutationPoints = 0;
    this.mutations = createInitialMutations();
    this.pendingLevelUpOpenTimer = 0;
    this.respawnTimer = 0;
    this.noBotCrateTimer = 4.0;
    this.soloSupplyTimer = 14.0;

    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.waveEvent = null;
    this.overdriveTimer = 0;
    this.squadAuraActive = false;
    this.localPingBubble = null;
    this.remotePingBubbles.clear();
    this.killFeed = [];
    this.pingMarkers = [];

    this.buildArena(this.mapId);
    const mapSpec = MAPS[this.mapId];
    const baseSpawn = this.faction === 'zombie' ? mapSpec.zombieSpawn : mapSpec.humanSpawn;
    const safePos = this.findSafeSpawn(baseSpawn.x, baseSpawn.y, this.player.radius);
    this.player.x = safePos.x;
    this.player.y = safePos.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = this.faction === 'zombie' ? 0 : Math.PI;
    this.player.hitFlash = 0;
    this.player.invulnTimer = 1.0;
    this.player.squash = 1;
    this.player.attackTimer = 0;
    this.player.attackSwingTimer = 0;
    this.player.weaponRecoilTimer = 0;
    this.player.dashCooldown = 0;
    this.player.dashActiveTimer = 0;
    this.player.frenzyTimer = 0;
    this.player.secondWindUsedThisWave = false;

    this.weapons = this.createInitialWeapons(this.faction, this.humanClass, this.isMultiplayer);
    this.activeWeapon =
      this.faction === 'zombie'
        ? 'bone_cleaver'
        : (HUMAN_CLASSES[this.humanClass] ?? HUMAN_CLASSES.scout).primaryWeapon;

    this.stats = this.computeStats(false);
    this.stats.hp = this.stats.maxHp;

    this.enemies = [];
    this.allies = [];
    this.projectiles = [];
    this.acidPools = [];
    this.bloodDecals = [];
    this.pickups = [];
    this.slashEffects = [];
    this.floatingTexts = [];
    for (const p of this.particles) p.active = false;

    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.cam.shake = 0;
    this.cam.hitstop = 0;
    this.killcam.active = false;
    this.killcam.timer = 0;
    this.killcam.cooldown = 0;
    this.updateTargetCameraZoom();

    if (!this.noBots) {
      // Standard mode: start Round 1 with allied packmates/squadmates (+ Pack Leader Armory bonus)
      const bonusAllies = Math.min(2, shopStore.getCombinedBonuses().extraAllies);
      if (this.faction === 'zombie') {
        this.spawnAllyUnit(this.player.x - 65, this.player.y + 38, 'zombie', 'shambler');
        this.spawnAllyUnit(this.player.x + 65, this.player.y + 42, 'zombie', 'runner');
        for (let a = 0; a < bonusAllies; a++) {
          this.spawnAllyUnit(this.player.x, this.player.y - 55 - a * 26, 'zombie', 'runner');
        }
      } else {
        this.spawnAllyUnit(this.player.x - 65, this.player.y + 38, 'human', 'trooper');
        this.spawnAllyUnit(this.player.x + 65, this.player.y + 42, 'human', 'trooper');
        for (let a = 0; a < bonusAllies; a++) {
          this.spawnAllyUnit(this.player.x, this.player.y - 55 - a * 26, 'human', 'trooper');
        }
      }
    } else {
      // No-Bot PvP mode: drop immediate mid-map weapon crate & DNA orbs
      this.spawnNoBotSupplyDrop(true);
    }

    for (let i = 0; i < 3; i++) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'dna',
        x: this.player.x + (Math.random() - 0.5) * 160,
        y: this.player.y + (Math.random() - 0.5) * 160,
        vx: 0,
        vy: 0,
        value: 14,
        life: 35,
        bobPhase: i,
      });
    }

    this.phase = 'PLAYING';
    soundEngine.setMusicDucked(false);
    soundEngine.setMusicTrack('gameplay');
    this.beginWave(1);
    this.emitHUD();
  }

  private findSafeSpawn(baseX: number, baseY: number, radius: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 18; attempt++) {
      const rx = baseX + (Math.random() - 0.5) * 140;
      const ry = baseY + (Math.random() - 0.5) * 140;
      const cx = Math.max(radius + 30, Math.min(WORLD_WIDTH - radius - 30, rx));
      const cy = Math.max(radius + 30, Math.min(WORLD_HEIGHT - radius - 30, ry));
      if (!this.collidesWithObstacles(cx, cy, radius + 6)) {
        return { x: cx, y: cy };
      }
    }
    return { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  }

  private syncRemotePlayersFromRoom(room: RoomStateInfo): void {
    const myId = multiplayerClient.getMyId();
    const activeIds = new Set<string>();
    for (const member of room.players) {
      if (member.id === myId) continue;
      activeIds.add(member.id);
      const existing = this.remotePlayers.get(member.id);
      if (existing) {
        existing.name = member.name;
        existing.team = member.team;
        existing.humanClass = member.humanClass;
      } else {
        this.remotePlayers.set(member.id, {
          id: member.id,
          name: member.name,
          team: member.team,
          humanClass: member.humanClass,
          x: member.x,
          y: member.y,
          targetX: member.x,
          targetY: member.y,
          vx: member.vx ?? 0,
          vy: member.vy ?? 0,
          angle: member.angle,
          targetAngle: member.angle,
          hp: member.hp,
          maxHp: member.maxHp,
          weapon: member.weapon,
          charSkin: member.charSkin,
          weaponSkin: member.weaponSkin,
          level: member.level,
          kills: member.kills,
          alive: member.alive,
          walkPhase: 0,
          hitFlash: 0,
          swingTimer: 0,
          lastPacketAt: performance.now(),
          lastPacketSeq: member.seq ?? 0,
        });
      }
    }
    for (const id of this.remotePlayers.keys()) {
      if (!activeIds.has(id)) {
        this.remotePlayers.delete(id);
      }
    }
    this.isHost = room.hostId === myId;
  }

  private handleNetworkEvent(ev: import('./multiplayer').MultiplayerEvent): void {
    if (ev.type === 'room_update') {
      if (this.isMultiplayer) {
        this.syncRemotePlayersFromRoom(ev.room);
        this.zombieTeamScore = Math.max(this.zombieTeamScore, ev.room.zombieScore);
        this.humanTeamScore = Math.max(this.humanTeamScore, ev.room.humanScore);
        if (this.noBots && this.phase === 'PLAYING') {
          if (this.zombieTeamScore >= 20) {
            this.triggerPvpWin('zombie');
          } else if (this.humanTeamScore >= 20) {
            this.triggerPvpWin('human');
          }
        }
      }
    } else if (ev.type === 'peer_state') {
      const rp = this.remotePlayers.get(ev.playerId);
      if (rp) {
        if (ev.seq !== undefined && ev.seq > 5 && ev.seq < rp.lastPacketSeq) {
          return;
        }
        const now = performance.now();
        const elapsed = Math.max(0.02, Math.min(0.45, (now - rp.lastPacketAt) / 1000));
        const jumpDist = Math.hypot(ev.x - rp.targetX, ev.y - rp.targetY);

        if (jumpDist > 260) {
          // Teleport / respawn — snap cleanly
          rp.x = ev.x;
          rp.y = ev.y;
          rp.vx = 0;
          rp.vy = 0;
        } else if (typeof ev.vx === 'number' && typeof ev.vy === 'number') {
          rp.vx = rp.vx * 0.3 + ev.vx * 0.7;
          rp.vy = rp.vy * 0.3 + ev.vy * 0.7;
        } else {
          const estVx = (ev.x - rp.targetX) / elapsed;
          const estVy = (ev.y - rp.targetY) / elapsed;
          rp.vx = rp.vx * 0.45 + Math.max(-520, Math.min(520, estVx)) * 0.55;
          rp.vy = rp.vy * 0.45 + Math.max(-520, Math.min(520, estVy)) * 0.55;
        }

        rp.targetX = ev.x;
        rp.targetY = ev.y;
        rp.targetAngle = ev.angle;
        rp.hp = ev.hp;
        rp.maxHp = ev.maxHp;
        rp.weapon = ev.weapon;
        if (ev.charSkin) rp.charSkin = ev.charSkin;
        if (ev.weaponSkin) rp.weaponSkin = ev.weaponSkin;
        rp.team = ev.team;
        rp.humanClass = ev.humanClass;
        rp.level = ev.level;
        rp.kills = ev.kills;
        rp.alive = ev.alive;
        rp.lastPacketAt = now;
        if (ev.seq !== undefined) rp.lastPacketSeq = ev.seq;
      }
    } else if (ev.type === 'peer_attack') {
      const rp = this.remotePlayers.get(ev.playerId);
      if (rp) {
        rp.swingTimer = 0.22;
        rp.angle = ev.angle;
        rp.targetAngle = ev.angle;
      }
      const spec = WEAPONS[ev.weapon as WeaponId] ?? WEAPONS.scrap_revolver;
      if (spec.kind === 'melee') {
        this.slashEffects.push({
          x: ev.x,
          y: ev.y,
          angle: ev.angle,
          arc: spec.spread,
          radius: spec.range,
          life: 0.16,
          maxLife: 0.16,
          color: ev.team === 'zombie' ? '#ef4444' : '#38bdf8',
        });
      } else {
        const muzzleX = ev.x + Math.cos(ev.angle) * 24;
        const muzzleY = ev.y + Math.sin(ev.angle) * 24;
        this.spawnBurst(muzzleX, muzzleY, 4, spec.accentColor, 140, 0.12);
        const speed = Math.max(500, spec.projectileSpeed);
        const life = spec.range / speed;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: false,
          ownerTeam: ev.team,
          remoteOwnerId: ev.playerId,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ev.angle) * speed,
          vy: Math.sin(ev.angle) * speed,
          radius: 4.5,
          damage: 0, // Remote visual projectile; damage is sent via pvp_hit
          life,
          maxLife: life,
          pierceLeft: 1,
          hitEnemyIds: [],
          color: spec.accentColor,
          trailColor: spec.color,
          kind: 'bullet',
          knockback: 0,
        });
      }
    } else if (ev.type === 'take_pvp_damage') {
      if (this.phase === 'PLAYING' && this.respawnTimer <= 0) {
        this.damagePlayer(ev.damage, ev.fromName, ev.fromId, ev.weapon, true);
      }
    } else if (ev.type === 'pvp_kill_credit') {
      this.kills += 1;
      this.score += 100;
      this.comboCount += 1;
      this.comboTimer = 6.5;
      this.comboMultiplier = Math.min(3.5, 1 + Math.floor(this.comboCount / 3) * 0.25);
      this.grantXp(45, true);
      soundEngine.playHit(true);
      this.sendMultiplayerSfx('lere_kill', true);
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 38,
        `+100 KO ${ev.victimName}`,
        '#fbbf24',
        1.25
      );
      this.checkAchievements({ killsDelta: 1, combo: this.comboCount });
      if (this.comboCount >= 3) {
        this.triggerKillcam(
          this.player.x + Math.cos(this.player.angle) * 85,
          this.player.y + Math.sin(this.player.angle) * 85,
          `KO ${ev.victimName} · ${this.comboCount}x COMBO`
        );
      }
      this.emitHUD();
    } else if (ev.type === 'team_death') {
      this.zombieTeamScore = Math.max(this.zombieTeamScore, ev.zombieScore);
      this.humanTeamScore = Math.max(this.humanTeamScore, ev.humanScore);
      if (ev.killerName) {
        const killerTeam: Faction = ev.victimTeam === 'zombie' ? 'human' : 'zombie';
        this.killFeed = [
          {
            id: this.nextId++,
            killerName: ev.killerName,
            killerTeam,
            victimName: ev.victimName,
            weaponName: ev.weaponName || 'Weapon',
          },
          ...this.killFeed,
        ].slice(0, 4);
      }
      if (this.noBots && this.phase === 'PLAYING') {
        if (this.zombieTeamScore >= 20) {
          this.triggerPvpWin('zombie');
        } else if (this.humanTeamScore >= 20) {
          this.triggerPvpWin('human');
        }
      }
      this.emitHUD();
    } else if (ev.type === 'p2p_peers_changed') {
      this.p2pConnectedPeers = ev.count;
      this.emitHUD();
    } else if (ev.type === 'kill_feed') {
      if (typeof ev.zombieScore === 'number') this.zombieTeamScore = ev.zombieScore;
      if (typeof ev.humanScore === 'number') this.humanTeamScore = ev.humanScore;
      this.killFeed = [
        { ...ev.item, id: this.nextId++ },
        ...this.killFeed,
      ].slice(0, 4);
      this.emitHUD();
    } else if (ev.type === 'peer_ping') {
      this.pingMarkers.push({
        id: this.nextId++,
        name: ev.name,
        team: ev.team,
        x: ev.x,
        y: ev.y,
        text: ev.text,
        life: 3.4,
      });
      for (const rp of this.remotePlayers.values()) {
        if (rp.name === ev.name) {
          this.remotePingBubbles.set(rp.id, { text: ev.text, life: 3.2 });
        }
      }
    } else if (ev.type === 'peer_sfx') {
      if (this.isMultiplayer && this.phase !== 'TITLE_MENU') {
        soundEngine.playMultiplayerSfx(ev.sfxId);
        const label = MULTIPLAYER_SFX_META[ev.sfxId]?.shortTag ?? 'SFX';
        const rp = this.remotePlayers.get(ev.playerId);
        if (rp) {
          this.remotePingBubbles.set(rp.id, { text: label, life: 2.5 });
        }
      }
    } else if (ev.type === 'wave_update') {
      if (!this.isHost && ev.wave > this.wave && !this.noBots) {
        this.beginWave(ev.wave);
      }
    }
  }

  private triggerPvpWin(winner: Faction): void {
    if (this.phase === 'GAME_OVER') return;
    this.pvpWinner = winner;
    this.respawnTimer = 0;
    soundEngine.playWaveStart();
    this.setPhase('GAME_OVER');
  }

  public sendQuickPing(text: string): void {
    if (this.isMultiplayer) {
      multiplayerClient.send({ type: 'quick_ping', text });
    }
    this.localPingBubble = { text, life: 3.2 };
    this.pingMarkers.push({
      id: this.nextId++,
      name: 'You',
      team: this.faction,
      x: this.player.x,
      y: this.player.y,
      text,
      life: 3.2,
    });
  }

  public sendMultiplayerSfx(sfxId: MultiplayerSfxId, isKill = false): void {
    if (!this.isMultiplayer) return;
    soundEngine.playMultiplayerSfx(sfxId);
    multiplayerClient.send({ type: 'peer_sfx', sfxId, isKill });
    if (!isKill) {
      const label = MULTIPLAYER_SFX_META[sfxId]?.shortTag ?? 'SFX';
      this.localPingBubble = { text: label, life: 2.5 };
    }
  }

  public triggerFieldDrop(dropId: FieldDropId): boolean {
    if (this.phase === 'TITLE_MENU' || this.phase === 'GAME_OVER') return false;
    const p = this.player;
    if (dropId === 'medkit_ammo') {
      const healAmt = Math.round(this.stats.maxHp * 0.6);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmt);
      for (const wid of this.getWeaponOrder()) {
        const ws = this.weapons[wid];
        if (ws?.unlocked) {
          ws.reloading = false;
          ws.ammo = WEAPONS[wid].ammoMax;
        }
      }
      soundEngine.playPickup('medkit');
      this.spawnRing(p.x, p.y, 110, '#4ade80');
      this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HP · FULL AMMO`, '#4ade80', 1.2);
      this.emitHUD();
      return true;
    }
    if (dropId === 'allies') {
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * Math.PI * 2;
        const ax = p.x + Math.cos(ang) * 58;
        const ay = p.y + Math.sin(ang) * 58;
        this.spawnAllyUnit(
          ax,
          ay,
          this.faction,
          this.faction === 'zombie' ? (i === 0 ? 'brute' : 'runner') : 'trooper'
        );
      }
      soundEngine.playZombieTurn();
      this.spawnRing(p.x, p.y, 110, '#38bdf8');
      this.spawnFloatingText(p.x, p.y - 34, '+2 BACKUP ALLIES!', '#38bdf8', 1.2);
      this.emitHUD();
      return true;
    }
    if (dropId === 'weapon_crate') {
      const nextLocked = this.getWeaponOrder().find((id) => !this.weapons[id]?.unlocked);
      if (!nextLocked) return false;
      this.unlockWeapon(nextLocked);
      this.selectWeapon(nextLocked);
      this.spawnRing(p.x, p.y, 110, '#fbbf24');
      this.emitHUD();
      return true;
    }
    if (dropId === 'frenzy') {
      this.overdriveTimer = Math.max(this.overdriveTimer, 15);
      p.frenzyTimer = Math.max(p.frenzyTimer, 15);
      soundEngine.playLevelUp();
      this.spawnRing(p.x, p.y, 130, '#f97316');
      this.spawnFloatingText(p.x, p.y - 38, 'OVERDRIVE SURGE 15s!', '#fb923c', 1.25);
      this.emitHUD();
      return true;
    }
    if (dropId === 'boss_charge') {
      if (bossTransform.isActive()) return false;
      bossTransform.addKills(30);
      soundEngine.playLevelUp();
      this.spawnRing(p.x, p.y, 120, '#c084fc');
      this.spawnFloatingText(p.x, p.y - 38, '+30 BOSS CHARGE!', '#c084fc', 1.25);
      this.emitHUD();
      return true;
    }
    return false;
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'TITLE_MENU' || phase === 'GAME_OVER') {
      soundEngine.setMusicDucked(false);
      soundEngine.setMusicTrack('menu');
    } else if (phase === 'PAUSED' || phase === 'MUTATION_TREE') {
      soundEngine.setMusicDucked(true);
    } else if (phase === 'PLAYING') {
      soundEngine.setMusicDucked(false);
    }
    this.clearInputs();
    this.emitHUD();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public selectWeapon(id: WeaponId): void {
    if (!this.weapons[id]?.unlocked) return;
    if (this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.player.squash = 1.09;
    this.player.weaponRecoilTimer = 0;
    soundEngine.playWeaponSwitch();
    if (this.isMultiplayer) {
      this.netSyncAccumulator = 0.06;
    }
    this.emitHUD();
  }

  public upgradeMutation(id: MutationId): boolean {
    if (this.faction !== 'zombie') return false;
    const node = MUTATION_NODES.find((m) => m.id === id);
    if (!node) return false;
    if (!canUpgradeMutation(node, this.mutations, this.mutationPoints)) return false;

    this.mutations[id] += 1;
    this.mutationPoints -= 1;
    this.stats = this.computeStats(true);
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 12);
    soundEngine.playMutationUnlock();
    this.spawnFloatingText(this.player.x, this.player.y - 34, `${node.name} +1`, '#34d399', 1.15);

    const totalRanks = Object.values(this.mutations).reduce((s, r) => s + r, 0);
    this.checkAchievements({ mutationRanksTotal: totalRanks });
    this.emitHUD();
    return true;
  }

  public clearInputs(): void {
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.firing = false;
    this.input.dashJustPressed = false;
    this.mouseDownFiring = false;
  }

  public setMoveVector(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.input.moveX = x / mag;
      this.input.moveY = y / mag;
    } else {
      this.input.moveX = x;
      this.input.moveY = y;
    }
  }

  public setAimStick(x: number, y: number, active: boolean): void {
    this.input.usingMouse = false;
    this.mouseActiveTimer = 0;
    const mag = Math.hypot(x, y);
    if (active && mag > 0.15) {
      this.input.aimX = x / mag;
      this.input.aimY = y / mag;
      this.input.hasAimVector = true;
      this.input.firing = mag > 0.25;
    } else {
      this.input.hasAimVector = false;
      this.input.firing = false;
    }
  }

  public setMouseAim(screenX: number, screenY: number, force = false): void {
    const moved =
      Math.hypot(screenX - this.input.mouseScreenX, screenY - this.input.mouseScreenY) > 1.5;
    this.input.mouseScreenX = screenX;
    this.input.mouseScreenY = screenY;
    if (force || moved) {
      this.input.usingMouse = true;
      this.mouseActiveTimer = 0.55;
    }
  }

  public setFiring(firing: boolean, fromMouse = false): void {
    this.input.firing = firing;
    if (fromMouse) {
      this.mouseDownFiring = firing;
      if (firing) {
        this.input.usingMouse = true;
        this.mouseActiveTimer = 0.6;
      }
    }
  }

  public triggerDash(): void {
    if (this.phase !== 'PLAYING') return;
    this.input.dashJustPressed = true;
  }

  public triggerCombo(): void {
    const now = performance.now();
    if (now - this.lastComboTime < 4000) return;
    this.lastComboTime = now;
    soundEngine.playWeapon(this.activeWeapon);
    soundEngine.playLevelUp();
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 15);
    this.cam.shake = Math.max(this.cam.shake, 10);
    this.spawnRing(this.player.x, this.player.y, 210, '#f59e0b');
    this.spawnBurst(this.player.x, this.player.y, 24, '#fbbf24', 280, 0.45);
    for (const e of this.enemies) {
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      if (Math.hypot(dx, dy) < 220) {
        const ang = Math.atan2(dy, dx);
        e.vx += Math.cos(ang) * 420;
        e.vy += Math.sin(ang) * 420;
        e.slowTimer = 2.0;
        e.hitFlash = 1;
        e.hp = Math.max(1, e.hp - Math.round(45 + this.wave * 8));
      }
    }
    this.emitHUD();
  }

  public triggerBossUlt(): void {
    if (this.phase !== 'PLAYING') return;
    if (bossTransform.isReady()) {
      bossTransform.activate(this.faction);
      this.stats.hp = this.stats.maxHp;
      this.cam.shake = Math.max(this.cam.shake, 18);
      soundEngine.playBossTransform();
      if (this.faction === 'zombie') {
        this.spawnRing(this.player.x, this.player.y, 220, '#4ade80');
        this.spawnBurst(this.player.x, this.player.y, 34, '#a3e635', 350, 0.6);
        this.spawnFloatingText(this.player.x, this.player.y - 52, 'MUTATION KING (60s)!', '#4ade80', 1.35);
      } else {
        this.spawnRing(this.player.x, this.player.y, 220, '#ef4444');
        this.spawnBurst(this.player.x, this.player.y, 34, '#38bdf8', 350, 0.6);
        this.spawnFloatingText(this.player.x, this.player.y - 52, 'ELITE COMMANDER (60s)!', '#38bdf8', 1.35);
      }
      return;
    }

    // Move 1 while transformed: Toxic Ground Slam (Zombie) / Orbital Missile Barrage (Human)
    if (bossTransform.isActive() && bossTransform.specialCooldown <= 0) {
      bossTransform.triggerSpecial1();
      this.cam.shake = Math.max(this.cam.shake, 16);
      if (this.faction === 'zombie') {
        soundEngine.playBossSpecial('slam');
        this.spawnRing(this.player.x, this.player.y, 250, '#4ade80');
        this.spawnRing(this.player.x, this.player.y, 140, '#bef264');
        this.spawnBurst(this.player.x, this.player.y, 36, '#22c55e', 380, 0.55);
        this.spawnFloatingText(this.player.x, this.player.y - 46, 'TOXIC GROUND SLAM!', '#a3e635', 1.25);
        for (let a = 0; a < 3; a++) {
          const ang = this.player.angle + (a - 1) * 0.7;
          this.spawnAcidPool(
            this.player.x + Math.cos(ang) * 95,
            this.player.y + Math.sin(ang) * 95,
            56,
            26,
            4.5
          );
        }
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (d < 255) {
            const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            e.state = 'stunned';
            e.stateTimer = 1.2;
            this.damageEnemy(e, 185, Math.cos(ang) * 420, Math.sin(ang) * 420, true, true);
          }
        }
      } else {
        soundEngine.playBossSpecial('missile');
        this.spawnRing(this.player.x, this.player.y, 180, '#f97316');
        this.spawnBurst(this.player.x, this.player.y, 26, '#fb923c', 320, 0.45);
        this.spawnFloatingText(this.player.x, this.player.y - 46, 'MISSILE BARRAGE!', '#f97316', 1.25);
        for (let k = -3; k <= 3; k++) {
          const a = this.player.angle + k * 0.16;
          this.projectiles.push({
            id: this.nextId++,
            fromPlayer: true,
            ownerTeam: 'human',
            x: this.player.x + Math.cos(a) * 28,
            y: this.player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 860,
            vy: Math.sin(a) * 860,
            radius: 7,
            damage: 95,
            life: 1.0,
            maxLife: 1.0,
            pierceLeft: 2,
            hitEnemyIds: [],
            color: '#fef08a',
            trailColor: '#f97316',
            kind: 'spine',
            knockback: 280,
          });
        }
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 195) {
            this.damageEnemy(e, 110, 0, 0, true, false);
          }
        }
      }
    }
  }

  public triggerBossSpecial2(): void {
    if (this.phase !== 'PLAYING') return;
    if (!bossTransform.isActive() || bossTransform.special2Cooldown > 0) return;

    bossTransform.triggerSpecial2();
    this.cam.shake = Math.max(this.cam.shake, 14);
    if (this.faction === 'zombie') {
      // Move 2: Apex Spore Nova + Plague Rage
      bossTransform.rageTimer = 5.0;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
      soundEngine.playBossSpecial('nova');
      soundEngine.playBossSpecial('roar');
      this.spawnRing(this.player.x, this.player.y, 210, '#86efac');
      this.spawnBurst(this.player.x, this.player.y, 32, '#4ade80', 340, 0.55);
      this.spawnFloatingText(this.player.x, this.player.y - 48, 'SPORE NOVA + RAGE!', '#4ade80', 1.25);
      for (let k = 0; k < 12; k++) {
        const a = (Math.PI * 2 * k) / 12;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          ownerTeam: 'zombie',
          x: this.player.x + Math.cos(a) * 24,
          y: this.player.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          radius: 7,
          damage: 78,
          life: 0.95,
          maxLife: 0.95,
          pierceLeft: 2,
          hitEnemyIds: [],
          color: '#bef264',
          trailColor: '#22c55e',
          kind: 'acid',
          knockback: 180,
          appliesAcid: true,
        });
      }
    } else {
      // Move 2: Reflective Hex Shield + 360 Laser Nova
      bossTransform.shieldTimer = 5.0;
      soundEngine.playBossSpecial('shield');
      soundEngine.playBossSpecial('laser');
      this.spawnRing(this.player.x, this.player.y, 200, '#38bdf8');
      this.spawnBurst(this.player.x, this.player.y, 28, '#7dd3fc', 320, 0.5);
      this.spawnFloatingText(this.player.x, this.player.y - 48, 'HEX SHIELD + LASER!', '#38bdf8', 1.25);
      for (let k = 0; k < 12; k++) {
        const a = (Math.PI * 2 * k) / 12;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          ownerTeam: 'human',
          x: this.player.x + Math.cos(a) * 24,
          y: this.player.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 1150,
          vy: Math.sin(a) * 1150,
          radius: 5.5,
          damage: 85,
          life: 0.7,
          maxLife: 0.7,
          pierceLeft: 3,
          hitEnemyIds: [],
          color: '#e0f2fe',
          trailColor: '#38bdf8',
          kind: 'spine',
          knockback: 220,
        });
      }
    }
  }

  public triggerBossSpecial3(): void {
    if (this.phase !== 'PLAYING') return;
    if (!bossTransform.isActive() || bossTransform.special3Cooldown > 0) return;

    bossTransform.triggerSpecial3();
    this.cam.shake = Math.max(this.cam.shake, 17);
    if (this.faction === 'zombie') {
      // Move 3: Seismic Bone Barrage + Summon 2 Feral Runners
      soundEngine.playBossSpecial('roar');
      soundEngine.playBossSpecial('missile');
      this.spawnRing(this.player.x, this.player.y, 240, '#bef264');
      this.spawnBurst(this.player.x, this.player.y, 30, '#84cc16', 360, 0.5);
      this.spawnFloatingText(this.player.x, this.player.y - 50, 'BONE BARRAGE + HORDE!', '#bef264', 1.3);
      for (let k = -3; k <= 3; k++) {
        const a = this.player.angle + k * 0.14;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          ownerTeam: 'zombie',
          x: this.player.x + Math.cos(a) * 26,
          y: this.player.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 1020,
          vy: Math.sin(a) * 1020,
          radius: 7,
          damage: 115,
          life: 0.9,
          maxLife: 0.9,
          pierceLeft: 4,
          hitEnemyIds: [],
          color: '#f8fafc',
          trailColor: '#a3e635',
          kind: 'spine',
          knockback: 290,
          appliesAcid: true,
        });
      }
      if (this.allies.length < this.getMaxAllies() + 2) {
        this.spawnAllyUnit(this.player.x - 42, this.player.y + 34, 'zombie', 'runner');
        this.spawnAllyUnit(this.player.x + 42, this.player.y + 34, 'zombie', 'runner');
      }
    } else {
      // Move 3: Orbital Strike Calldown
      soundEngine.playBossSpecial('orbital');
      this.spawnFloatingText(this.player.x, this.player.y - 50, 'ORBITAL STRIKE!', '#38bdf8', 1.3);
      const targets: { x: number; y: number }[] = this.enemies.slice(0, 5).map((e) => ({ x: e.x, y: e.y }));
      while (targets.length < 5) {
        const k = targets.length;
        const dist = 120 + k * 65;
        targets.push({
          x: Math.max(80, Math.min(WORLD_WIDTH - 80, this.player.x + Math.cos(this.player.angle) * dist)),
          y: Math.max(80, Math.min(WORLD_HEIGHT - 80, this.player.y + Math.sin(this.player.angle) * dist)),
        });
      }
      for (const t of targets) {
        this.spawnRing(t.x, t.y, 115, '#38bdf8');
        this.detonateExplosion(t.x, t.y, 115, 175, true);
      }
    }
  }

  public triggerReload(): void {
    const w = this.weapons[this.activeWeapon];
    const spec = WEAPONS[this.activeWeapon];
    if (!w || spec.ammoMax === 0 || w.reloading || w.ammo >= spec.ammoMax) return;
    w.reloading = true;
    w.reloadTimer = spec.reloadTime / this.stats.reloadMult;
    soundEngine.playReload();
    this.emitHUD();
  }

  private buildArena(mapId: MapId = this.mapId): void {
    const spec = MAPS[mapId] ?? MAPS.overgrown_grassland;
    this.obstacles = spec.obstacles.map((obs) => ({ ...obs }));
    this.spawnBarrels(spec.barrelCount);
  }

  private spawnBarrels(count: number): void {
    this.barrels = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = 220 + Math.random() * (WORLD_WIDTH - 440);
        const y = 220 + Math.random() * (WORLD_HEIGHT - 440);
        if (Math.hypot(x - this.player.x, y - this.player.y) < 220) continue;
        if (this.collidesWithObstacles(x, y, 28)) continue;
        this.barrels.push({
          id: this.nextId++,
          x,
          y,
          radius: 19,
          hp: 32,
          exploded: false,
          hitFlash: 0,
        });
        break;
      }
    }
  }

  private spawnNoBotSupplyDrop(includeWeapon = false): void {
    const pos = this.findSafeSpawn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 24);
    const locked = this.getWeaponOrder().filter((id) => !this.weapons[id]?.unlocked);
    if (includeWeapon && locked.length > 0) {
      const nextWeapon = locked[Math.floor(Math.random() * locked.length)];
      this.pickups.push({
        id: this.nextId++,
        kind: 'weapon_crate',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 1,
        weaponUnlock: nextWeapon,
        life: 45,
        bobPhase: Math.random() * 6,
      });
      return;
    }

    const r = Math.random();
    if (r < 0.25) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'overdrive',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 10,
        life: 40,
        bobPhase: Math.random() * 6,
      });
      return;
    }
    if (r < 0.45) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'coin_stash',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 45,
        life: 40,
        bobPhase: Math.random() * 6,
      });
      return;
    }

    const kind = Math.random() < 0.5 ? 'medkit' : 'dna';
    this.pickups.push({
      id: this.nextId++,
      kind,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      value: kind === 'medkit' ? 35 : 22,
      life: 38,
      bobPhase: Math.random() * 6,
    });
  }

  private spawnSoloSupplyDrop(): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 230 + Math.random() * 170;
    const pos = this.findSafeSpawn(
      this.player.x + Math.cos(angle) * dist,
      this.player.y + Math.sin(angle) * dist,
      24
    );
    const roll = Math.random();
    if (roll < 0.4) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'coin_stash',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 40 + this.wave * 5,
        life: 36,
        bobPhase: Math.random() * 6,
      });
    } else if (roll < 0.65) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'medkit',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 35,
        life: 36,
        bobPhase: Math.random() * 6,
      });
    } else if (roll < 0.85) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'overdrive',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 10,
        life: 36,
        bobPhase: Math.random() * 6,
      });
    } else {
      this.pickups.push({
        id: this.nextId++,
        kind: 'ally_beacon',
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        value: 2,
        life: 36,
        bobPhase: Math.random() * 6,
      });
    }
    this.spawnRing(pos.x, pos.y, 75, '#fbbf24');
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.player.secondWindUsedThisWave = false;
    this.stats.secondWindReady = this.faction === 'zombie' && this.mutations.undying_regen > 0;
    const mapSpec = MAPS[this.mapId];

    if (this.noBots) {
      this.waveEvent = null;
      this.waveRemainingToSpawn = 0;
      this.waveSpawnTimer = 0;
      this.waveBanner = `${mapSpec.name} · No-Bot PvP (First to 20)`;
      this.waveBannerTimer = 2.6;
      soundEngine.playWaveStart();
      return;
    }

    if (waveNum > 1) {
      const waveCoins = 25 + waveNum * 5;
      shopStore.addCoins(waveCoins);
      const healPct = Math.round(this.stats.maxHp * 0.15);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healPct);
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 44,
        `WAVE CLEAR +${waveCoins} COINS`,
        '#fbbf24',
        1.15
      );
    }

    this.waveRemainingToSpawn = 5 + waveNum * 2;
    this.waveSpawnTimer = 0.25; // Action starts immediately in Round 1!
    const isBossWave = waveNum % 10 === 0;
    const isEliteWave = !isBossWave && waveNum % 5 === 0;

    if (!isBossWave && waveNum > 1 && waveNum % 3 === 0) {
      const eventRoll = (waveNum / 3) % 4;
      if (eventRoll === 1) {
        this.waveEvent = 'BLOOD FRENZY · +25% Speed & Fire';
      } else if (eventRoll === 2) {
        this.waveEvent = 'COIN SURGE · Double Gold Drops';
        for (let c = 0; c < 2; c++) {
          const cp = this.findSafeSpawn(WORLD_WIDTH / 2 + (c === 0 ? -180 : 180), WORLD_HEIGHT / 2, 20);
          this.pickups.push({
            id: this.nextId++,
            kind: 'coin_stash',
            x: cp.x,
            y: cp.y,
            vx: 0,
            vy: 0,
            value: 60,
            life: 45,
            bobPhase: c,
          });
        }
      } else if (eventRoll === 3) {
        this.waveEvent = 'SUPPLY CONVOY · Drops In Center';
        const op = this.findSafeSpawn(WORLD_WIDTH / 2 - 90, WORLD_HEIGHT / 2, 20);
        this.pickups.push({
          id: this.nextId++,
          kind: 'overdrive',
          x: op.x,
          y: op.y,
          vx: 0,
          vy: 0,
          value: 10,
          life: 45,
          bobPhase: 0,
        });
        const bp = this.findSafeSpawn(WORLD_WIDTH / 2 + 90, WORLD_HEIGHT / 2, 20);
        this.pickups.push({
          id: this.nextId++,
          kind: 'ally_beacon',
          x: bp.x,
          y: bp.y,
          vx: 0,
          vy: 0,
          value: 2,
          life: 45,
          bobPhase: 1,
        });
      } else {
        this.waveEvent = 'BARREL CHAOS · Extra Explosives';
        this.spawnBarrels(14);
      }
    } else {
      this.waveEvent = null;
    }

    this.waveBanner = isBossWave
      ? this.faction === 'zombie'
        ? `BOSS ROUND ${waveNum} · ELITE COMMANDER`
        : `BOSS ROUND ${waveNum} · MUTATION KING`
      : this.waveEvent
        ? `Round ${waveNum} · ${this.waveEvent}`
        : isEliteWave
          ? this.faction === 'zombie'
            ? `Round ${waveNum} · Exterminator Squad`
            : `Round ${waveNum} · Alpha Brute Pack`
          : this.faction === 'zombie'
            ? `Round ${waveNum} · Hunter Raid`
            : `Round ${waveNum} · Outbreak Surge`;
    this.waveBannerTimer = isBossWave || this.waveEvent ? 3.2 : 2.4;
    soundEngine.playWaveStart();

    if (this.isMultiplayer && this.isHost) {
      multiplayerClient.send({ type: 'wave_sync', wave: waveNum });
    }

    for (const ally of this.allies) {
      ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.35));
    }

    // Progressive weapon unlocks by wave (2 per wave so full arsenal unlocks quickly)
    const order = this.getWeaponOrder();
    let unlockedThisWave = 0;
    for (let wi = 2; wi < order.length; wi++) {
      if (waveNum >= Math.ceil(wi / 2) && order[wi] && !this.weapons[order[wi]].unlocked) {
        this.unlockWeapon(order[wi]);
        unlockedThisWave++;
        if (unlockedThisWave >= 2) break;
      }
    }

    // Spawn an immediate mid-map Weapon Crate on Wave 1 so players can loot another gun right away!
    if (waveNum === 1 && !this.noBots) {
      const nextLocked = order.find((id) => !this.weapons[id]?.unlocked);
      if (nextLocked) {
        const dropPos = this.findSafeSpawn(this.player.x + 150, this.player.y - 60, 22);
        this.pickups.push({
          id: this.nextId++,
          kind: 'weapon_crate',
          x: dropPos.x,
          y: dropPos.y,
          vx: 0,
          vy: 0,
          value: 0,
          weaponUnlock: nextLocked,
          life: 60,
          bobPhase: 0,
        });
      }
    }

    const aliveBarrels = this.barrels.filter((b) => !b.exploded);
    if (aliveBarrels.length < 5) {
      this.spawnBarrels(mapSpec.barrelCount);
    }

    if (isEliteWave) {
      this.spawnEnemy(this.faction === 'human' ? 'feral_brute' : 'exterminator');
    }

    // Boss spawns every 10th round with full arrival animation & sound
    if (isBossWave) {
      this.bossSpawnedWave = waveNum;
      this.spawnEnemy(this.faction === 'human' ? 'mutation_king' : 'human_commander');
    }
  }

  private unlockWeapon(id: WeaponId): void {
    const w = this.weapons[id];
    if (!w || w.unlocked) return;
    w.unlocked = true;
    w.ammo = WEAPONS[id].ammoMax;
    this.lastUnlockBanner = `Weapon Scavenged: ${WEAPONS[id].name}`;
    this.unlockBannerTimer = 3.0;
    soundEngine.playPickup('crate');
    this.spawnFloatingText(this.player.x, this.player.y - 44, `+ ${WEAPONS[id].name}`, '#fbbf24', 1.2);

    const unlockedCount = this.getWeaponOrder().filter((wid) => this.weapons[wid]?.unlocked).length;
    this.checkAchievements({ weaponsUnlocked: unlockedCount });
  }

  private checkAchievements(progress: {
    killsDelta?: number;
    combo?: number;
    alliesCount?: number;
    mutationRanksTotal?: number;
    weaponsUnlocked?: number;
  }): void {
    const newly = achievementStore.recordProgress(progress);
    if (newly.length > 0) {
      this.achievementToast = newly[0];
      this.achievementToastTimer = 3.8;
      soundEngine.playLevelUp();
      this.grantXp(newly[0].rewardXp, false);
    }
  }

  private update(dt: number): void {
    if (this.phase === 'TITLE_MENU') {
      this.cam.x = WORLD_WIDTH / 2 + Math.sin(performance.now() * 0.00025) * 140;
      this.cam.y = WORLD_HEIGHT / 2 + Math.cos(performance.now() * 0.0002) * 90;
      return;
    }

    if (this.phase !== 'PLAYING') {
      return;
    }

    if (this.cam.hitstop > 0) {
      this.cam.hitstop -= dt;
      this.cam.shake = Math.max(0, this.cam.shake - dt * 28);
      return;
    }

    this.sporePulse += dt * 3;
    this.cam.shake = Math.max(0, this.cam.shake - dt * 34);

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }
    if (this.unlockBannerTimer > 0) {
      this.unlockBannerTimer -= dt;
      if (this.unlockBannerTimer <= 0) this.lastUnlockBanner = null;
    }
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= dt;
      if (this.achievementToastTimer <= 0) this.achievementToast = null;
    }

    // Combo decay timer
    if (this.comboCount > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1;
      }
    }

    if (this.pendingLevelUpOpenTimer > 0 && this.faction === 'zombie') {
      this.pendingLevelUpOpenTimer -= dt;
      if (this.pendingLevelUpOpenTimer <= 0 && this.mutationPoints > 0) {
        this.setPhase('MUTATION_TREE');
        return;
      }
    }

    if (this.mouseActiveTimer > 0) {
      this.mouseActiveTimer = Math.max(0, this.mouseActiveTimer - dt);
    }
    if (
      this.input.usingMouse &&
      !this.mouseDownFiring &&
      this.mouseActiveTimer <= 0 &&
      Math.hypot(this.input.moveX, this.input.moveY) > 0.15
    ) {
      this.input.usingMouse = false;
    }

    if (this.killcam.cooldown > 0) {
      this.killcam.cooldown = Math.max(0, this.killcam.cooldown - dt);
    }
    if (this.killcam.active) {
      this.killcam.timer -= dt;
      if (this.killcam.timer <= 0) {
        this.killcam.active = false;
        this.killcam.timer = 0;
      }
    }

    // Bullet-time simulation scaling during solo Killcam (keeps multiplayer physics in sync)
    const simScale =
      this.killcam.active && !this.isMultiplayer
        ? this.killcam.timer > 0.4
          ? 0.28
          : 0.28 + (1 - this.killcam.timer / 0.4) * 0.72
        : 1;
    const simDt = dt * simScale;

    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      if (this.respawnTimer <= 0) {
        const mapSpec = MAPS[this.mapId];
        const baseSpawn = this.faction === 'zombie' ? mapSpec.zombieSpawn : mapSpec.humanSpawn;
        const safePos = this.findSafeSpawn(baseSpawn.x, baseSpawn.y, this.player.radius);
        this.player.x = safePos.x;
        this.player.y = safePos.y;
        this.stats.hp = this.stats.maxHp;
        this.player.invulnTimer = 1.6;
        for (const wid of this.getWeaponOrder()) {
          const ws = this.weapons[wid];
          if (ws?.unlocked) {
            ws.reloading = false;
            ws.ammo = WEAPONS[wid].ammoMax;
          }
        }
        this.spawnRing(this.player.x, this.player.y, 85, '#34d399');
        this.spawnFloatingText(this.player.x, this.player.y - 32, 'RESPAWNED', '#34d399', 1.15);
      }
    } else {
      this.updatePlayer(simDt);
    }

    this.updateRemotePlayers(dt);
    this.updateOrbitingShields(simDt);
    this.updateSporeAura(simDt);

    const bossActive =
      bossTransform.isActive() ||
      this.enemies.some((e) => e.kind === 'human_commander' || e.kind === 'mutation_king');
    soundEngine.setMusicTrack(bossActive ? 'boss' : 'gameplay');

    if (!this.noBots) {
      this.updateWaves(simDt);
      this.soloSupplyTimer -= simDt;
      if (this.soloSupplyTimer <= 0) {
        this.soloSupplyTimer = 16.0;
        if (this.pickups.length < 8) {
          this.spawnSoloSupplyDrop();
        }
      }
    } else {
      this.noBotCrateTimer -= simDt;
      if (this.noBotCrateTimer <= 0) {
        this.noBotCrateTimer = 7.5;
        if (this.pickups.length < 7) {
          this.spawnNoBotSupplyDrop(Math.random() < 0.45);
        }
      }
    }
    this.updateAllies(simDt);
    this.updateEnemies(simDt);
    this.updateProjectiles(simDt);
    this.updateAcidPools(simDt);
    this.updateBloodDecals(simDt);
    this.updatePickups(simDt);
    this.updateParticles(simDt);
    this.updateCamera(dt);

    // Send multiplayer state (~25Hz when P2P open, throttled gracefully for Firebase fallback)
    if (this.isMultiplayer) {
      this.netSyncAccumulator += dt;
      if (this.netSyncAccumulator >= 0.04) {
        this.netSyncAccumulator = 0;
        const shopState = shopStore.getState();
        multiplayerClient.send({
          type: 'player_state',
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          vx: Math.round(this.player.vx),
          vy: Math.round(this.player.vy),
          seq: ++this.netStateSeq,
          angle: Number(this.player.angle.toFixed(2)),
          hp: Math.round(this.stats.hp),
          maxHp: Math.round(this.stats.maxHp),
          weapon: this.activeWeapon,
          charSkin: shopState.equippedCharSkin,
          weaponSkin: shopState.equippedWeaponSkin,
          team: this.faction,
          level: this.level,
          kills: this.kills,
          score: this.score,
          alive: this.respawnTimer <= 0 && this.stats.hp > 0,
        });
      }
    }

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.08) {
      this.hudSyncAccumulator = 0;
      this.emitHUD();
    }
  }

  private updateRemotePlayers(dt: number): void {
    const now = performance.now();
    const posAlpha = 1 - Math.exp(-15 * dt);
    const angAlpha = 1 - Math.exp(-18 * dt);

    for (const rp of this.remotePlayers.values()) {
      const ageSec = Math.max(0, Math.min(0.2, (now - rp.lastPacketAt) / 1000));
      const predX = rp.targetX + rp.vx * ageSec;
      const predY = rp.targetY + rp.vy * ageSec;

      const prevX = rp.x;
      const prevY = rp.y;
      const gap = Math.hypot(predX - rp.x, predY - rp.y);
      if (gap > 260) {
        rp.x = predX;
        rp.y = predY;
      } else {
        rp.x += (predX - rp.x) * posAlpha;
        rp.y += (predY - rp.y) * posAlpha;
      }

      const da = this.normalizeAngle(rp.targetAngle - rp.angle);
      rp.angle += da * angAlpha;

      const renderedSpeed = Math.hypot(rp.x - prevX, rp.y - prevY) / Math.max(0.001, dt);
      const motionSpeed = Math.max(renderedSpeed, Math.hypot(rp.vx, rp.vy) * 0.75);
      if (motionSpeed > 18) {
        rp.walkPhase += dt * Math.min(16, Math.max(6, motionSpeed * 0.052));
      }

      rp.swingTimer = Math.max(0, rp.swingTimer - dt);
      rp.hitFlash = Math.max(0, rp.hitFlash - dt * 6);
    }
    for (let i = this.pingMarkers.length - 1; i >= 0; i--) {
      this.pingMarkers[i].life -= dt;
      if (this.pingMarkers[i].life <= 0) this.pingMarkers.splice(i, 1);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.hitFlash = Math.max(0, p.hitFlash - dt * 6);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.attackSwingTimer = Math.max(0, p.attackSwingTimer - dt);
    p.weaponRecoilTimer = Math.max(0, p.weaponRecoilTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.frenzyTimer = Math.max(0, p.frenzyTimer - dt);
    p.squash += (1 - p.squash) * Math.min(1, dt * 14);

    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.localPingBubble) {
      this.localPingBubble.life -= dt;
      if (this.localPingBubble.life <= 0) this.localPingBubble = null;
    }
    for (const [pid, bubble] of this.remotePingBubbles.entries()) {
      bubble.life -= dt;
      if (bubble.life <= 0) this.remotePingBubbles.delete(pid);
    }

    this.squadAuraActive = false;
    if (this.isMultiplayer && !this.noBots) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.alive && rp.team === this.faction && Math.hypot(rp.x - p.x, rp.y - p.y) <= 260) {
          this.squadAuraActive = true;
          break;
        }
      }
    }

    const totalRegen = this.stats.regenPerSec + (this.squadAuraActive ? 2.0 : 0);
    if (totalRegen > 0 && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + totalRegen * dt);
    }

    for (const id of this.getWeaponOrder()) {
      const ws = this.weapons[id];
      if (ws?.reloading) {
        ws.reloadTimer -= dt;
        if (ws.reloadTimer <= 0) {
          ws.reloading = false;
          ws.ammo = WEAPONS[id].ammoMax;
        }
      }
    }

    if (this.input.usingMouse) {
      const worldMouseX = this.cam.x + (this.input.mouseScreenX - this.viewW / 2) / this.cam.zoom;
      const worldMouseY = this.cam.y + (this.input.mouseScreenY - this.viewH / 2) / this.cam.zoom;
      p.angle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
    } else if (this.input.hasAimVector) {
      p.angle = Math.atan2(this.input.aimY, this.input.aimX);
    } else if (Math.hypot(this.input.moveX, this.input.moveY) > 0.15) {
      const nearest = this.findNearestEnemy(p.x, p.y, 440);
      const targetAngle =
        nearest && this.input.firing
          ? Math.atan2(nearest.y - p.y, nearest.x - p.x)
          : Math.atan2(this.input.moveY, this.input.moveX);
      const diff = Math.atan2(Math.sin(targetAngle - p.angle), Math.cos(targetAngle - p.angle));
      p.angle += diff * Math.min(1, dt * 18);
    }

    if (this.input.dashJustPressed) {
      this.input.dashJustPressed = false;
      if (p.dashCooldown <= 0 && p.dashActiveTimer <= 0) {
        const moveMag = Math.hypot(this.input.moveX, this.input.moveY);
        const dirX = moveMag > 0.2 ? this.input.moveX / moveMag : Math.cos(p.angle);
        const dirY = moveMag > 0.2 ? this.input.moveY / moveMag : Math.sin(p.angle);
        p.dashDirX = dirX;
        p.dashDirY = dirY;
        p.dashActiveTimer = 0.18;
        p.dashCooldownMax = 2.0 * this.stats.dashCooldownMult;
        p.dashCooldown = p.dashCooldownMax;
        p.invulnTimer = Math.max(p.invulnTimer, 0.22);
        p.squash = 1.32;
        this.cam.zoom = Math.max(0.65, this.cam.zoom - 0.04);
        soundEngine.playDash();
        this.spawnBurst(p.x, p.y, 12, this.faction === 'zombie' ? '#34d399' : '#38bdf8', 190, 0.3);
      }
    }

    if (p.dashActiveTimer > 0) {
      p.dashActiveTimer -= dt;
      const dashSpeed = 760;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;

      if (this.stats.dashDamage > 0) {
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) < p.radius + e.radius + 16) {
            if (e.state !== 'stunned') {
              e.state = 'stunned';
              e.stateTimer = 1.1;
              this.damageEnemy(e, this.stats.dashDamage, p.dashDirX * 320, p.dashDirY * 320, true, false);
            }
          }
        }
      }

      if (Math.random() < 0.7) {
        this.spawnParticle(
          p.x,
          p.y,
          -p.vx * 0.15,
          -p.vy * 0.15,
          7,
          this.faction === 'zombie' ? '#10b981' : '#38bdf8',
          0.22,
          6
        );
      }
    } else {
      const bloodEventBoost = this.waveEvent?.startsWith('BLOOD FRENZY') ? 1.25 : 1;
      const frenzySpeedBoost = this.overdriveTimer > 0 ? 1.32 : p.frenzyTimer > 0 ? 1.15 : 1;
      const bossSpeedBoost =
        bossTransform.isActive()
          ? bossTransform.rageTimer > 0
            ? 1.32
            : 1.18
          : 1;
      const targetVx =
        this.input.moveX * this.stats.moveSpeed * frenzySpeedBoost * bossSpeedBoost * bloodEventBoost;
      const targetVy =
        this.input.moveY * this.stats.moveSpeed * frenzySpeedBoost * bossSpeedBoost * bloodEventBoost;
      const accel = Math.min(1, dt * 16);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;
    }

    if (Math.hypot(p.vx, p.vy) > 25) {
      p.walkPhase += dt * 13;
    }

    this.moveCircleWithCollisions(p, p.vx * dt, p.vy * dt);

    if (this.input.firing && p.attackTimer <= 0) {
      this.performPlayerAttack();
    }
  }

  private performPlayerAttack(): void {
    const p = this.player;
    const spec = WEAPONS[this.activeWeapon];
    const ws = this.weapons[this.activeWeapon];
    if (!ws || ws.reloading) return;

    const bloodEventBoost = this.waveEvent?.startsWith('BLOOD FRENZY') ? 1.25 : 1;
    const squadBoost = this.squadAuraActive ? 1.12 : 1;
    const frenzyAttackBoost =
      (this.overdriveTimer > 0 ? 1.45 : p.frenzyTimer > 0 ? 1.25 : 1) *
      bloodEventBoost *
      squadBoost;
    const rateMult =
      spec.kind === 'melee'
        ? frenzyAttackBoost
        : this.stats.fireRateMult * frenzyAttackBoost;

    if (this.isMultiplayer) {
      multiplayerClient.send({
        type: 'player_attack',
        x: p.x,
        y: p.y,
        angle: p.angle,
        weapon: spec.id,
      });
    }

    if (spec.kind === 'melee') {
      p.attackTimer = spec.cooldown / rateMult;
      p.attackSwingTimer = 0.18;
      p.swingDir *= -1;
      p.meleeComboCount = (p.meleeComboCount + 1) % 3;
      p.squash = 1.22;
      soundEngine.playWeapon(spec.id);

      const bossMeleeBoost = bossTransform.isActive() ? 1.45 : 1;
      const effectiveArc = spec.spread * this.stats.meleeArcMult * (bossTransform.isActive() ? 1.2 : 1);
      const effectiveRange = spec.range * (0.95 + this.stats.meleeArcMult * 0.08);
      const baseDamage = spec.damage * this.stats.meleeDamageMult * bossMeleeBoost;

      this.slashEffects.push({
        x: p.x,
        y: p.y,
        angle: p.angle,
        arc: effectiveArc,
        radius: effectiveRange,
        life: 0.18,
        maxLife: 0.18,
        color: this.stats.apexExecute && p.meleeComboCount === 0 ? '#f97316' : '#ef4444',
      });

      if (this.stats.apexExecute && p.meleeComboCount === 0) {
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          ownerTeam: this.faction,
          x: p.x + Math.cos(p.angle) * 24,
          y: p.y + Math.sin(p.angle) * 24,
          vx: Math.cos(p.angle) * 680,
          vy: Math.sin(p.angle) * 680,
          radius: 18,
          damage: baseDamage * 0.85,
          life: 0.55,
          maxLife: 0.55,
          pierceLeft: 5,
          hitEnemyIds: [],
          color: '#fb923c',
          trailColor: '#f97316',
          kind: 'spine',
          knockback: 260,
          appliesAcid: this.stats.acidDps > 0,
        });
      }

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= effectiveRange + e.radius) {
          const angleToEnemy = Math.atan2(dy, dx);
          const diff = Math.abs(this.normalizeAngle(angleToEnemy - p.angle));
          if (diff <= effectiveArc * 0.52 || dist < p.radius + e.radius + 10) {
            hitAny = true;
            const kbX = (dx / Math.max(1, dist)) * spec.knockback;
            const kbY = (dy / Math.max(1, dist)) * spec.knockback;
            const isExec = this.stats.apexExecute && e.hp / e.maxHp <= 0.22 && e.kind !== 'exterminator';
            this.damageEnemy(e, isExec ? e.hp + 50 : baseDamage, kbX, kbY, isExec, true);
            if (isExec) {
              this.spawnFloatingText(e.x, e.y - 24, 'EXECUTE!', '#fb923c', 1.15);
            }
          }
        }
      }

      // PvP melee hit check
      if (this.isMultiplayer) {
        for (const rp of this.remotePlayers.values()) {
          if (!rp.alive || rp.team === this.faction) continue;
          const dx = rp.x - p.x;
          const dy = rp.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= effectiveRange + 20) {
            const diff = Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - p.angle));
            if (diff <= effectiveArc * 0.52) {
              hitAny = true;
              rp.hitFlash = 1;
              multiplayerClient.send({
                type: 'pvp_hit',
                targetId: rp.id,
                damage: Math.round(baseDamage),
                weapon: spec.name,
              });
            }
          }
        }
      }

      for (const barrel of this.barrels) {
        if (barrel.exploded) continue;
        const dx = barrel.x - p.x;
        const dy = barrel.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= effectiveRange + barrel.radius) {
          const diff = Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - p.angle));
          if (diff <= effectiveArc * 0.55) {
            this.damageBarrel(barrel, baseDamage);
          }
        }
      }

      if (hitAny) {
        this.cam.shake = Math.max(this.cam.shake, 4.5);
        soundEngine.playMeleeImpact(spec.damage >= 60);
      }
      return;
    }

    if (ws.ammo <= 0) {
      this.triggerReload();
      return;
    }

    ws.ammo -= 1;
    p.attackTimer = spec.cooldown / rateMult;
    p.weaponRecoilMax = Math.min(0.18, Math.max(0.08, spec.cooldown * 0.85));
    p.weaponRecoilTimer = p.weaponRecoilMax;
    p.squash = 0.88;
    soundEngine.playWeapon(spec.id);
    this.cam.shake = Math.max(
      this.cam.shake,
      spec.id === 'spine_railgun' || spec.id === 'laser_rifle' ? 6.5 : 2.5
    );

    const muzzleX = p.x + Math.cos(p.angle) * 28;
    const muzzleY = p.y + Math.sin(p.angle) * 28;
    this.spawnBurst(muzzleX, muzzleY, spec.id === 'rocket_launcher' ? 12 : 5, spec.accentColor, 180, 0.16);

    const shotCount = spec.pellets + (this.stats.twinShot ? 1 : 0);
    for (let i = 0; i < shotCount; i++) {
      const spreadOffset = (Math.random() - 0.5) * spec.spread;
      const a = p.angle + spreadOffset;
      const life = spec.range / spec.projectileSpeed;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        ownerTeam: this.faction,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * spec.projectileSpeed,
        vy: Math.sin(a) * spec.projectileSpeed,
        radius:
          spec.id === 'rocket_launcher'
            ? 8.5
            : spec.id === 'plasma_cannon'
              ? 8
              : spec.id === 'spine_railgun' || spec.id === 'laser_rifle'
                ? 6
                : spec.id === 'acid_spitter' || spec.id === 'pyro_thrower'
                  ? 5.5
                  : 4,
        damage: spec.damage * this.stats.rangedDamageMult * (bossTransform.isActive() ? 1.45 : 1),
        life,
        maxLife: life,
        pierceLeft: spec.pierce + this.stats.bonusPierce,
        hitEnemyIds: [],
        color: spec.accentColor,
        trailColor: spec.color,
        kind:
          spec.id === 'rocket_launcher'
            ? 'rocket'
            : spec.id === 'plasma_cannon'
              ? 'plasma'
              : spec.id === 'acid_spitter'
                ? 'acid'
                : spec.id === 'spine_railgun' || spec.id === 'laser_rifle'
                  ? 'spine'
                  : spec.id === 'bio_scattergun' || spec.id === 'riot_shotgun'
                    ? 'pellet'
                    : 'bullet',
        knockback: spec.knockback,
        appliesAcid: (spec.acidChance ?? 0) > 0 || this.stats.acidDps > 0,
        blastRadius:
          spec.id === 'rocket_launcher'
            ? 140
            : spec.id === 'plasma_cannon'
              ? 78
              : undefined,
      });
    }

    if (ws.ammo <= 0) {
      this.triggerReload();
    }
  }

  private updateOrbitingShields(dt: number): void {
    if (!this.stats.boneShieldOrbit) return;
    this.player.orbitAngle += dt * 3.4;

    for (let s = 0; s < 3; s++) {
      const a = this.player.orbitAngle + (s * Math.PI * 2) / 3;
      const sx = this.player.x + Math.cos(a) * 44;
      const sy = this.player.y + Math.sin(a) * 44;

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        if (proj.fromPlayer || proj.kind === 'enemy_grenade') continue;
        if (Math.hypot(proj.x - sx, proj.y - sy) < proj.radius + 11) {
          this.spawnBurst(sx, sy, 5, '#e2e8f0', 140, 0.2);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateSporeAura(dt: number): void {
    if (this.stats.sporeRadius <= 0) return;
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (dist <= this.stats.sporeRadius + e.radius) {
        e.slowTimer = Math.max(e.slowTimer, 0.35);
        e.hp -= this.stats.sporeDps * dt;
        if (e.hp <= 0) {
          this.handleEnemyKilled(e, true);
        }
      }
    }
  }

  private updateWaves(dt: number): void {
    const maxConcurrent = Math.min(9, 4 + this.wave);
    if (this.waveRemainingToSpawn > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0 && this.enemies.length < maxConcurrent) {
        const room = maxConcurrent - this.enemies.length;
        const batch = Math.min(this.waveRemainingToSpawn, room, this.wave >= 3 ? 2 : 1);
        for (let i = 0; i < batch; i++) {
          this.spawnEnemy(this.pickEnemyKindForWave(this.wave));
          this.waveRemainingToSpawn -= 1;
        }
        const baseInterval = Math.max(0.75, 1.55 - this.wave * 0.08);
        this.waveSpawnTimer = baseInterval;
      }
    } else if (this.enemies.length === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.4) {
        this.waveClearDelay = 0;
        this.beginWave(this.wave + 1);
      }
    }
  }

  private pickEnemyKindForWave(wave: number): EnemyKind {
    const r = Math.random();
    if (this.faction === 'human') {
      if (wave === 1) return r < 0.7 ? 'feral_shambler' : 'feral_runner';
      if (r < 0.45) return 'feral_shambler';
      if (r < 0.8) return 'feral_runner';
      return 'feral_brute';
    }

    if (wave === 1) {
      return r < 0.72 ? 'scout' : 'shotgunner';
    }
    if (wave === 2) {
      if (r < 0.34) return 'scout';
      if (r < 0.6) return 'shotgunner';
      if (r < 0.82) return 'riot_shield';
      return 'medic';
    }
    if (wave === 3) {
      if (r < 0.2) return 'scout';
      if (r < 0.36) return 'shotgunner';
      if (r < 0.5) return 'riot_shield';
      if (r < 0.64) return 'medic';
      if (r < 0.78) return 'jetpack';
      if (r < 0.9) return 'sniper';
      if (r < 0.96) return 'pyro';
      return 'bomber';
    }
    if (r < 0.14) return 'scout';
    if (r < 0.26) return 'shotgunner';
    if (r < 0.38) return 'riot_shield';
    if (r < 0.5) return 'medic';
    if (r < 0.64) return 'jetpack';
    if (r < 0.76) return 'rocket_trooper';
    if (r < 0.84) return 'sniper';
    if (r < 0.91) return 'pyro';
    if (r < 0.96) return 'bomber';
    return 'grenadier';
  }

  private spawnEnemy(kind: EnemyKind): void {
    let x = 100;
    let y = 100;
    for (let attempt = 0; attempt < 15; attempt++) {
      const side = Math.floor(Math.random() * 4);
      const margin = 60;
      const spreadX = Math.max(460, (this.viewW / this.cam.zoom) * 0.56);
      const spreadY = Math.max(360, (this.viewH / this.cam.zoom) * 0.56);
      if (side === 0) {
        x = this.player.x + (Math.random() * 2 - 1) * spreadX;
        y = this.player.y - spreadY;
      } else if (side === 1) {
        x = this.player.x + spreadX;
        y = this.player.y + (Math.random() * 2 - 1) * spreadY;
      } else if (side === 2) {
        x = this.player.x + (Math.random() * 2 - 1) * spreadX;
        y = this.player.y + spreadY;
      } else {
        x = this.player.x - spreadX;
        y = this.player.y + (Math.random() * 2 - 1) * spreadY;
      }
      x = Math.max(margin, Math.min(WORLD_WIDTH - margin, x));
      y = Math.max(margin, Math.min(WORLD_HEIGHT - margin, y));
      if (!this.collidesWithObstacles(x, y, 26) && Math.hypot(x - this.player.x, y - this.player.y) > 340) {
        break;
      }
    }

    const scale = 1 + (this.wave - 1) * 0.16;
    const specs: Record<
      EnemyKind,
      { hp: number; speed: number; radius: number; windup: number; xp: number; score: number; label: string }
    > = {
      scout: { hp: 50, speed: 155, radius: 16, windup: 0.48, xp: 14, score: 50, label: 'Scout' },
      shotgunner: { hp: 90, speed: 125, radius: 19, windup: 0.65, xp: 22, score: 85, label: 'Breacher' },
      sniper: { hp: 62, speed: 112, radius: 16, windup: 0.95, xp: 24, score: 100, label: 'Marksman' },
      pyro: { hp: 112, speed: 132, radius: 19, windup: 0.55, xp: 28, score: 120, label: 'Pyro' },
      grenadier: { hp: 102, speed: 108, radius: 19, windup: 0.8, xp: 30, score: 135, label: 'Grenadier' },
      riot_shield: { hp: 165, speed: 110, radius: 21, windup: 0.55, xp: 32, score: 145, label: 'Riot Shield' },
      medic: { hp: 92, speed: 136, radius: 17, windup: 0.6, xp: 28, score: 125, label: 'Combat Medic' },
      jetpack: { hp: 78, speed: 218, radius: 16, windup: 0.42, xp: 30, score: 130, label: 'Jetpack' },
      rocket_trooper: { hp: 126, speed: 104, radius: 20, windup: 0.92, xp: 36, score: 160, label: 'RPG Heavy' },
      exterminator: { hp: 540, speed: 96, radius: 30, windup: 0.85, xp: 110, score: 500, label: 'Exterminator' },
      feral_shambler: { hp: 64, speed: 142, radius: 17, windup: 0.35, xp: 15, score: 55, label: 'Shambler' },
      feral_runner: { hp: 48, speed: 215, radius: 15, windup: 0.25, xp: 18, score: 70, label: 'Runner' },
      feral_brute: { hp: 165, speed: 118, radius: 23, windup: 0.5, xp: 34, score: 140, label: 'Zombie Brute' },
      bomber: { hp: 58, speed: 225, radius: 16, windup: 0.25, xp: 26, score: 120, label: 'Suicide Bomber' },
      human_commander: { hp: 1200, speed: 128, radius: 32, windup: 0.6, xp: 180, score: 800, label: 'Elite Commander' },
      mutation_king: { hp: 1500, speed: 118, radius: 36, windup: 0.55, xp: 200, score: 900, label: 'Mutation King' },
    };

    const s = specs[kind];
    const isBoss = kind === 'human_commander' || kind === 'mutation_king';
    if (isBoss) {
      soundEngine.playBossArrival(kind === 'mutation_king');
      this.cam.shake = Math.max(this.cam.shake, 15);
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 60,
        kind === 'mutation_king'
          ? 'BOSS ARRIVAL: MUTATION KING!'
          : 'BOSS ARRIVAL: ELITE COMMANDER!',
        kind === 'mutation_king' ? '#4ade80' : '#ef4444',
        1.4
      );
    }

    this.enemies.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: s.radius,
      hp: Math.round(s.hp * scale),
      maxHp: Math.round(s.hp * scale),
      speed: s.speed,
      angle: Math.atan2(this.player.y - y, this.player.x - x),
      state: 'chase',
      stateTimer: 0.7 + Math.random() * 0.6,
      windupDuration: s.windup,
      hitFlash: 0,
      squash: 1,
      acidTimer: 0,
      acidDps: 0,
      slowTimer: 0,
      targetX: this.player.x,
      targetY: this.player.y,
      burstLeft: 0,
      xpValue: s.xp,
      scoreValue: s.score,
      label: s.label,
      arrivalTimer: isBoss ? 1.6 : 0,
      arrivalDuration: isBoss ? 1.6 : 0,
    });
  }

  private getMaxAllies(): number {
    return (
      4 +
      Math.floor(this.level / 2) +
      (this.stats.plagueChain ? 2 : 0) +
      (this.stats.apexExecute ? 1 : 0) +
      shopStore.getCombinedBonuses().extraAllies
    );
  }

  private spawnAllyUnit(
    x: number,
    y: number,
    faction: Faction,
    kind: AllyZombie['kind']
  ): void {
    const specs: Record<
      AllyZombie['kind'],
      { hp: number; speed: number; radius: number }
    > = {
      shambler: { hp: 78 + this.wave * 10, speed: 160, radius: 17 },
      runner: { hp: 60 + this.wave * 8, speed: 218, radius: 15 },
      brute: { hp: 150 + this.wave * 18, speed: 132, radius: 22 },
      trooper: { hp: 95 + this.wave * 12, speed: 155, radius: 17 },
    };
    const s = specs[kind];
    this.allies.push({
      id: this.nextId++,
      faction,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: s.radius,
      hp: s.hp,
      maxHp: s.hp,
      speed: s.speed,
      angle: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * Math.PI * 2,
      attackTimer: 0,
      hitFlash: 0,
      squash: 1,
    });

    this.checkAchievements({ alliesCount: this.allies.length });
  }

  private updateAllies(dt: number): void {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.hitFlash = Math.max(0, a.hitFlash - dt * 6);
      a.attackTimer = Math.max(0, a.attackTimer - dt);
      a.squash += (1 - a.squash) * Math.min(1, dt * 12);

      const target = this.findNearestEnemy(a.x, a.y, 1400);
      let moveDirX = 0;
      let moveDirY = 0;

      if (target) {
        const dx = target.x - a.x;
        const dy = target.y - a.y;
        const dist = Math.hypot(dx, dy);
        a.angle = Math.atan2(dy, dx);

        if (a.faction === 'human') {
          if (dist > 250) {
            moveDirX = dx / Math.max(1, dist);
            moveDirY = dy / Math.max(1, dist);
          } else if (dist < 140) {
            moveDirX = -dx / Math.max(1, dist);
            moveDirY = -dy / Math.max(1, dist);
          }
          if (a.attackTimer <= 0 && dist < 440) {
            a.attackTimer = 0.52;
            const muzzleX = a.x + Math.cos(a.angle) * 20;
            const muzzleY = a.y + Math.sin(a.angle) * 20;
            this.projectiles.push({
              id: this.nextId++,
              fromPlayer: true,
              ownerTeam: 'human',
              x: muzzleX,
              y: muzzleY,
              vx: Math.cos(a.angle) * 860,
              vy: Math.sin(a.angle) * 860,
              radius: 4,
              damage: 20,
              life: 0.65,
              maxLife: 0.65,
              pierceLeft: 1,
              hitEnemyIds: [],
              color: '#bae6fd',
              trailColor: '#38bdf8',
              kind: 'bullet',
              knockback: 90,
            });
          }
        } else {
          if (dist > a.radius + target.radius + 8) {
            moveDirX = dx / Math.max(1, dist);
            moveDirY = dy / Math.max(1, dist);
          } else if (a.attackTimer <= 0) {
            a.attackTimer = a.kind === 'runner' ? 0.44 : 0.68;
            a.squash = 1.24;
            const dmg = a.kind === 'brute' ? 32 : a.kind === 'runner' ? 20 : 24;
            this.damageEnemy(
              target,
              dmg,
              (dx / Math.max(1, dist)) * 120,
              (dy / Math.max(1, dist)) * 120,
              false,
              true
            );
            this.slashEffects.push({
              x: a.x,
              y: a.y,
              angle: a.angle,
              arc: 1.1,
              radius: a.radius + 20,
              life: 0.14,
              maxLife: 0.14,
              color: '#4ade80',
            });
          }
        }
      } else {
        const angleOffset = (a.id % 6) * ((Math.PI * 2) / 6);
        const followX = this.player.x + Math.cos(angleOffset) * 78;
        const followY = this.player.y + Math.sin(angleOffset) * 78;
        const dx = followX - a.x;
        const dy = followY - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 22) {
          a.angle = Math.atan2(dy, dx);
          moveDirX = dx / dist;
          moveDirY = dy / dist;
        }
      }

      for (const other of this.allies) {
        if (other === a) continue;
        const ox = a.x - other.x;
        const oy = a.y - other.y;
        const od = Math.hypot(ox, oy);
        if (od > 0 && od < a.radius + other.radius + 10) {
          moveDirX += (ox / od) * 0.85;
          moveDirY += (oy / od) * 0.85;
        }
      }

      const mag = Math.hypot(moveDirX, moveDirY);
      if (mag > 0.05) {
        a.vx = (moveDirX / mag) * a.speed;
        a.vy = (moveDirY / mag) * a.speed;
        a.walkPhase += dt * 11;
      } else {
        a.vx = 0;
        a.vy = 0;
      }

      this.moveCircleWithCollisions(a, a.vx * dt, a.vy * dt);
    }
  }

  private updateEnemies(dt: number): void {
    bossTransform.tick(dt);
    if (bossTransform.isActive()) {
      // Passive Boss Aura: Toxic Cloud (Zombie) / Focus Fire Pulse (Human)
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (this.faction === 'zombie' && d < 125) {
          e.hp -= 28 * dt;
        } else if (this.faction === 'human' && d < 165) {
          e.hp -= 24 * dt;
        }
      }
    }
    // Unified Boss Arrival & Telegraphed Special Attacks Loop
    for (const e of this.enemies) {
      if (e.kind !== 'human_commander' && e.kind !== 'mutation_king') continue;

      if (e.arrivalTimer && e.arrivalTimer > 0) {
        e.arrivalTimer = Math.max(0, e.arrivalTimer - dt);
        if (Math.random() < 0.55) {
          this.spawnParticle(
            e.x + (Math.random() - 0.5) * 40,
            e.y + (Math.random() - 0.5) * 40,
            (Math.random() - 0.5) * 140,
            (Math.random() - 0.5) * 140,
            4,
            e.kind === 'mutation_king' ? '#4ade80' : '#38bdf8',
            0.35,
            4
          );
        }
        if (e.arrivalTimer <= 0) {
          this.cam.shake = Math.max(this.cam.shake, 18);
          soundEngine.playBossSpecial('slam');
          const c = e.kind === 'mutation_king' ? '#4ade80' : '#ef4444';
          this.spawnRing(e.x, e.y, 195, c);
          this.spawnBurst(e.x, e.y, 34, c, 340, 0.55);
        }
        continue;
      }

      const bs = getBossState(e.id);
      bs.shieldTimer = Math.max(0, bs.shieldTimer - dt);
      bs.rageTimer = Math.max(0, bs.rageTimer - dt);
      bs.cloudTimer = Math.max(0, bs.cloudTimer - dt);

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      if (e.kind === 'mutation_king') {
        e.speed = bs.rageTimer > 0 ? 175 : 118;
        if (bs.cloudTimer > 0 && dist < e.radius + 78 && Math.random() < dt * 2.5) {
          this.damagePlayer(6, 'Toxic Cloud');
        }
      }

      if (bs.pendingAttack) {
        bs.telegraphTimer -= dt;
        if (bs.telegraphTimer <= 0) {
          const atk = bs.pendingAttack;
          bs.pendingAttack = null;
          e.telegraphKind = null;
          const tAng = e.telegraphAngle ?? ang;
          const tx = e.telegraphX ?? this.player.x;
          const ty = e.telegraphY ?? this.player.y;

          if (e.kind === 'human_commander') {
            if (atk === 'missile') {
              soundEngine.playBossSpecial('missile');
              this.spawnFloatingText(e.x, e.y - 46, 'MISSILE BARRAGE!', '#f97316', 1.2);
              for (let k = -2; k <= 2; k++) {
                this.projectiles.push({
                  id: this.nextId++,
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(tAng + k * 0.22) * 540,
                  vy: Math.sin(tAng + k * 0.22) * 540,
                  damage: 20,
                  radius: 7.5,
                  life: 1.45,
                  maxLife: 1.45,
                  fromPlayer: false,
                  ownerTeam: 'human',
                  pierceLeft: 1,
                  hitEnemyIds: [],
                  color: '#f97316',
                  trailColor: '#fb923c',
                  kind: 'enemy_bullet',
                  knockback: 120,
                });
              }
            } else if (atk === 'laser') {
              soundEngine.playBossSpecial('laser');
              this.spawnFloatingText(e.x, e.y - 46, 'HYPER-LASER SWEEP!', '#38bdf8', 1.2);
              for (let k = -3; k <= 3; k++) {
                this.projectiles.push({
                  id: this.nextId++,
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(tAng + k * 0.11) * 790,
                  vy: Math.sin(tAng + k * 0.11) * 790,
                  damage: 16,
                  radius: 5.5,
                  life: 1.05,
                  maxLife: 1.05,
                  fromPlayer: false,
                  ownerTeam: 'human',
                  pierceLeft: 1,
                  hitEnemyIds: [],
                  color: '#38bdf8',
                  trailColor: '#7dd3fc',
                  kind: 'enemy_bullet',
                  knockback: 80,
                });
              }
            } else if (atk === 'slam') {
              soundEngine.playBossSpecial('slam');
              this.spawnFloatingText(e.x, e.y - 46, 'SHOCKWAVE SLAM!', '#ef4444', 1.2);
              e.x = Math.max(70, Math.min(WORLD_WIDTH - 70, e.x + Math.cos(tAng) * 145));
              e.y = Math.max(70, Math.min(WORLD_HEIGHT - 70, e.y + Math.sin(tAng) * 145));
              this.cam.shake = Math.max(this.cam.shake, 12);
              this.spawnRing(e.x, e.y, 180, '#ef4444');
              this.spawnBurst(e.x, e.y, 26, '#f97316', 290, 0.45);
              if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < 185) {
                this.damagePlayer(28, 'Commander Slam');
              }
            } else if (atk === 'shield') {
              soundEngine.playBossSpecial('shield');
              bs.shieldTimer = 4.2;
              this.spawnFloatingText(e.x, e.y - 46, 'AEGIS HEX SHIELD!', '#38bdf8', 1.2);
              for (let k = 0; k < 10; k++) {
                const a = (Math.PI * 2 * k) / 10;
                this.spawnEnemyProjectile(e.x, e.y, a, 430, 12, 1.1, '#38bdf8', 'enemy_bullet', 5);
              }
            } else if (atk === 'orbital_strike') {
              soundEngine.playBossSpecial('orbital');
              this.spawnFloatingText(e.x, e.y - 46, 'ORBITAL ARTILLERY!', '#ef4444', 1.25);
              for (let k = -2; k <= 2; k++) {
                const ox = tx + k * 68;
                const oy = ty + (k % 2 === 0 ? 0 : 48);
                this.detonateExplosion(ox, oy, 64, 24, false);
              }
            } else {
              // drone_summon
              soundEngine.playBossSpecial('shield');
              this.spawnFloatingText(e.x, e.y - 46, 'STRIKE TEAM DROP!', '#38bdf8', 1.2);
              if (this.enemies.length < 14) {
                this.spawnEnemy('jetpack');
                this.spawnEnemy('riot_shield');
              }
            }
          } else {
            // Mutation King specials
            if (atk === 'acid_nova') {
              soundEngine.playBossSpecial('nova');
              this.spawnFloatingText(e.x, e.y - 46, 'VENOM SPORE NOVA!', '#4ade80', 1.2);
              this.spawnAcidPool(e.x, e.y, 85, 16, 4.0);
              for (let k = 0; k < 12; k++) {
                const a = (Math.PI * 2 * k) / 12;
                this.projectiles.push({
                  id: this.nextId++,
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(a) * 440,
                  vy: Math.sin(a) * 440,
                  damage: 17,
                  radius: 8,
                  life: 1.35,
                  maxLife: 1.35,
                  fromPlayer: false,
                  ownerTeam: 'zombie',
                  pierceLeft: 1,
                  hitEnemyIds: [],
                  color: '#4ade80',
                  trailColor: '#86efac',
                  kind: 'enemy_bullet',
                  knockback: 90,
                });
              }
            } else if (atk === 'leap') {
              soundEngine.playBossSpecial('slam');
              this.spawnFloatingText(e.x, e.y - 46, 'TITAN LEAP SLAM!', '#a3e635', 1.25);
              e.x = Math.max(70, Math.min(WORLD_WIDTH - 70, tx));
              e.y = Math.max(70, Math.min(WORLD_HEIGHT - 70, ty));
              this.cam.shake = Math.max(this.cam.shake, 13);
              this.spawnRing(e.x, e.y, 175, '#4ade80');
              this.spawnBurst(e.x, e.y, 28, '#22c55e', 300, 0.45);
              if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < 175) {
                this.damagePlayer(30, 'Titan Leap Slam');
              }
            } else if (atk === 'bone_fan') {
              soundEngine.playBossSpecial('missile');
              this.spawnFloatingText(e.x, e.y - 46, 'BONE LANCE VOLLEY!', '#bef264', 1.2);
              for (let k = -2; k <= 2; k++) {
                this.spawnEnemyProjectile(e.x, e.y, tAng + k * 0.18, 620, 18, 1.2, '#e2e8f0', 'enemy_bullet', 6.5);
              }
            } else if (atk === 'shockwave_roar') {
              soundEngine.playBossSpecial('roar');
              this.spawnFloatingText(e.x, e.y - 46, 'SEISMIC ROAR!', '#bef264', 1.25);
              this.spawnRing(e.x, e.y, e.radius + 110, '#a3e635');
              if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < e.radius + 110) {
                this.damagePlayer(22, 'Seismic Roar');
              }
              for (let k = 0; k < 8; k++) {
                const a = tAng + (Math.PI * 2 * k) / 8;
                this.spawnEnemyProjectile(e.x, e.y, a, 510, 15, 1.15, '#bef264', 'enemy_bullet', 6);
              }
            } else if (atk === 'horde_summon') {
              soundEngine.playBossSpecial('heal');
              e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.08));
              this.spawnFloatingText(e.x, e.y - 46, 'PLAGUE HORDE SUMMON!', '#4ade80', 1.2);
              if (this.enemies.length < 14) {
                this.spawnEnemy('feral_runner');
                this.spawnEnemy('feral_runner');
                this.spawnEnemy('feral_brute');
              }
            } else {
              soundEngine.playBossSpecial('roar');
              bs.rageTimer = 4.8;
              bs.cloudTimer = 4.8;
              this.spawnRing(e.x, e.y, 140, '#a3e635');
              this.spawnFloatingText(e.x, e.y - 46, 'APEX PLAGUE RAGE!', '#bef264', 1.25);
            }
          }
          bs.abilityCooldown = 2.6;
        }
      } else {
        bs.abilityCooldown -= dt;
        if (bs.abilityCooldown <= 0) {
          const atk: Enemy['telegraphKind'] =
            e.kind === 'human_commander'
              ? (['missile', 'laser', 'slam', 'shield', 'orbital_strike', 'drone_summon'] as const)[
                  Math.floor(Math.random() * 6)
                ]
              : (['acid_nova', 'leap', 'bone_fan', 'rage', 'shockwave_roar', 'horde_summon'] as const)[
                  Math.floor(Math.random() * 6)
                ];
          bs.pendingAttack = atk;
          bs.telegraphTimer = atk === 'shield' || atk === 'rage' ? 0.35 : atk === 'orbital_strike' ? 0.85 : 0.62;
          e.telegraphKind = atk;
          e.telegraphX = this.player.x;
          e.telegraphY = this.player.y;
          e.telegraphAngle = ang;
        }
      }
    }
    for (let bi = this.enemies.length - 1; bi >= 0; bi--) {
      const e = this.enemies[bi];
      if (e.kind !== 'bomber') continue;
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (e.state !== 'windup' && dist < 82 && this.respawnTimer <= 0) {
        e.state = 'windup';
        e.windupDuration = 0.68;
        e.stateTimer = 0.68;
        e.vx = 0;
        e.vy = 0;
        soundEngine.playUiSelect();
        this.spawnFloatingText(e.x, e.y - 26, 'DETONATING!', '#facc15', 1.0);
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 10);
        e.vy *= Math.max(0, 1 - dt * 10);
        if (e.stateTimer <= 0) {
          this.spawnRing(e.x, e.y, 130, '#ef4444');
          this.spawnBurst(e.x, e.y, 26, '#f97316', 310, 0.45);
          this.cam.shake = Math.max(this.cam.shake, 14);
          soundEngine.playExplosion();
          if (dist < 126 && this.respawnTimer <= 0) {
            this.damagePlayer(Math.round(28 + this.wave * 3), 'Suicide Bomber');
          }
          this.enemies.splice(bi, 1);
        }
      }
    }
    const p = this.player;

    for (let idx = this.enemies.length - 1; idx >= 0; idx--) {
      const e = this.enemies[idx];
      if (e.arrivalTimer && e.arrivalTimer > 0) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      e.squash += (1 - e.squash) * Math.min(1, dt * 12);
      e.slowTimer = Math.max(0, e.slowTimer - dt);

      if (e.acidTimer > 0) {
        e.acidTimer -= dt;
        e.hp -= e.acidDps * dt;
        if (Math.random() < 0.25) {
          this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 35, -30, 3.5, '#34d399', 0.35, 3);
        }
        if (e.hp <= 0) {
          this.handleEnemyKilled(e, true);
          continue;
        }
      }

      let targetX = p.x;
      let targetY = p.y;
      let targetAlly: AllyZombie | null = null;
      let bestDist = Math.hypot(p.x - e.x, p.y - e.y);
      for (const ally of this.allies) {
        const ad = Math.hypot(ally.x - e.x, ally.y - e.y);
        if (ad < bestDist * 0.92) {
          bestDist = ad;
          targetX = ally.x;
          targetY = ally.y;
          targetAlly = ally;
        }
      }

      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.hypot(dx, dy);
      const desiredAngle = Math.atan2(dy, dx);

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 8);
        e.vy *= Math.max(0, 1 - dt * 8);
        this.moveCircleWithCollisions(e, e.vx * dt, e.vy * dt);
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.stateTimer = 0.5;
        }
        continue;
      }

      const isZombieEnemy =
        e.kind === 'feral_shambler' || e.kind === 'feral_runner' || e.kind === 'feral_brute';

      if (isZombieEnemy) {
        e.angle = desiredAngle;
        const slowFactor = e.slowTimer > 0 ? 0.72 : 1;
        if (dist > e.radius + 22) {
          e.vx = (dx / Math.max(1, dist)) * e.speed * slowFactor;
          e.vy = (dy / Math.max(1, dist)) * e.speed * slowFactor;
        } else {
          e.vx = 0;
          e.vy = 0;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.stateTimer = e.kind === 'feral_runner' ? 0.55 : 0.8;
            e.squash = 1.24;
            const dmg = e.kind === 'feral_brute' ? 22 : e.kind === 'feral_runner' ? 12 : 14;
            if (targetAlly) {
              targetAlly.hp -= dmg;
              targetAlly.hitFlash = 1;
              if (targetAlly.hp <= 0) {
                const ai = this.allies.indexOf(targetAlly);
                if (ai !== -1) this.allies.splice(ai, 1);
              }
            } else {
              this.damagePlayer(dmg);
            }
          }
        }
        this.moveCircleWithCollisions(e, e.vx * dt, e.vy * dt);
        continue;
      }

      const preferredRange =
        e.kind === 'sniper' || e.kind === 'rocket_trooper'
          ? 450
          : e.kind === 'grenadier'
            ? 380
            : e.kind === 'medic'
              ? 330
              : e.kind === 'riot_shield'
                ? 175
                : e.kind === 'jetpack'
                  ? 230
                  : e.kind === 'pyro'
                    ? 150
                    : e.kind === 'shotgunner'
                      ? 210
                      : e.kind === 'exterminator'
                        ? 290
                        : 280;

      const slowFactor = e.slowTimer > 0 ? 0.72 : 1;

      if (e.state === 'chase') {
        e.angle = desiredAngle;
        let moveDirX = 0;
        let moveDirY = 0;
        if (dist > preferredRange + 35) {
          moveDirX = dx / Math.max(1, dist);
          moveDirY = dy / Math.max(1, dist);
        } else if (dist < preferredRange - 55) {
          moveDirX = -dx / Math.max(1, dist);
          moveDirY = -dy / Math.max(1, dist);
        } else {
          const strafeSign = Math.sin(performance.now() * 0.0018 + e.id) >= 0 ? 1 : -1; if (e.hp < e.maxHp * 0.35) { moveDirX -= (dx / Math.max(1, dist)) * 0.55; moveDirY -= (dy / Math.max(1, dist)) * 0.55; } if (e.hitFlash > 0.25) { moveDirX += (-dy / Math.max(1, dist)) * strafeSign * 0.9; moveDirY += (dx / Math.max(1, dist)) * strafeSign * 0.9; }
          moveDirX = (-dy / Math.max(1, dist)) * strafeSign * 0.7;
          moveDirY = (dx / Math.max(1, dist)) * strafeSign * 0.7;
        }

        for (const other of this.enemies) {
          if (other === e) continue;
          const ox = e.x - other.x;
          const oy = e.y - other.y;
          const od = Math.hypot(ox, oy);
          const minSep = e.radius + other.radius + 8;
          if (od > 0 && od < minSep) {
            moveDirX += (ox / od) * 0.9;
            moveDirY += (oy / od) * 0.9;
          }
        }

        const mag = Math.hypot(moveDirX, moveDirY);
        if (mag > 0.05) {
          e.vx = (moveDirX / mag) * e.speed * slowFactor;
          e.vy = (moveDirY / mag) * e.speed * slowFactor;
        } else {
          e.vx = 0;
          e.vy = 0;
        }

        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && dist <= preferredRange + 170) {
          e.state = 'windup';
          e.stateTimer = e.windupDuration;
          e.targetX = targetX;
          e.targetY = targetY;
          e.vx = 0;
          e.vy = 0;
        }
      } else if (e.state === 'windup') {
        if (e.kind === 'bomber') {
          continue;
        }
        if (e.kind !== 'sniper' || e.stateTimer > 0.28) {
          e.angle = desiredAngle;
          e.targetX = targetX;
          e.targetY = targetY;
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          this.fireEnemyWeapon(e);
          e.state = 'cooldown';
          e.stateTimer =
            e.kind === 'exterminator'
              ? 1.25
              : e.kind === 'pyro'
                ? 0.9
                : e.kind === 'sniper'
                  ? 1.7
                  : 1.15;
        }
      } else if (e.state === 'cooldown') {
        e.stateTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 6);
        e.vy *= Math.max(0, 1 - dt * 6);
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.stateTimer = 0.65 + Math.random() * 0.6;
        }
      }

      this.moveCircleWithCollisions(e, e.vx * dt, e.vy * dt);
    }
  }

  private fireEnemyWeapon(e: Enemy): void {
    const muzzleX = e.x + Math.cos(e.angle) * (e.radius + 8);
    const muzzleY = e.y + Math.sin(e.angle) * (e.radius + 8);
    e.squash = 0.85;

    if (e.kind === 'scout') {
      soundEngine.playEnemyShot(false);
      this.spawnEnemyProjectile(muzzleX, muzzleY, e.angle, 480, 12, 1.4, '#f87171', 'enemy_bullet', 5);
    } else if (e.kind === 'shotgunner') {
      soundEngine.playEnemyShot(true);
      for (let i = -2; i <= 2; i++) {
        this.spawnEnemyProjectile(
          muzzleX,
          muzzleY,
          e.angle + i * 0.11,
          440,
          9,
          0.95,
          '#fb923c',
          'enemy_bullet',
          4
        );
      }
    } else if (e.kind === 'sniper') {
      soundEngine.playEnemyShot(true);
      this.spawnEnemyProjectile(muzzleX, muzzleY, e.angle, 940, 24, 1.4, '#f43f5e', 'enemy_bullet', 6);
    } else if (e.kind === 'pyro') {
      soundEngine.playEnemyShot(false);
      for (let i = -1; i <= 1; i++) {
        this.spawnEnemyProjectile(
          muzzleX,
          muzzleY,
          e.angle + i * 0.15,
          310,
          10,
          0.55,
          '#fbbf24',
          'enemy_flame',
          9
        );
      }
    } else if (e.kind === 'grenadier') {
      soundEngine.playEnemyShot(true);
      const flightTime = 0.95;
      const tx = e.targetX;
      const ty = e.targetY;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: false,
        ownerTeam: this.faction === 'zombie' ? 'human' : 'zombie',
        x: muzzleX,
        y: muzzleY,
        vx: (tx - muzzleX) / flightTime,
        vy: (ty - muzzleY) / flightTime,
        radius: 8,
        damage: 24,
        life: flightTime,
        maxLife: flightTime,
        pierceLeft: 1,
        hitEnemyIds: [],
        color: '#facc15',
        trailColor: '#ef4444',
        kind: 'enemy_grenade',
        knockback: 220,
        startX: muzzleX,
        startY: muzzleY,
        targetX: tx,
        targetY: ty,
        blastRadius: 78,
      });
    } else if (e.kind === 'riot_shield') {
      soundEngine.playEnemyShot(false);
      for (let i = -1; i <= 1; i++) {
        this.spawnEnemyProjectile(muzzleX, muzzleY, e.angle + i * 0.08, 460, 10, 1.1, '#38bdf8', 'enemy_bullet', 5);
      }
    } else if (e.kind === 'medic') {
      soundEngine.playEnemyShot(false);
      this.spawnEnemyProjectile(muzzleX, muzzleY, e.angle, 500, 11, 1.3, '#4ade80', 'enemy_bullet', 4.5);
      // Healing pulse for nearby human hunters
      soundEngine.playBossSpecial('heal');
      this.spawnRing(e.x, e.y, 130, '#4ade80');
      for (const ally of this.enemies) {
        if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 135 && ally.hp < ally.maxHp) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 24);
        }
      }
    } else if (e.kind === 'jetpack') {
      soundEngine.playEnemyShot(false);
      const strafe = Math.random() < 0.5 ? 1 : -1;
      e.vx += Math.cos(e.angle + (Math.PI / 2) * strafe) * 260;
      e.vy += Math.sin(e.angle + (Math.PI / 2) * strafe) * 260;
      this.spawnBurst(e.x, e.y, 6, '#fb923c', 140, 0.22);
      for (const off of [-0.07, 0.07]) {
        this.spawnEnemyProjectile(muzzleX, muzzleY, e.angle + off, 580, 11, 1.2, '#38bdf8', 'enemy_bullet', 4.5);
      }
    } else if (e.kind === 'rocket_trooper') {
      soundEngine.playWeapon('rocket_launcher');
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: false,
        ownerTeam: this.faction === 'zombie' ? 'human' : 'zombie',
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(e.angle) * 470,
        vy: Math.sin(e.angle) * 470,
        radius: 8,
        damage: 28,
        life: 1.5,
        maxLife: 1.5,
        pierceLeft: 1,
        hitEnemyIds: [],
        color: '#ef4444',
        trailColor: '#fb923c',
        kind: 'enemy_rocket',
        knockback: 260,
        blastRadius: 92,
      });
    } else if (e.kind === 'exterminator') {
      soundEngine.playEnemyShot(true);
      for (let i = -3; i <= 3; i++) {
        this.spawnEnemyProjectile(
          muzzleX,
          muzzleY,
          e.angle + i * 0.12,
          500,
          14,
          1.5,
          '#f43f5e',
          'enemy_bullet',
          6
        );
      }
    }
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    life: number,
    color: string,
    kind: 'enemy_bullet' | 'enemy_flame',
    radius: number
  ): void {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      ownerTeam: this.faction === 'zombie' ? 'human' : 'zombie',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage,
      life,
      maxLife: life,
      pierceLeft: 1,
      hitEnemyIds: [],
      color,
      trailColor: color,
      kind,
      knockback: 80,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.kind === 'enemy_grenade') {
        if (proj.life <= 0) {
          this.detonateExplosion(
            proj.targetX ?? proj.x,
            proj.targetY ?? proj.y,
            proj.blastRadius ?? 78,
            proj.damage,
            false
          );
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (
        proj.life <= 0 ||
        proj.x < 0 ||
        proj.x > WORLD_WIDTH ||
        proj.y < 0 ||
        proj.y > WORLD_HEIGHT
      ) {
        if (proj.kind === 'rocket') {
          this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 140, proj.damage, true);
        } else if (proj.kind === 'enemy_rocket') {
          this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 92, proj.damage, false);
        } else if (proj.fromPlayer && proj.kind === 'acid' && Math.random() < 0.4) {
          this.spawnAcidPool(proj.x, proj.y, 32, 12, 2.2);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.kind !== 'enemy_flame' && this.collidesWithObstacles(proj.x, proj.y, proj.radius)) {
        if (proj.kind === 'rocket') {
          this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 140, proj.damage, true);
        } else if (proj.kind === 'enemy_rocket') {
          this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 92, proj.damage, false);
        } else {
          this.spawnBurst(proj.x, proj.y, 5, proj.color, 130, 0.2);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        let removed = false;
        for (const barrel of this.barrels) {
          if (barrel.exploded) continue;
          if (Math.hypot(barrel.x - proj.x, barrel.y - proj.y) < barrel.radius + proj.radius) {
            if (proj.kind === 'rocket') {
              this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 140, proj.damage, true);
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
            this.damageBarrel(barrel, proj.damage);
            proj.pierceLeft -= 1;
            if (proj.pierceLeft <= 0) {
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
        if (removed) continue;

        // PvP hit check against opposing-team remote players
        if (this.isMultiplayer) {
          let hitRemote = false;
          for (const rp of this.remotePlayers.values()) {
            if (!rp.alive || rp.team === this.faction) continue;
            if (Math.hypot(rp.x - proj.x, rp.y - proj.y) < 20 + proj.radius) {
              rp.hitFlash = 1;
              this.spawnBurst(rp.x, rp.y, 8, '#dc2626', 180, 0.24);
              this.spawnBloodSplatter(rp.x, rp.y, Math.atan2(proj.vy, proj.vx), true, false);
              if (proj.kind === 'rocket') {
                this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 140, proj.damage, true);
              }
              multiplayerClient.send({
                type: 'pvp_hit',
                targetId: rp.id,
                damage: Math.round(proj.damage),
                weapon: WEAPONS[this.activeWeapon].shortName,
              });
              proj.pierceLeft -= 1;
              if (proj.pierceLeft <= 0 || proj.kind === 'rocket') {
                this.projectiles.splice(i, 1);
                hitRemote = true;
              }
              break;
            }
          }
          if (hitRemote) continue;
        }

        for (const e of [...this.enemies]) {
          if (proj.hitEnemyIds.includes(e.id)) continue;
          if (Math.hypot(e.x - proj.x, e.y - proj.y) < e.radius + proj.radius) {
            if (proj.kind === 'rocket') {
              this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 140, proj.damage, true);
              this.projectiles.splice(i, 1);
              break;
            }
            if (proj.kind === 'plasma') {
              this.spawnRing(proj.x, proj.y, proj.blastRadius ?? 78, '#e879f9');
              this.spawnBurst(proj.x, proj.y, 14, '#c084fc', 240, 0.3);
              for (const splash of [...this.enemies]) {
                if (splash !== e && Math.hypot(splash.x - proj.x, splash.y - proj.y) <= (proj.blastRadius ?? 78) + splash.radius) {
                  this.damageEnemy(splash, proj.damage * 0.55, 0, 0, true, false);
                }
              }
            }
            proj.hitEnemyIds.push(e.id);
            const speedMag = Math.max(1, Math.hypot(proj.vx, proj.vy));
            const kbX = (proj.vx / speedMag) * proj.knockback;
            const kbY = (proj.vy / speedMag) * proj.knockback;
            this.damageEnemy(e, proj.damage, kbX, kbY, proj.kind === 'spine' || proj.kind === 'plasma', false);
            if (proj.appliesAcid && this.stats.acidDps > 0) {
              e.acidTimer = Math.max(e.acidTimer, 3.0);
              e.acidDps = Math.max(e.acidDps, this.stats.acidDps);
            } else if (proj.kind === 'acid' || proj.kind === 'plasma') {
              e.acidTimer = Math.max(e.acidTimer, 2.5);
              e.acidDps = Math.max(e.acidDps, 12);
            }
            proj.pierceLeft -= 1;
            if (proj.pierceLeft <= 0) {
              this.projectiles.splice(i, 1);
              break;
            }
          }
        }
      } else if (!proj.remoteOwnerId) {
        if (
          Math.hypot(this.player.x - proj.x, this.player.y - proj.y) <
          this.player.radius + proj.radius - 2
        ) {
          if (proj.kind === 'enemy_rocket') {
            this.detonateExplosion(proj.x, proj.y, proj.blastRadius ?? 92, proj.damage, false);
          } else {
            this.damagePlayer(proj.damage);
          }
          this.projectiles.splice(i, 1);
          continue;
        }

        for (let ai = this.allies.length - 1; ai >= 0; ai--) {
          const ally = this.allies[ai];
          if (Math.hypot(ally.x - proj.x, ally.y - proj.y) < ally.radius + proj.radius) {
            ally.hp -= proj.damage;
            ally.hitFlash = 1;
            ally.squash = 0.85;
            this.spawnBurst(ally.x, ally.y, 4, '#4ade80', 110, 0.2);
            if (ally.hp <= 0) {
              this.spawnBurst(ally.x, ally.y, 10, '#22c55e', 160, 0.35);
              this.allies.splice(ai, 1);
            }
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private damageBarrel(barrel: Barrel, amount: number): void {
    barrel.hp -= amount;
    barrel.hitFlash = 1;
    if (barrel.hp <= 0 && !barrel.exploded) {
      barrel.exploded = true;
      this.detonateExplosion(barrel.x, barrel.y, 145, 130, true);
    }
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fromPlayer: boolean
  ): void {
    soundEngine.playExplosion();
    this.cam.shake = Math.max(this.cam.shake, 11);
    this.cam.hitstop = Math.max(this.cam.hitstop, 0.045);
    this.spawnBurst(x, y, 26, '#fb923c', 310, 0.48);
    this.spawnBurst(x, y, 14, '#fef08a', 210, 0.35);
    this.spawnRing(x, y, radius, fromPlayer ? '#f97316' : '#ef4444');

    for (const e of [...this.enemies]) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= radius + e.radius) {
        const kb = (1 - d / (radius + e.radius)) * 340;
        const ang = Math.atan2(e.y - y, e.x - x);
        this.damageEnemy(e, damage, Math.cos(ang) * kb, Math.sin(ang) * kb, true, false);
      }
    }

    if (!fromPlayer) {
      const pd = Math.hypot(this.player.x - x, this.player.y - y);
      if (pd <= radius + this.player.radius) {
        this.damagePlayer(damage);
      }
    }
  }

  private damageEnemy(
    e: Enemy,
    amount: number,
    kbX: number,
    kbY: number,
    heavy: boolean,
    isMelee: boolean
  ): void {
    if (e.arrivalTimer && e.arrivalTimer > 0) return;

    let finalAmount = amount * (this.overdriveTimer > 0 ? 1.25 : 1);
    const shopBonus = shopStore.getCombinedBonuses();
    let isCrit = false;
    if (shopBonus.critChance > 0 && Math.random() < shopBonus.critChance) {
      finalAmount *= 1.85;
      isCrit = true;
    }
    if (e.kind === 'human_commander' && getBossState(e.id).shieldTimer > 0) {
      finalAmount = Math.max(1, finalAmount * 0.4);
      soundEngine.playShieldBlock();
    } else if (e.kind === 'riot_shield' && !isMelee && !heavy) {
      // Frontal ballistic shield blocks 60% of frontal gunfire
      const angleFromEnemy = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      if (Math.abs(this.normalizeAngle(angleFromEnemy - e.angle)) < 1.15) {
        finalAmount = Math.max(1, finalAmount * 0.4);
        soundEngine.playShieldBlock();
        this.spawnBurst(e.x + Math.cos(e.angle) * e.radius, e.y + Math.sin(e.angle) * e.radius, 5, '#38bdf8', 150, 0.18);
      }
    }

    e.hp -= finalAmount;
    e.hitFlash = 1;
    e.squash = 1.24;
    if (shopBonus.slowDuration > 0) {
      e.slowTimer = Math.max(e.slowTimer, shopBonus.slowDuration);
    }
    this.moveCircleWithCollisions(e, kbX * 0.045, kbY * 0.045);

    if (this.stats.acidDps > 0) {
      e.acidTimer = Math.max(e.acidTimer, 3.0);
      e.acidDps = Math.max(e.acidDps, this.stats.acidDps);
    }

    const bloodAngle = Math.hypot(kbX, kbY) > 1 ? Math.atan2(kbY, kbX) : Math.atan2(e.y - this.player.y, e.x - this.player.x);
    this.spawnBloodSplatter(e.x, e.y, bloodAngle, heavy || isCrit, false);
    this.spawnBurst(e.x, e.y, heavy || isCrit ? 16 : 9, '#dc2626', 230, 0.34);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 6,
      isCrit ? `CRIT ${Math.round(finalAmount)}!` : `${Math.round(finalAmount)}`,
      isCrit ? '#fbbf24' : heavy ? '#fde047' : '#f8fafc',
      isCrit ? 1.18 : heavy ? 1.05 : 0.9
    );

    if (e.hp <= 0) {
      this.handleEnemyKilled(e, isMelee || e.acidTimer > 0);
    } else {
      soundEngine.playHit(heavy);
    }
  }

  private handleEnemyKilled(e: Enemy, meleeOrAcid: boolean): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    if (e.kind === 'human_commander' || e.kind === 'mutation_king') {
      clearBossState(e.id);
    }

    this.kills += 1;
    this.comboCount += 1;
    this.comboTimer = 6.5;
    this.comboMultiplier =
      this.comboCount >= 25
        ? 3.0
        : this.comboCount >= 15
          ? 2.5
          : this.comboCount >= 10
            ? 2.0
            : this.comboCount >= 5
              ? 1.5
              : this.comboCount >= 3
                ? 1.25
                : 1.0;

    if (
      this.comboCount === 5 ||
      this.comboCount === 10 ||
      this.comboCount === 15 ||
      this.comboCount === 25
    ) {
      soundEngine.playComboMilestone(this.comboCount);
      const streakCoins =
        this.comboCount >= 25
          ? 150
          : this.comboCount >= 15
            ? 80
            : this.comboCount >= 10
              ? 50
              : 25;
      shopStore.addCoins(streakCoins);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 15);
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 48,
        `${this.comboCount}x STREAK +${streakCoins} COINS · +15 HP`,
        '#fbbf24',
        1.2
      );
    }

    const isMajorBoss =
      e.kind === 'exterminator' ||
      e.kind === 'human_commander' ||
      e.kind === 'mutation_king';

    if (isMajorBoss) {
      bossTransform.addKills(4);
    }

    this.score += Math.round(e.scoreValue * this.comboMultiplier);
    soundEngine.playHit(true);
    this.cam.hitstop = Math.max(this.cam.hitstop, isMajorBoss ? 0.07 : 0.03);
    this.cam.shake = Math.max(this.cam.shake, isMajorBoss ? 14 : 4);
    const deathAng = Math.atan2(e.y - this.player.y, e.x - this.player.x);
    this.spawnBloodSplatter(e.x, e.y, deathAng, true, isMajorBoss);
    this.spawnBurst(e.x, e.y, isMajorBoss ? 44 : 20, '#ef4444', 270, 0.48);
    this.spawnBurst(e.x, e.y, isMajorBoss ? 18 : 8, '#7f1d1d', 180, 0.42);

    this.checkAchievements({ killsDelta: 1, combo: this.comboCount });

    const isBossKill = isMajorBoss || e.kind === 'feral_brute';
    if (
      (this.comboCount >= 5 && this.comboCount % 5 === 0) ||
      isMajorBoss ||
      (isBossKill && this.comboCount >= 3)
    ) {
      this.triggerKillcam(e.x, e.y, `${e.label} · ${this.comboCount}x FINISHER`);
    }

    if (this.isMultiplayer) {
      multiplayerClient.send({
        type: 'kill_event',
        victimName: e.label,
        weaponName: WEAPONS[this.activeWeapon].shortName,
      });
    }

    let healAmt = shopStore.getCombinedBonuses().healOnKillBonus;
    if (this.activeWeapon === 'bone_cleaver' && meleeOrAcid) {
      healAmt += WEAPONS.bone_cleaver.healOnKill ?? 0;
    }
    if (this.stats.killHeal > 0) {
      healAmt += this.stats.killHeal;
      this.player.frenzyTimer = 3.5;
    }
    if (this.stats.plagueChain && e.acidTimer > 0) {
      healAmt += 4;
      this.spawnRing(e.x, e.y, 95, '#10b981');
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 95 + other.radius) {
          other.acidTimer = 3.0;
          other.acidDps = Math.max(other.acidDps, this.stats.acidDps + 18);
          this.damageEnemy(other, 32, 0, 0, false, false);
        }
      }
    }

    if (healAmt > 0 && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmt);
      this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} HP`, '#4ade80', 0.9);
    }

    if (this.stats.causticDeathPools) {
      const rank = this.mutations.caustic_blood;
      this.spawnAcidPool(e.x, e.y, 44 + rank * 14, 14 + rank * 16, 4.2);
    }

    // Team Zombie turns slain humans into allied zombies!
    const turnChance = meleeOrAcid ? 1.0 : 0.65;
    if (
      this.faction === 'zombie' &&
      e.kind !== 'exterminator' &&
      e.kind !== 'human_commander' &&
      this.allies.length < this.getMaxAllies() &&
      Math.random() < turnChance
    ) {
      const allyKind: AllyZombie['kind'] =
        e.kind === 'shotgunner' || e.kind === 'pyro'
          ? 'brute'
          : e.kind === 'scout'
            ? 'runner'
            : 'shambler';
      this.spawnAllyUnit(e.x, e.y, 'zombie', allyKind);
      soundEngine.playZombieTurn();
      this.spawnBurst(e.x, e.y, 10, '#4ade80', 150, 0.35);
      this.spawnFloatingText(e.x, e.y - 24, 'TURNED!', '#4ade80', 1.0);
    }

    const orbCount = isMajorBoss ? 8 : 2;
    for (let o = 0; o < orbCount; o++) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'dna',
        x: e.x + (Math.random() - 0.5) * 24,
        y: e.y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 90,
        value: Math.ceil(e.xpValue / orbCount),
        life: 24,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    if (Math.random() < 0.16 || isMajorBoss) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'medkit',
        x: e.x,
        y: e.y,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        value: 26,
        life: 25,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    if (isMajorBoss) {
      shopStore.addCoins(100);
      this.spawnFloatingText(e.x, e.y - 44, 'BOSS +100 COINS!', '#fbbf24', 1.35);
      this.pickups.push({
        id: this.nextId++,
        kind: 'overdrive',
        x: e.x - 18,
        y: e.y + 12,
        vx: -40,
        vy: 30,
        value: 10,
        life: 32,
        bobPhase: 0,
      });
    }

    const coinSurge = this.waveEvent?.startsWith('COIN SURGE');
    if (isBossKill || coinSurge || Math.random() < 0.14) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'coin_stash',
        x: e.x + (Math.random() - 0.5) * 20,
        y: e.y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 70,
        vy: (Math.random() - 0.5) * 70,
        value: isBossKill ? 40 : coinSurge ? 35 : 25,
        life: 26,
        bobPhase: Math.random() * Math.PI * 2,
      });
    } else if (!isMajorBoss && Math.random() < 0.05) {
      this.pickups.push({
        id: this.nextId++,
        kind: Math.random() < 0.55 ? 'overdrive' : 'ally_beacon',
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        value: 10,
        life: 28,
        bobPhase: 0,
      });
    }

    const nextLocked = this.getWeaponOrder().find((id) => !this.weapons[id]?.unlocked);
    if (nextLocked && (isMajorBoss || Math.random() < 0.14)) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'weapon_crate',
        x: e.x + 12,
        y: e.y - 10,
        vx: 0,
        vy: 0,
        value: 0,
        weaponUnlock: nextLocked,
        life: 30,
        bobPhase: 0,
      });
    }
  }

  private damagePlayer(
    rawAmount: number,
    attackerName?: string,
    attackerId?: string,
    weaponName?: string,
    isPvp = false
  ): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.phase !== 'PLAYING' || this.respawnTimer > 0) return;

    // Reset no-damage kill combo on hit!
    if (this.comboCount > 0) {
      this.comboCount = 0;
      this.comboMultiplier = 1;
      this.comboTimer = 0;
    }

    const bossArmor = bossTransform.isActive() ? 0.35 : 0;
    const hexShieldMitigation = bossTransform.isActive('human') && bossTransform.shieldTimer > 0 ? 0.65 : 0;
    if (hexShieldMitigation > 0) {
      soundEngine.playShieldBlock();
    }
    const effectiveArmor = Math.min(0.85, this.stats.armor + bossArmor + (1 - this.stats.armor - bossArmor) * hexShieldMitigation);
    const waveScale = isPvp ? 1 : this.wave === 1 ? 0.68 : this.wave === 2 ? 0.82 : 1;
    const mitigated = Math.max(1, rawAmount * waveScale * (1 - effectiveArmor));
    this.stats.hp -= mitigated;
    p.hitFlash = 1;
    p.invulnTimer = isPvp ? 0.08 : 0.38;
    p.squash = 0.8;
    this.cam.shake = Math.max(this.cam.shake, 7.5);
    soundEngine.playPlayerHurt();
    this.spawnBloodSplatter(p.x, p.y, Math.random() * Math.PI * 2, false, false);
    this.spawnBurst(p.x, p.y, 12, '#dc2626', 190, 0.3);
    this.spawnFloatingText(p.x, p.y - 26, `-${Math.round(mitigated)}`, '#f87171', 1);

    if (this.stats.volatileBurst) {
      const rank = this.mutations.volatile_pus;
      for (let b = 0; b < 6; b++) {
        const a = (b * Math.PI * 2) / 6 + Math.random() * 0.2;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          ownerTeam: this.faction,
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * 440,
          vy: Math.sin(a) * 440,
          radius: 6,
          damage: 18 * rank,
          life: 0.45,
          maxLife: 0.45,
          pierceLeft: 2,
          hitEnemyIds: [],
          color: '#6ee7b7',
          trailColor: '#10b981',
          kind: 'acid',
          knockback: 90,
          appliesAcid: true,
        });
      }
    }

    if (this.stats.hp <= 0) {
      if (this.stats.secondWindReady) {
        this.player.secondWindUsedThisWave = true;
        this.stats.secondWindReady = false;
        this.stats.hp = Math.round(this.stats.maxHp * 0.3);
        p.invulnTimer = 1.6;
        this.spawnRing(p.x, p.y, 130, '#38bdf8');
        this.spawnFloatingText(p.x, p.y - 38, 'UNDYING MARROW!', '#38bdf8', 1.25);
        soundEngine.playLevelUp();
      } else {
        this.stats.hp = 0;
        if (this.isMultiplayer) {
          if (isPvp && attackerId) {
            multiplayerClient.send({
              type: 'pvp_killed',
              killerId: attackerId,
              weaponName: weaponName || 'Weapon',
            });
          }
          if (this.faction === 'zombie') {
            this.humanTeamScore += 1;
          } else {
            this.zombieTeamScore += 1;
          }
          multiplayerClient.send({
            type: 'team_death',
            victimTeam: this.faction,
            victimName: 'Player',
            killerName: attackerName,
            weaponName: weaponName || 'Weapon',
            zombieScore: this.zombieTeamScore,
            humanScore: this.humanTeamScore,
          });
          if (this.noBots && (this.zombieTeamScore >= 20 || this.humanTeamScore >= 20)) {
            this.triggerPvpWin(this.zombieTeamScore >= 20 ? 'zombie' : 'human');
            return;
          }
          this.respawnTimer = 3.0;
          this.spawnFloatingText(
            p.x,
            p.y - 34,
            attackerName ? `KO by ${attackerName}` : 'DOWN · Respawning...',
            '#f87171',
            1.2
          );
          this.emitHUD();
        } else {
          this.setPhase('GAME_OVER');
        }
      }
    }
  }

  private spawnAcidPool(x: number, y: number, radius: number, dps: number, life: number): void {
    this.acidPools.push({
      x,
      y,
      radius,
      life,
      maxLife: life,
      dps,
      fromPlayer: true,
    });
  }

  private updateAcidPools(dt: number): void {
    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        this.acidPools.splice(i, 1);
        continue;
      }
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius + e.radius) {
          e.hp -= pool.dps * dt;
          e.slowTimer = Math.max(e.slowTimer, 0.25);
          if (e.hp <= 0) {
            this.handleEnemyKilled(e, true);
          }
        }
      }
    }
  }

  private spawnBloodSplatter(
    x: number,
    y: number,
    dirAngle: number,
    heavy: boolean,
    isBoss: boolean
  ): void {
    const shades = ['#991b1b', '#b91c1c', '#dc2626', '#7f1d1d'];
    const count = isBoss ? 12 : heavy ? 7 : 4;
    // Main blood pool underneath impact
    this.bloodDecals.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      radius: isBoss ? 28 : heavy ? 15 : 10,
      angle: Math.random() * Math.PI * 2,
      elongation: 1.15 + Math.random() * 0.35,
      color: isBoss ? '#7f1d1d' : '#991b1b',
      life: 24,
      maxLife: 24,
    });
    for (let i = 0; i < count; i++) {
      const ang = dirAngle + (Math.random() - 0.5) * (heavy ? 1.5 : 1.0);
      const dist = (isBoss ? 22 : 10) + Math.random() * (isBoss ? 58 : heavy ? 36 : 22);
      this.bloodDecals.push({
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        radius: (isBoss ? 6 : 3.2) + Math.random() * (heavy ? 6.5 : 4),
        angle: ang,
        elongation: 1.3 + Math.random() * 1.1,
        color: shades[i % shades.length],
        life: 20 + Math.random() * 6,
        maxLife: 26,
      });
    }
    if (this.bloodDecals.length > 240) {
      this.bloodDecals.splice(0, this.bloodDecals.length - 240);
    }
  }

  private updateBloodDecals(dt: number): void {
    for (let i = this.bloodDecals.length - 1; i >= 0; i--) {
      this.bloodDecals[i].life -= dt;
      if (this.bloodDecals[i].life <= 0) {
        this.bloodDecals.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnetRange =
      145 + shopStore.getCombinedBonuses().magnetBonus + (this.overdriveTimer > 0 ? 220 : 0);

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      item.bobPhase += dt * 4.5;
      item.vx *= Math.max(0, 1 - dt * 5);
      item.vy *= Math.max(0, 1 - dt * 5);
      item.x += item.vx * dt;
      item.y += item.vy * dt;

      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRange && item.kind !== 'weapon_crate') {
        const pull = 420 * dt;
        item.x += (dx / Math.max(1, dist)) * pull;
        item.y += (dy / Math.max(1, dist)) * pull;
      }

      if (dist < p.radius + 18) {
        if (item.kind === 'dna') {
          this.grantXp(item.value, true);
          soundEngine.playPickup('dna');
        } else if (item.kind === 'medkit') {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + item.value);
          soundEngine.playPickup('medkit');
          this.spawnFloatingText(p.x, p.y - 26, `+${item.value} HP`, '#4ade80', 1);
        } else if (item.kind === 'weapon_crate' && item.weaponUnlock) {
          this.unlockWeapon(item.weaponUnlock);
          this.selectWeapon(item.weaponUnlock);
        } else if (item.kind === 'overdrive') {
          this.overdriveTimer = Math.max(this.overdriveTimer, item.value || 10);
          p.frenzyTimer = Math.max(p.frenzyTimer, item.value || 10);
          soundEngine.playLevelUp();
          this.spawnRing(p.x, p.y, 110, '#f97316');
          this.spawnFloatingText(p.x, p.y - 32, 'OVERDRIVE!', '#fb923c', 1.2);
        } else if (item.kind === 'coin_stash') {
          shopStore.addCoins(item.value);
          soundEngine.playPickup('dna');
          this.spawnRing(p.x, p.y, 95, '#fbbf24');
          this.spawnFloatingText(p.x, p.y - 30, `+${item.value} COINS`, '#fde047', 1.15);
        } else if (item.kind === 'ally_beacon') {
          for (let a = 0; a < 2; a++) {
            this.spawnAllyUnit(
              p.x + (a === 0 ? -46 : 46),
              p.y + 32,
              this.faction,
              this.faction === 'zombie' ? (a === 0 ? 'brute' : 'runner') : 'trooper'
            );
          }
          soundEngine.playZombieTurn();
          this.spawnRing(p.x, p.y, 100, '#38bdf8');
          this.spawnFloatingText(p.x, p.y - 32, '+2 SQUAD BACKUP!', '#38bdf8', 1.15);
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private grantXp(baseAmount: number, applyCombo: boolean): void {
    const gained = applyCombo ? Math.round(baseAmount * this.comboMultiplier) : baseAmount;
    if (applyCombo && this.comboMultiplier > 1) {
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 16,
        `+${gained} XP (${this.comboMultiplier}x)`,
        '#fbbf24',
        0.95
      );
    }

    this.xp += gained;
    this.score += gained * 2;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      if (this.faction === 'zombie') {
        this.mutationPoints += 1;
        this.pendingLevelUpOpenTimer = 0;
      }
      this.xpToNext = Math.round(this.xpToNext * 1.26 + 20);
      this.stats = this.computeStats(true);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);

      soundEngine.playLevelUp();
      this.spawnRing(this.player.x, this.player.y, 120, '#10b981');
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 40,
        this.faction === 'zombie'
          ? `LEVEL ${this.level} · +1 MUTATION`
          : `LEVEL ${this.level} · COMBAT UPGRADE`,
        '#34d399',
        1.25
      );
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.ring) {
        p.size += p.vx * dt;
      } else {
        p.vx *= Math.max(0, 1 - p.drag * dt);
        p.vy *= Math.max(0, 1 - p.drag * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      this.slashEffects[i].life -= dt;
      if (this.slashEffects[i].life <= 0) this.slashEffects.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private triggerKillcam(x: number, y: number, label: string): void {
    if (this.killcam.cooldown > 0) return;
    this.killcam.active = true;
    this.killcam.duration = 1.05;
    this.killcam.timer = 1.05;
    this.killcam.cooldown = 4.2;
    this.killcam.targetX = x;
    this.killcam.targetY = y;
    this.killcam.label = label;

    soundEngine.playKillcam();
    this.spawnRing(x, y, 150, '#f43f5e');
    this.spawnRing(x, y, 95, '#fbbf24');
    this.spawnBurst(x, y, 22, '#fde047', 280, 0.55);
  }

  private updateCamera(dt: number): void {
    if (this.killcam.active) {
      const focusX = this.player.x * 0.45 + this.killcam.targetX * 0.55;
      const focusY = this.player.y * 0.45 + this.killcam.targetY * 0.55;
      const lerp = Math.min(1, dt * 11);
      this.cam.x += (focusX - this.cam.x) * lerp;
      this.cam.y += (focusY - this.cam.y) * lerp;
      const desiredZoom = this.cam.targetZoom + 0.26;
      this.cam.zoom += (desiredZoom - this.cam.zoom) * Math.min(1, dt * 9);
      return;
    }

    const moveMag = Math.hypot(this.input.moveX, this.input.moveY);
    const moveLead = 94;
    const aimLead = this.input.usingMouse || this.input.hasAimVector ? 48 : 34;

    let desiredLeadX = Math.cos(this.player.angle) * aimLead;
    let desiredLeadY = Math.sin(this.player.angle) * aimLead;

    if (moveMag > 0.1) {
      const nx = this.input.moveX / Math.max(1, moveMag);
      const ny = this.input.moveY / Math.max(1, moveMag);
      if (this.input.usingMouse || this.input.hasAimVector) {
        desiredLeadX = nx * moveLead * 0.72 + Math.cos(this.player.angle) * aimLead * 0.65;
        desiredLeadY = ny * moveLead * 0.72 + Math.sin(this.player.angle) * aimLead * 0.65;
      } else {
        desiredLeadX = nx * (moveLead + 24);
        desiredLeadY = ny * (moveLead + 24);
      }
    }

    const targetX = this.player.x + desiredLeadX;
    const targetY = this.player.y + desiredLeadY;
    const lerp = Math.min(1, dt * 9.5);
    this.cam.x += (targetX - this.cam.x) * lerp;
    this.cam.y += (targetY - this.cam.y) * lerp;

    // Smooth camera zoom settling
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * Math.min(1, dt * 6);
  }

  private moveCircleWithCollisions(
    entity: { x: number; y: number; radius: number },
    dx: number,
    dy: number
  ): void {
    entity.x = Math.max(entity.radius + 14, Math.min(WORLD_WIDTH - entity.radius - 14, entity.x + dx));
    for (const obs of this.obstacles) {
      this.resolveCircleRect(entity, obs);
    }
    entity.y = Math.max(entity.radius + 14, Math.min(WORLD_HEIGHT - entity.radius - 14, entity.y + dy));
    for (const obs of this.obstacles) {
      this.resolveCircleRect(entity, obs);
    }
  }

  private resolveCircleRect(circle: { x: number; y: number; radius: number }, rect: Obstacle): void {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq < circle.radius * circle.radius) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = circle.radius - dist;
      circle.x += (dx / dist) * overlap;
      circle.y += (dy / dist) * overlap;
    }
  }

  private collidesWithObstacles(x: number, y: number, r: number): boolean {
    for (const rect of this.obstacles) {
      const closestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    drag = 4
  ): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.color = color;
        p.alpha = 1;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.drag = drag;
        p.ring = false;
        return;
      }
    }
  }

  private spawnRing(x: number, y: number, targetRadius: number, color: string): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = targetRadius * 3.8;
        p.vy = 0;
        p.size = 12;
        p.color = color;
        p.alpha = 0.85;
        p.life = 0.28;
        p.maxLife = 0.28;
        p.drag = 0;
        p.ring = true;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number, life: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.65) * speed;
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 2.5 + Math.random() * 3.5, color, life, 5);
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
      scale,
    });
  }

  private emitHUD(): void {
    const dashRatio =
      this.player.dashCooldownMax > 0
        ? Math.max(0, Math.min(1, this.player.dashCooldown / this.player.dashCooldownMax))
        : 0;

    this.onHUDChange({
      phase: this.phase,
      faction: this.faction,
      humanClass: this.humanClass,
      hp: Math.ceil(this.stats.hp),
      maxHp: Math.ceil(this.stats.maxHp),
      level: this.level,
      xp: Math.floor(this.xp),
      xpToNext: this.xpToNext,
      mutationPoints: this.mutationPoints,
      wave: this.wave,
      enemiesRemaining: this.enemies.length + this.waveRemainingToSpawn,
      alliesCount: this.allies.length,
      maxAllies: this.getMaxAllies(),
      kills: this.kills,
      lifetimeKills: achievementStore.getLifetimeKills(),
      score: this.score,
      comboCount: this.comboCount,
      comboMultiplier: this.comboMultiplier,
      comboTimer: this.comboTimer,
      activeWeapon: this.activeWeapon,
      weapons: this.getWeaponOrder().map((id) => ({ ...this.weapons[id] })),
      dashCooldownRatio: dashRatio,
      frenzyTimer: this.player.frenzyTimer,
      mutations: { ...this.mutations },
      waveBanner: this.waveBanner,
      lastUnlockBanner: this.lastUnlockBanner,
      achievementToast: this.achievementToast,
      achievements: achievementStore.getAchievements(),
      secondWindAvailable: this.stats.secondWindReady,
      isMultiplayer: this.isMultiplayer,
      roomCode: this.roomCode,
      mapId: this.mapId,
      noBots: this.noBots,
      respawnTimer: this.respawnTimer,
      p2pConnectedPeers: this.p2pConnectedPeers,
      zombieTeamScore: this.zombieTeamScore,
      humanTeamScore: this.humanTeamScore,
      pvpWinner: this.pvpWinner,
      waveEvent: this.waveEvent,
      killFeed: this.killFeed,
      remoteCount: this.remotePlayers.size,
    });
  }

  // =========================================================================
  // RENDERING
  // =========================================================================
  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#0c110e';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeX = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0;
    const shakeY = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake * 2 : 0;

    ctx.save();
    ctx.translate(this.viewW / 2 + shakeX, this.viewH / 2 + shakeY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    this.renderArenaFloor(ctx);
    this.renderBloodDecals(ctx);
    this.renderAcidPools(ctx);
    this.renderEnemyTelegraphs(ctx);
    this.renderPickups(ctx);
    this.renderBarrels(ctx);
    this.renderObstacles(ctx);
    this.renderSlashEffects(ctx);
    this.renderAllies(ctx);
    this.renderEnemies(ctx);
    this.renderRemotePlayers(ctx);
    this.renderLocalPlayer(ctx);
    this.renderProjectiles(ctx);
    this.renderParticles(ctx);
    this.renderPingMarkers(ctx);
    this.renderFloatingTexts(ctx);

    ctx.restore();
    this.renderOffscreenFriendArrows(ctx);
    if (this.killcam.active) {
      this.renderKillcamOverlay(ctx);
    }
    ctx.restore();
  }

  private renderKillcamOverlay(ctx: CanvasRenderingContext2D): void {
    const progress = 1 - Math.max(0, Math.min(1, this.killcam.timer / this.killcam.duration));
    // Fast ramp-in, smooth fade-out
    const intensity =
      progress < 0.18
        ? progress / 0.18
        : progress > 0.72
          ? (1 - progress) / 0.28
          : 1;

    const grad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.22,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.7, `rgba(127, 29, 29, ${0.18 * intensity})`);
    grad.addColorStop(1, `rgba(5, 7, 6, ${0.65 * intensity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Sleek cinema letterbox bars
    const barH = Math.round(28 * intensity);
    ctx.fillStyle = '#050807';
    ctx.fillRect(0, 0, this.viewW, barH);
    ctx.fillRect(0, this.viewH - barH, this.viewW, barH);

    // Finishing blow tag
    if (intensity > 0.25) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, intensity);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 18px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `KILLCAM · ${this.killcam.label}`,
        this.viewW / 2,
        this.viewH - Math.max(15, barH / 2)
      );
      ctx.restore();
    }
  }

  private renderArenaFloor(ctx: CanvasRenderingContext2D): void {
    const mapSpec = MAPS[this.mapId] ?? MAPS.overgrown_grassland;
    ctx.fillStyle = mapSpec.floorColor;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const halfW = (this.viewW / 2) / this.cam.zoom + 120;
    const halfH = (this.viewH / 2) / this.cam.zoom + 120;
    const tile = 120;
    const startX = Math.max(0, Math.floor((this.cam.x - halfW) / tile) * tile);
    const endX = Math.min(WORLD_WIDTH, this.cam.x + halfW);
    const startY = Math.max(0, Math.floor((this.cam.y - halfH) / tile) * tile);
    const endY = Math.min(WORLD_HEIGHT, this.cam.y + halfH);

    ctx.strokeStyle = mapSpec.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += tile) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += tile) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();

    renderMapFloorDetails(ctx, this.mapId, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.strokeStyle = mapSpec.borderColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, WORLD_WIDTH - 20, WORLD_HEIGHT - 20);
  }

  private renderBloodDecals(ctx: CanvasRenderingContext2D): void {
    for (const b of this.bloodDecals) {
      const alpha = Math.min(0.86, (b.life / Math.min(6, b.maxLife)) * 0.86);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.radius * b.elongation, b.radius, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderAcidPools(ctx: CanvasRenderingContext2D): void {
    for (const pool of this.acidPools) {
      const alpha = Math.min(0.6, (pool.life / pool.maxLife) * 0.65);
      ctx.fillStyle = `rgba(16, 185, 129, ${alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(52, 211, 153, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private renderEnemyTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.kind === 'human_commander' || e.kind === 'mutation_king') {
        drawBossSpecialTelegraph(ctx, e, getBossState(e.id));
      }
      if (e.state !== 'windup') continue;
      const progress = 1 - Math.max(0, e.stateTimer / e.windupDuration);

      if (e.kind === 'sniper' || e.kind === 'rocket_trooper') {
        ctx.save();
        ctx.strokeStyle =
          progress > 0.72
            ? `rgba(244, 63, 94, ${0.4 + progress * 0.55})`
            : `rgba(248, 113, 113, ${0.22 + progress * 0.3})`;
        ctx.lineWidth = progress > 0.72 ? 2.5 : 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.angle) * 650, e.y + Math.sin(e.angle) * 650);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'shotgunner' || e.kind === 'pyro') {
        ctx.save();
        ctx.fillStyle =
          e.kind === 'pyro'
            ? `rgba(251, 191, 36, ${0.08 + progress * 0.14})`
            : `rgba(239, 68, 68, ${0.08 + progress * 0.14})`;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        const coneDist = e.kind === 'pyro' ? 190 : 250;
        ctx.arc(e.x, e.y, coneDist, e.angle - 0.25, e.angle + 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (e.kind === 'bomber') {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 126, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, 126 * progress, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (const proj of this.projectiles) {
      if (proj.kind !== 'enemy_grenade' || proj.targetX === undefined || proj.targetY === undefined) continue;
      const prog = 1 - proj.life / proj.maxLife;
      const r = proj.blastRadius ?? 78;
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(proj.targetX, proj.targetY, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.beginPath();
      ctx.arc(proj.targetX, proj.targetY, r * prog, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderObstacles(ctx: CanvasRenderingContext2D): void {
    for (const obs of this.obstacles) {
      if (obs.kind === 'tree_cluster') {
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        const r = Math.min(obs.w, obs.h) * 0.5;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.arc(cx + 6, cy + 8, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.mapId === 'plague_swamp' ? '#1a2e19' : '#14532d';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.mapId === 'plague_swamp' ? '#365314' : '#15803d';
        ctx.beginPath();
        ctx.arc(cx - r * 0.14, cy - r * 0.14, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.mapId === 'plague_swamp' ? '#4d7c0f' : '#22c55e';
        ctx.beginPath();
        ctx.arc(cx - r * 0.22, cy - r * 0.22, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.kind === 'moss_rock') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 24);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.42)';
        ctx.beginPath();
        ctx.roundRect(obs.x + 12, obs.y + 10, obs.w * 0.52, obs.h * 0.44, 14);
        ctx.fill();
      } else if (obs.kind === 'timber_log') {
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 14);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (this.mapId === 'frostbite_tundra') {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.fillRect(obs.x + 6, obs.y + 8, obs.w * 0.45, obs.h - 16);
        }
      } else if (obs.kind === 'sandstone_rock') {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 18);
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.roundRect(obs.x + 16, obs.y + 14, obs.w - 32, obs.h - 28, 10);
        ctx.fill();
      } else if (obs.kind === 'cactus_cluster') {
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(obs.w, obs.h) * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - 18, cy - 10, 10, 0, Math.PI * 2);
        ctx.arc(cx + 18, cy + 10, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.kind === 'swamp_dock') {
        ctx.fillStyle = '#422006';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = 'rgba(132, 204, 22, 0.35)';
        for (let px = obs.x + 18; px < obs.x + obs.w - 10; px += 24) {
          ctx.beginPath();
          ctx.moveTo(px, obs.y + 3);
          ctx.lineTo(px, obs.y + obs.h - 3);
          ctx.stroke();
        }
      } else if (obs.kind === 'crypt') {
        ctx.fillStyle = '#1e1b2e';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = '#312e4a';
        ctx.fillRect(obs.x + 14, obs.y + 14, obs.w - 28, obs.h - 28);
        ctx.fillStyle = '#c084fc';
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        ctx.fillRect(cx - 3, cy - 14, 6, 28);
        ctx.fillRect(cx - 10, cy - 6, 20, 6);
      } else if (obs.kind === 'tombstone') {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, [18, 18, 4, 4]);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(obs.x + obs.w / 2 - 2, obs.y + 14, 4, 22);
        ctx.fillRect(obs.x + obs.w / 2 - 8, obs.y + 20, 16, 4);
      } else if (obs.kind === 'iron_fence') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = '#e2e8f0';
        for (let sx = obs.x + 10; sx < obs.x + obs.w - 8; sx += 18) {
          ctx.fillRect(sx, obs.y + 4, 4, obs.h - 8);
        }
      } else if (obs.kind === 'ice_glacier') {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.72)';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 16);
        ctx.fill();
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
        ctx.beginPath();
        ctx.moveTo(obs.x + 12, obs.y + 12);
        ctx.lineTo(obs.x + obs.w - 16, obs.y + 16);
        ctx.lineTo(obs.x + obs.w * 0.45, obs.y + obs.h - 14);
        ctx.closePath();
        ctx.fill();
      } else if (obs.kind === 'obsidian_rock') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 16);
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(obs.x + 16, obs.y + 18);
        ctx.lineTo(obs.x + obs.w - 18, obs.y + obs.h - 18);
        ctx.stroke();
      } else if (obs.kind === 'barrier') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
        for (let sx = obs.x + 12; sx < obs.x + obs.w - 14; sx += 28) {
          ctx.fillRect(sx, obs.y + 4, 12, obs.h - 8);
        }
      } else if (obs.kind === 'car') {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 10);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(obs.x + 24, obs.y + 8, obs.w - 48, obs.h - 16);
      } else {
        ctx.fillStyle = '#292524';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      }
    }
  }

  private renderBarrels(ctx: CanvasRenderingContext2D): void {
    for (const b of this.barrels) {
      if (b.exploded) continue;
      b.hitFlash = Math.max(0, b.hitFlash - 0.1);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : '#b45309';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderPickups(ctx: CanvasRenderingContext2D): void {
    for (const item of this.pickups) {
      const bobY = Math.sin(item.bobPhase) * 3;
      ctx.save();
      ctx.translate(item.x, item.y + bobY);

      if (item.kind === 'dna') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === 'medkit') {
        ctx.fillStyle = '#14532d';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-6, -2, 12, 4);
        ctx.fillRect(-2, -6, 4, 12);
      } else if (item.kind === 'weapon_crate') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-15, -12, 30, 24);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-15, -12, 30, 24);
        ctx.fillStyle = '#fde68a';
        ctx.font = '700 11px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GUN', 0, 4);
      } else if (item.kind === 'overdrive') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('OD', 0, 3.5);
      } else if (item.kind === 'coin_stash') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#451a03';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('$', 0, 3.5);
      } else if (item.kind === 'ally_beacon') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c4a6e';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.fillStyle = '#bae6fd';
        ctx.font = '800 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+2', 0, 3.5);
      }

      ctx.restore();
    }
  }

  private renderSlashEffects(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashEffects) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 14 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.84, s.angle - s.arc * 0.5, s.angle + s.arc * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.92, s.angle - s.arc * 0.45, s.angle + s.arc * 0.45);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderAllies(ctx: CanvasRenderingContext2D): void {
    for (const a of this.allies) {
      if (a.faction === 'human') {
        this.drawArticulatedHuman(ctx, {
          x: a.x,
          y: a.y,
          angle: a.angle,
          radius: a.radius,
          walkPhase: a.walkPhase,
          squash: a.squash,
          hitFlash: a.hitFlash,
          jacketColor: '#0369a1',
          visorColor: '#7dd3fc',
          weaponKind: 'tactical_smg',
          isLocalPlayer: false,
        });
      } else {
        this.drawArticulatedZombie(ctx, {
          x: a.x,
          y: a.y,
          angle: a.angle,
          radius: a.radius,
          walkPhase: a.walkPhase,
          squash: a.squash,
          hitFlash: a.hitFlash,
          isPlayer: false,
          frenzy: false,
          weapon: null,
          swingTimer: 0,
          swingDir: 1,
          allyKind: a.kind === 'trooper' ? 'shambler' : a.kind,
          variantSeed: a.id,
        });
      }

      if (a.hp < a.maxHp) {
        const bw = 24;
        const pct = Math.max(0, a.hp / a.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(a.x - bw / 2, a.y - a.radius - 11, bw, 3);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(a.x - bw / 2, a.y - a.radius - 11, bw * pct, 3);
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (
        (e.kind === 'human_commander' || e.kind === 'mutation_king') &&
        e.arrivalTimer &&
        e.arrivalTimer > 0
      ) {
        const dur = e.arrivalDuration || 1.6;
        drawBossArrivalEffect(ctx, e.kind, e.x, e.y, e.radius, 1 - e.arrivalTimer / dur);
        ctx.save();
        ctx.font = '800 13px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = e.kind === 'mutation_king' ? '#4ade80' : '#38bdf8';
        ctx.fillText('INCOMING BOSS!', e.x, e.y - e.radius - 18);
        ctx.restore();
        continue;
      }

      const moveSpeed = Math.hypot(e.vx, e.vy);
      const walkPhase = moveSpeed > 15 ? performance.now() * 0.012 + e.id : 0;

      if (e.kind === 'human_commander') {
        drawHumanCommander(ctx, e.x, e.y, e.angle, e.radius, getBossState(e.id));
      } else if (e.kind === 'mutation_king') {
        drawMutationKing(ctx, e.x, e.y, e.angle, e.radius, getBossState(e.id));
      } else if (e.kind === 'feral_shambler' || e.kind === 'feral_runner' || e.kind === 'feral_brute') {
        this.drawArticulatedZombie(ctx, {
          x: e.x,
          y: e.y,
          angle: e.angle,
          radius: e.radius,
          walkPhase,
          squash: e.squash,
          hitFlash: e.hitFlash,
          isPlayer: false,
          frenzy: e.kind === 'feral_runner',
          weapon: null,
          swingTimer: 0,
          swingDir: 1,
          allyKind: e.kind === 'feral_brute' ? 'brute' : e.kind === 'feral_runner' ? 'runner' : 'shambler',
          variantSeed: e.id,
        });
      } else {
        if (e.kind === 'bomber') {
          const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.025);
          ctx.save();
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.55})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 6 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = pulse > 0.5 ? '#ef4444' : '#facc15';
          ctx.beginPath();
          ctx.arc(e.x, e.y - e.radius - 6, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const jacketColor =
          e.kind === 'exterminator'
            ? '#7f1d1d'
            : e.kind === 'pyro'
              ? '#ca8a04'
              : e.kind === 'sniper'
                ? '#334155'
                : e.kind === 'shotgunner'
                  ? '#9a3412'
                  : e.kind === 'grenadier'
                    ? '#3f6212'
                    : e.kind === 'riot_shield'
                      ? '#1e293b'
                      : e.kind === 'medic'
                        ? '#e2e8f0'
                        : e.kind === 'jetpack'
                          ? '#0369a1'
                          : e.kind === 'rocket_trooper'
                            ? '#4d7c0f'
                            : '#1e3a8a';

        this.drawArticulatedHuman(ctx, {
          x: e.x,
          y: e.y,
          angle: e.angle,
          radius: e.radius,
          walkPhase,
          squash: e.squash,
          hitFlash: e.hitFlash,
          jacketColor,
          visorColor: e.kind === 'exterminator' ? '#f43f5e' : '#38bdf8',
          weaponKind: e.kind,
          acidGlow: e.acidTimer > 0,
          isLocalPlayer: false,
        });
      }

      const isBossHp =
        e.kind === 'exterminator' ||
        e.kind === 'human_commander' ||
        e.kind === 'mutation_king';
      if (e.hp < e.maxHp || isBossHp) {
        const bw = isBossHp ? 64 : 30;
        const bh = isBossHp ? 7 : 4;
        const pct = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw, bh);
        ctx.fillStyle =
          e.kind === 'mutation_king'
            ? '#4ade80'
            : isBossHp
              ? '#f43f5e'
              : '#ef4444';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw * pct, bh);
        if (e.kind === 'human_commander' || e.kind === 'mutation_king') {
          ctx.fillStyle = '#fef08a';
          ctx.font = '800 11px "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(e.label.toUpperCase(), e.x, e.y - e.radius - 18);
        }
      }

      if (e.state === 'stunned') {
        ctx.fillStyle = '#fde047';
        ctx.font = '700 11px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STUN', e.x, e.y - e.radius - 18);
      }
    }
  }

  private renderRemotePlayers(ctx: CanvasRenderingContext2D): void {
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      const rCharSkin = CHAR_SKINS.find((s) => s.id === rp.charSkin);
      const rWeaponSkin = WEAPON_SKINS.find((s) => s.id === rp.weaponSkin);
      if (rCharSkin) {
        drawSkinAura(ctx, rp.x, rp.y, 20, rCharSkin);
      }
      const swingProg = rp.swingTimer > 0 ? 1 - rp.swingTimer / 0.22 : 0;
      const recoilRatio = rp.swingTimer > 0 ? rp.swingTimer / 0.22 : 0;
      if (rp.team === 'zombie') {
        this.drawArticulatedZombie(ctx, {
          x: rp.x,
          y: rp.y,
          angle: rp.angle,
          radius: 20,
          walkPhase: rp.walkPhase,
          squash: 1,
          hitFlash: rp.hitFlash,
          isPlayer: false,
          frenzy: false,
          weapon: (rp.weapon as WeaponId) || 'bone_cleaver',
          swingTimer: rp.swingTimer,
          swingDir: 1,
          swingProgress: swingProg,
          recoilRatio,
          wSkinColor: rWeaponSkin && rWeaponSkin.id !== 'default' ? rWeaponSkin.color : undefined,
          wSkinGlow: rWeaponSkin && rWeaponSkin.id !== 'default' ? rWeaponSkin.glow : undefined,
          skinId: rp.charSkin || 'default',
          allyKind: 'runner',
        });
      } else {
        this.drawArticulatedHuman(ctx, {
          x: rp.x,
          y: rp.y,
          angle: rp.angle,
          radius: 19,
          walkPhase: rp.walkPhase,
          squash: 1,
          hitFlash: rp.hitFlash,
          jacketColor: rCharSkin && rCharSkin.id !== 'default' ? rCharSkin.color : '#0284c7',
          visorColor: rCharSkin && rCharSkin.id !== 'default' ? rCharSkin.glow : '#bae6fd',
          weaponKind: rp.weapon,
          isLocalPlayer: false,
          swingProgress: swingProg,
          swingDir: 1,
          recoilRatio,
          wSkinColor: rWeaponSkin && rWeaponSkin.id !== 'default' ? rWeaponSkin.color : undefined,
          wSkinGlow: rWeaponSkin && rWeaponSkin.id !== 'default' ? rWeaponSkin.glow : undefined,
          skinId: rp.charSkin || 'default',
        });
      }

      // Nameplate & HP bar
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = rp.team === 'zombie' ? '#4ade80' : '#7dd3fc';
      ctx.fillText(rp.name, rp.x, rp.y - 30);

      const bw = 34;
      const pct = Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(rp.x - bw / 2, rp.y - 25, bw, 4);
      ctx.fillStyle = rp.team === 'zombie' ? '#22c55e' : '#38bdf8';
      ctx.fillRect(rp.x - bw / 2, rp.y - 25, bw * pct, 4);

      // Co-op Squad Aura tether line when standing near a teammate
      if (!this.noBots && rp.team === this.faction && Math.hypot(rp.x - this.player.x, rp.y - this.player.y) <= 260) {
        ctx.strokeStyle = this.faction === 'zombie' ? 'rgba(52, 211, 153, 0.35)' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(this.player.x, this.player.y);
        ctx.lineTo(rp.x, rp.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const bubble = this.remotePingBubbles.get(rp.id);
      if (bubble) {
        this.drawSpeechBubble(ctx, rp.x, rp.y - 44, bubble.text, rp.team);
      }
      ctx.restore();
    }
  }

  private drawSpeechBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    team: Faction
  ): void {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    const w = Math.max(52, ctx.measureText(text).width + 16);
    const h = 22;
    ctx.fillStyle = 'rgba(9, 13, 11, 0.92)';
    ctx.strokeStyle = team === 'zombie' ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 7);
    ctx.restore();
  }

  private renderOffscreenFriendArrows(ctx: CanvasRenderingContext2D): void {
    if (!this.isMultiplayer || this.phase !== 'PLAYING') return;
    const halfW = this.viewW / 2;
    const halfH = this.viewH / 2;
    const margin = 38;

    const targets: Array<{ x: number; y: number; label: string; color: string }> = [];
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      if (rp.team === this.faction || this.noBots) {
        targets.push({
          x: rp.x,
          y: rp.y,
          label: rp.name,
          color: rp.team === 'zombie' ? '#34d399' : '#38bdf8',
        });
      }
    }
    for (const ping of this.pingMarkers) {
      targets.push({
        x: ping.x,
        y: ping.y,
        label: ping.text,
        color: '#fbbf24',
      });
    }

    for (const t of targets) {
      const sx = halfW + (t.x - this.cam.x) * this.cam.zoom;
      const sy = halfH + (t.y - this.cam.y) * this.cam.zoom;
      if (sx >= margin && sx <= this.viewW - margin && sy >= margin && sy <= this.viewH - margin) {
        continue;
      }
      const ang = Math.atan2(sy - halfH, sx - halfW);
      const maxX = halfW - margin;
      const maxY = halfH - margin;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const tx = cos !== 0 ? Math.abs(maxX / cos) : 99999;
      const ty = sin !== 0 ? Math.abs(maxY / sin) : 99999;
      const scale = Math.min(tx, ty);
      const ax = halfW + cos * scale;
      const ay = halfH + sin * scale;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.strokeStyle = '#090d0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.label, 0, -12);
      ctx.restore();
    }
  }

  private renderLocalPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;

    const cSkin = shopStore.getActiveCharSkin();
    const wSkin = shopStore.getActiveWeaponSkin();
    const activeWs = this.weapons[this.activeWeapon];
    const isReloading = Boolean(activeWs?.reloading);
    const swingProgress = p.attackSwingTimer > 0 ? Math.min(1, Math.max(0, 1 - p.attackSwingTimer / 0.18)) : 0;
    const recoilRatio = p.weaponRecoilMax > 0 ? Math.min(1, Math.max(0, p.weaponRecoilTimer / p.weaponRecoilMax)) : 0;

    if (this.faction === 'zombie') {
      if (this.stats.sporeRadius > 0) {
        const pulse = 0.95 + Math.sin(this.sporePulse) * 0.05;
        ctx.save();
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.36)';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.stats.sporeRadius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (this.stats.boneShieldOrbit) {
        for (let s = 0; s < 3; s++) {
          const a = p.orbitAngle + (s * Math.PI * 2) / 3;
          const sx = p.x + Math.cos(a) * 44;
          const sy = p.y + Math.sin(a) * 44;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = '#e2e8f0';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.fillRect(-8, -3, 16, 6);
          ctx.strokeRect(-8, -3, 16, 6);
          ctx.restore();
        }
      }

      this.drawArticulatedZombie(ctx, {
        x: p.x,
        y: p.y,
        angle: p.angle,
        radius: p.radius,
        walkPhase: p.walkPhase,
        squash: p.squash * (1 + Math.sin(performance.now() * 0.009) * 0.045),
        hitFlash: p.hitFlash,
        isPlayer: true,
        frenzy: p.frenzyTimer > 0 || this.comboMultiplier >= 2,
        weapon: this.activeWeapon,
        swingTimer: p.attackSwingTimer,
        swingDir: p.swingDir,
        swingProgress,
        recoilRatio,
        reloading: isReloading,
        wSkinColor: wSkin.id !== 'default' ? wSkin.color : undefined,
        wSkinGlow: wSkin.id !== 'default' ? wSkin.glow : undefined,
        skinId: cSkin.id,
      });
    } else {
      const cls = HUMAN_CLASSES[this.humanClass] ?? HUMAN_CLASSES.scout;
      this.drawArticulatedHuman(ctx, {
        x: p.x,
        y: p.y,
        angle: p.angle,
        radius: p.radius,
        walkPhase: p.walkPhase,
        squash: p.squash * (1 + Math.sin(performance.now() * 0.009) * 0.045),
        hitFlash: p.hitFlash,
        jacketColor: cSkin.id !== 'default' ? cSkin.color : (cls.color === '#38bdf8' ? '#0284c7' : cls.color === '#fb923c' ? '#c2410c' : cls.color === '#f43f5e' ? '#be123c' : '#b45309'),
        visorColor: cSkin.id !== 'default' ? cSkin.glow : '#e0f2fe',
        weaponKind: this.activeWeapon,
        isLocalPlayer: true,
        swingProgress,
        swingDir: p.swingDir,
        recoilRatio,
        reloading: isReloading,
        wSkinColor: wSkin.id !== 'default' ? wSkin.color : undefined,
        wSkinGlow: wSkin.id !== 'default' ? wSkin.glow : undefined,
        skinId: cSkin.id,
      });
    }

    if (this.squadAuraActive) {
      ctx.save();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('SQUAD AURA +12%', p.x, p.y + p.radius + 16);
      ctx.restore();
    }
    if (this.localPingBubble) {
      this.drawSpeechBubble(ctx, p.x, p.y - p.radius - 16, this.localPingBubble.text, this.faction);
    }

    if (cSkin.id !== 'default') {
      drawSkinAura(ctx, p.x, p.y, p.radius, cSkin);
    }

    // PLAYER_BOSS_RENDER
    if (bossTransform.isActive('zombie')) {
      drawMutationKing(ctx, p.x, p.y, p.angle, p.radius * 1.45, {
        shieldTimer: 0,
        rageTimer: bossTransform.rageTimer > 0 ? 1 : 0.4,
        cloudTimer: 1,
        abilityCooldown: 0,
        telegraphTimer: 0,
        pendingAttack: null,
      });
    } else if (bossTransform.isActive('human')) {
      drawHumanCommander(ctx, p.x, p.y, p.angle, p.radius * 1.4, {
        shieldTimer: bossTransform.shieldTimer,
        rageTimer: 0,
        cloudTimer: 0,
        abilityCooldown: 0,
        telegraphTimer: 0,
        pendingAttack: null,
      });
    }

    // Reload progress arc around player
    if (isReloading && activeWs) {
      const totalReload = Math.max(0.1, WEAPONS[this.activeWeapon].reloadTime / this.stats.reloadMult);
      const pct = Math.max(0, Math.min(1, 1 - activeWs.reloadTimer / totalReload));
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 11, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Visual combo streak aura
    if (this.comboMultiplier >= 1.5) {
      ctx.save();
      ctx.strokeStyle = this.comboMultiplier >= 2.5 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 13 + Math.sin(this.sporePulse * 2) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawArticulatedHuman(
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      angle: number;
      radius: number;
      walkPhase: number;
      squash: number;
      hitFlash: number;
      jacketColor: string;
      visorColor: string;
      weaponKind: string;
      acidGlow?: boolean;
      isLocalPlayer: boolean;
      swingProgress?: number;
      swingDir?: number;
      recoilRatio?: number;
      reloading?: boolean;
      wSkinColor?: string;
      wSkinGlow?: string;
      skinId?: string;
    }
  ): void {
    const {
      x,
      y,
      angle,
      radius,
      walkPhase,
      squash,
      hitFlash,
      jacketColor,
      visorColor,
      weaponKind,
      acidGlow,
      isLocalPlayer,
      swingProgress = 0,
      swingDir = 1,
      recoilRatio = 0,
      reloading = false,
      wSkinColor,
      wSkinGlow,
      skinId = 'default',
    } = opts;
    const stride = Math.sin(walkPhase) * 6.5;

    ctx.save();
    ctx.translate(x, y);

    if (isLocalPlayer) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 6, radius * 1.0, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    ctx.scale(squash, 2 - squash);

    // Tactical boots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(stride - 5, -radius * 0.68, 10, 6, 3);
    ctx.roundRect(-stride - 5, radius * 0.68 - 6, 10, 6, 3);
    ctx.fill();

    if (skinId !== 'default') {
      drawPlayerSkinModelAccents(ctx, skinId, radius, false);
    } else if (!isLocalPlayer) {
      drawHumanVariantGear(ctx, weaponKind, radius);
    }

    ctx.fillStyle = hitFlash > 0 ? '#ffffff' : jacketColor;
    ctx.beginPath();
    ctx.roundRect(-radius * 0.55, -radius * 0.88, radius * 1.1, radius * 1.76, 8);
    ctx.fill();
    ctx.strokeStyle = acidGlow ? '#34d399' : '#090d0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#d6b48c';
    ctx.beginPath();
    ctx.roundRect(2, -radius * 0.72, 13, 5, 2.5);
    ctx.roundRect(4, radius * 0.38, 14, 5, 2.5);
    ctx.fill();

    if (weaponKind in WEAPONS) {
      drawAnimatedEquippedWeapon(ctx, {
        weaponId: weaponKind,
        radius,
        walkPhase,
        swingProgress,
        swingDir,
        recoilRatio,
        reloading,
        skinColor: wSkinColor,
        skinGlow: wSkinGlow,
      });
    } else if (weaponKind === 'sniper') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, 2, 32, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(14, 1, 10, 6);
    } else if (weaponKind === 'exterminator') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(8, -14, 26, 6);
      ctx.fillRect(8, 8, 26, 6);
    } else if (
      weaponKind === 'shotgunner' ||
      weaponKind === 'pyro' ||
      weaponKind === 'grenadier'
    ) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(7, 1, 22, 6);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(10, 3, 16, 4.5);
    }

    ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.arc(1, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = visorColor;
    ctx.fillRect(radius * 0.22, -4, 4, 8);

    ctx.restore();
  }

  private drawArticulatedZombie(
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      angle: number;
      radius: number;
      walkPhase: number;
      squash: number;
      hitFlash: number;
      isPlayer: boolean;
      frenzy: boolean;
      weapon: WeaponId | null;
      swingTimer: number;
      swingDir: number;
      swingProgress?: number;
      recoilRatio?: number;
      reloading?: boolean;
      wSkinColor?: string;
      wSkinGlow?: string;
      skinId?: string;
      variantSeed?: number;
      allyKind?: 'shambler' | 'runner' | 'brute';
    }
  ): void {
    const {
      x,
      y,
      angle,
      radius,
      walkPhase,
      squash,
      hitFlash,
      isPlayer,
      frenzy,
      weapon,
      swingTimer,
      swingDir,
      swingProgress = 0,
      recoilRatio = 0,
      reloading = false,
      wSkinColor,
      wSkinGlow,
      skinId = 'default',
      variantSeed,
      allyKind,
    } = opts;
    const stride = Math.sin(walkPhase) * (isPlayer ? 8 : 6);
    const sway = Math.cos(walkPhase) * 0.08;

    ctx.save();
    ctx.translate(x, y);

    if (isPlayer) {
      ctx.strokeStyle = shopStore.getActiveCharSkin().id !== 'default' ? shopStore.getActiveCharSkin().glow : 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 7, radius * 1.05, radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle + sway);
    ctx.scale(squash, 2 - squash);
    if (!isPlayer && !weapon) {
      drawZombieMeleeWeapon(ctx, allyKind === 'brute' ? 3 : allyKind === 'runner' ? 2 : Math.round(radius) === 23 ? 4 : Math.round(radius) === 15 ? 6 : 0, radius, walkPhase);
    }

    const explicitZombieSkin =
      skinId !== 'default' ? CHAR_SKINS.find((s) => s.id === skinId) : undefined;
    const skinColor =
      hitFlash > 0
        ? '#ffffff'
        : isPlayer && shopStore.getActiveCharSkin().id !== 'default'
          ? shopStore.getActiveCharSkin().color
          : explicitZombieSkin
            ? explicitZombieSkin.color
            : isPlayer
              ? frenzy
                ? '#84cc16'
                : '#65a30d'
              : allyKind === 'brute'
                ? '#4d7c0f'
                : allyKind === 'runner'
                  ? '#65a30d'
                  : '#4b6b28';

    const coatColor =
      hitFlash > 0
        ? '#ffffff'
        : isPlayer
          ? '#1e293b'
          : allyKind === 'brute'
            ? '#3f2e21'
            : '#29352f';

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(stride - 5, -radius * 0.65, 11, 6, 3);
    ctx.roundRect(-stride - 5, radius * 0.65 - 6, 11, 6, 3);
    ctx.fill();

    const isMelee = weapon === 'bone_cleaver' || weapon === 'chainsaw' || weapon === 'stun_baton';
    const swingAngle = isMelee && swingTimer > 0 ? (-0.95 + (swingProgress || 0.5) * 1.9) * swingDir : 0;
    ctx.save();
    ctx.translate(2, -radius * 0.78);
    ctx.rotate(weapon && !isMelee ? 0.32 - recoilRatio * 0.15 : -0.15 + Math.sin(walkPhase) * 0.14);
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.roundRect(0, -3, radius * 0.95, 6, 3);
    ctx.fill();
    ctx.fillStyle = isPlayer && this.mutations.feral_claws > 0 ? '#f97316' : '#cbd5e1';
    ctx.fillRect(radius * 0.9, -3, 5, 2);
    ctx.fillRect(radius * 0.9, 1, 5, 2);
    ctx.restore();

    ctx.save();
    ctx.translate(2, radius * 0.62);
    ctx.rotate(swingAngle);
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.roundRect(0, -3, radius * 0.95, 6, 3);
    ctx.fill();
    if (!weapon) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(radius * 0.9, -2, 5, 2);
      ctx.fillRect(radius * 0.9, 1, 5, 2);
    }
    ctx.restore();

    ctx.fillStyle = coatColor;
    ctx.beginPath();
    ctx.roundRect(-radius * 0.56, -radius * 0.88, radius * 1.12, radius * 1.76, 8);
    ctx.fill();
    ctx.strokeStyle = '#090d0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-radius * 0.36, -6, 4, 3);
    ctx.fillRect(-radius * 0.36, -1, 4, 3);
    ctx.fillRect(-radius * 0.36, 4, 4, 3);

    if (isPlayer && this.mutations.bone_plating > 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(-5, -radius * 0.98, 12, 6, 3);
      ctx.roundRect(-5, radius * 0.98 - 6, 12, 6, 3);
      ctx.fill();
    }

    if (isPlayer && this.mutations.acid_glands > 0) {
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(-6, -8, 4.2, 0, Math.PI * 2);
      ctx.arc(-7, 7, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isPlayer && this.mutations.feral_claws > 0) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.9);
      ctx.lineTo(-10, -radius * 1.25);
      ctx.lineTo(-7, -radius * 0.72);
      ctx.fill();
    }

    if (skinId !== 'default') {
      drawPlayerSkinModelAccents(ctx, skinId, radius, true);
    } else if (!isPlayer && variantSeed !== undefined) {
      drawZombieVariantSkin(ctx, variantSeed, radius);
    }

    if (weapon) {
      drawAnimatedEquippedWeapon(ctx, {
        weaponId: weapon,
        radius,
        walkPhase,
        swingProgress: swingProgress || (swingTimer > 0 ? 1 - Math.min(1, swingTimer / 0.18) : 0),
        swingDir,
        recoilRatio,
        reloading,
        skinColor: wSkinColor,
        skinGlow: wSkinGlow,
      });
    }

    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(3, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(radius * 0.44, -4, 3, 2.5);
    ctx.fillRect(radius * 0.44, 1.5, 3, 2.5);

    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(-1, 0, radius * 0.42, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();

    ctx.fillStyle = frenzy ? '#ef4444' : isPlayer ? '#bef264' : '#86efac';
    ctx.beginPath();
    ctx.arc(radius * 0.36, -3.8, 2.3, 0, Math.PI * 2);
    ctx.arc(radius * 0.36, 3.8, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const proj of this.projectiles) {
      ctx.save();
      if (proj.kind === 'enemy_grenade') {
        const t = 1 - proj.life / proj.maxLife;
        const arcHeight = Math.sin(t * Math.PI) * 38;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y - arcHeight, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (proj.kind === 'rocket' || proj.kind === 'enemy_rocket') {
        const ang = Math.atan2(proj.vy, proj.vx);
        ctx.translate(proj.x, proj.y);
        ctx.rotate(ang);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-10, -5);
        ctx.lineTo(-10, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-10, -3.5, 16, 7);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(6, -4.5);
        ctx.lineTo(15, 0);
        ctx.lineTo(6, 4.5);
        ctx.closePath();
        ctx.fill();
      } else if (proj.kind === 'plasma') {
        ctx.fillStyle = 'rgba(232, 121, 249, 0.35)';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = proj.trailColor;
        ctx.lineWidth = proj.radius * 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y);
        ctx.lineTo(proj.x - proj.vx * 0.022, proj.y - proj.vy * 0.022);
        ctx.stroke();

        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderPingMarkers(ctx: CanvasRenderingContext2D): void {
    for (const ping of this.pingMarkers) {
      const alpha = Math.min(1, ping.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ping.team === 'zombie' ? '#4ade80' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ping.x, ping.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`${ping.name}: ${ping.text}`, ping.x, ping.y - 34);
      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090d0b';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
