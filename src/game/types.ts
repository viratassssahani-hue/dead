export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'MUTATION_TREE'
  | 'PAUSED'
  | 'GAME_OVER';

export type Faction = 'zombie' | 'human';

export type HumanClassId = 'scout' | 'breacher' | 'marksman' | 'pyro' | 'medic' | 'heavy';

export type MapId =
  | 'overgrown_grassland'
  | 'scorched_desert'
  | 'plague_swamp'
  | 'cursed_graveyard'
  | 'frostbite_tundra'
  | 'ashen_wasteland';

export interface MapSpec {
  id: MapId;
  name: string;
  subtitle: string;
  floorColor: string;
  gridColor: string;
  borderColor: string;
  accentColor: string;
  zombieSpawn: { x: number; y: number };
  humanSpawn: { x: number; y: number };
  barrelCount: number;
  obstacles: Obstacle[];
}

export type WeaponId =
  | 'bone_cleaver'
  | 'chainsaw'
  | 'stun_baton'
  | 'scrap_revolver'
  | 'bio_scattergun'
  | 'acid_spitter'
  | 'spine_railgun'
  | 'rocket_launcher'
  | 'minigun'
  | 'plasma_cannon'
  | 'tactical_smg'
  | 'riot_shotgun'
  | 'laser_rifle'
  | 'pyro_thrower';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  slot: number;
  faction: Faction;
  kind: 'melee' | 'ranged';
  damage: number;
  cooldown: number;
  range: number;
  spread: number;
  pellets: number;
  projectileSpeed: number;
  pierce: number;
  ammoMax: number; // 0 = unlimited / melee
  reloadTime: number;
  color: string;
  accentColor: string;
  description: string;
  unlockHint: string;
  acidChance?: number;
  healOnKill?: number;
  knockback: number;
}

export type MutationBranch = 'feral' | 'toxic' | 'revenant';

export type MutationId =
  // Branch 1: Feral Predator
  | 'feral_claws'
  | 'adrenal_rush'
  | 'predator_leap'
  | 'blood_frenzy'
  | 'apex_stalker'
  // Branch 2: Toxic Abomination
  | 'acid_glands'
  | 'spore_aura'
  | 'volatile_pus'
  | 'caustic_blood'
  | 'plague_sovereign'
  // Branch 3: Armed Revenant
  | 'bone_plating'
  | 'scavenger_grip'
  | 'hollow_marrow'
  | 'undying_regen'
  | 'iron_lich';

export interface MutationNode {
  id: MutationId;
  branch: MutationBranch;
  tier: 1 | 2 | 3 | 4;
  columnOffset: 'left' | 'center' | 'right';
  name: string;
  maxRank: number;
  requires: MutationId[];
  requiresMode?: 'all' | 'any';
  isKeystone?: boolean;
  summary: string;
  perRankText: string;
}

export type EnemyKind =
  | 'scout'
  | 'shotgunner'
  | 'sniper'
  | 'pyro'
  | 'grenadier'
  | 'riot_shield'
  | 'medic'
  | 'jetpack'
  | 'rocket_trooper'
  | 'exterminator'
  | 'feral_shambler'
  | 'feral_runner'
  | 'feral_brute'
  | 'bomber'
  | 'human_commander'
  | 'mutation_king';

export interface ZombieStats {
  maxHp: number;
  hp: number;
  moveSpeed: number;
  armor: number;
  meleeDamageMult: number;
  meleeArcMult: number;
  rangedDamageMult: number;
  fireRateMult: number;
  reloadMult: number;
  bonusPierce: number;
  dashCooldownMult: number;
  dashDamage: number;
  killHeal: number;
  regenPerSec: number;
  acidDps: number;
  sporeRadius: number;
  sporeDps: number;
  volatileBurst: boolean;
  causticDeathPools: boolean;
  plagueChain: boolean;
  apexExecute: boolean;
  twinShot: boolean;
  boneShieldOrbit: boolean;
  secondWindReady: boolean;
}

export interface PlayerWeaponState {
  id: WeaponId;
  unlocked: boolean;
  ammo: number;
  reloading: boolean;
  reloadTimer: number;
}

export type AchievementId =
  | 'first_blood'
  | 'streak_15'
  | 'horde_alpha'
  | 'mutation_master'
  | 'armory_scavenger'
  | 'hunter_purge'
  | 'apex_1000';

export interface AchievementRecord {
  id: AchievementId;
  title: string;
  description: string;
  badgeCode: string;
  color: string;
  rewardXp: number;
  progress: number;
  target: number;
  unlocked: boolean;
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  killerTeam: Faction;
  victimName: string;
  weaponName: string;
}

export interface RemotePlayer {
  id: string;
  name: string;
  team: Faction;
  humanClass: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  angle: number;
  targetAngle: number;
  hp: number;
  maxHp: number;
  weapon: string;
  level: number;
  kills: number;
  alive: boolean;
  walkPhase: number;
  hitFlash: number;
  swingTimer: number;
  lastPacketAt: number;
  lastPacketSeq: number;
  charSkin?: string;
  weaponSkin?: string;
}

export interface PingMarker {
  id: number;
  name: string;
  team: Faction;
  x: number;
  y: number;
  text: string;
  life: number;
}

export interface HUDStateSnapshot {
  phase: GamePhase;
  faction: Faction;
  humanClass: HumanClassId;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  mutationPoints: number;
  wave: number;
  enemiesRemaining: number;
  alliesCount: number;
  maxAllies: number;
  kills: number;
  lifetimeKills: number;
  score: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  activeWeapon: WeaponId;
  weapons: PlayerWeaponState[];
  dashCooldownRatio: number;
  frenzyTimer: number;
  mutations: Record<MutationId, number>;
  waveBanner: string | null;
  lastUnlockBanner: string | null;
  achievementToast: AchievementRecord | null;
  achievements: AchievementRecord[];
  secondWindAvailable: boolean;
  isMultiplayer: boolean;
  roomCode: string | null;
  mapId: MapId;
  noBots: boolean;
  respawnTimer: number;
  p2pConnectedPeers: number;
  zombieTeamScore: number;
  humanTeamScore: number;
  pvpWinner: Faction | null;
  waveEvent: string | null;
  killFeed: KillFeedItem[];
  remoteCount: number;
}

export interface AllyZombie {
  id: number;
  faction: Faction;
  kind: 'shambler' | 'runner' | 'brute' | 'trooper';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  walkPhase: number;
  attackTimer: number;
  hitFlash: number;
  squash: number;
}

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  hasAimVector: boolean;
  firing: boolean;
  dashJustPressed: boolean;
  mouseScreenX: number;
  mouseScreenY: number;
  usingMouse: boolean;
}

export interface Obstacle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'barrier'
    | 'car'
    | 'crate_block'
    | 'tree_cluster'
    | 'moss_rock'
    | 'timber_log'
    | 'sandstone_rock'
    | 'cactus_cluster'
    | 'swamp_dock'
    | 'tombstone'
    | 'crypt'
    | 'iron_fence'
    | 'ice_glacier'
    | 'obsidian_rock';
}

export interface Barrel {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  exploded: boolean;
  hitFlash: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  state: 'chase' | 'windup' | 'cooldown' | 'stunned';
  stateTimer: number;
  windupDuration: number;
  hitFlash: number;
  squash: number;
  acidTimer: number;
  acidDps: number;
  slowTimer: number;
  targetX: number;
  targetY: number;
  burstLeft: number;
  xpValue: number;
  scoreValue: number;
  label: string;
  arrivalTimer?: number;
  arrivalDuration?: number;
  telegraphKind?:
    | 'missile'
    | 'laser'
    | 'slam'
    | 'shield'
    | 'orbital_strike'
    | 'drone_summon'
    | 'acid_nova'
    | 'leap'
    | 'bone_fan'
    | 'rage'
    | 'shockwave_roar'
    | 'horde_summon'
    | null;
  telegraphX?: number;
  telegraphY?: number;
  telegraphAngle?: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  ownerTeam: Faction;
  remoteOwnerId?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierceLeft: number;
  hitEnemyIds: number[];
  color: string;
  trailColor: string;
  kind: 'bullet' | 'pellet' | 'acid' | 'spine' | 'rocket' | 'plasma' | 'enemy_bullet' | 'enemy_flame' | 'enemy_grenade' | 'enemy_rocket';
  knockback: number;
  appliesAcid?: boolean;
  targetX?: number;
  targetY?: number;
  startX?: number;
  startY?: number;
  blastRadius?: number;
}

export interface AcidPool {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  dps: number;
  fromPlayer: boolean;
}

export interface BloodDecal {
  x: number;
  y: number;
  radius: number;
  angle: number;
  elongation: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Pickup {
  id: number;
  kind: 'dna' | 'medkit' | 'weapon_crate' | 'overdrive' | 'coin_stash' | 'ally_beacon';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  weaponUnlock?: WeaponId;
  life: number;
  bobPhase: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  ring?: boolean;
}

export interface SlashArcEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}
