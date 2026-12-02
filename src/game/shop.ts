export interface SkinStatMod {
  hpBonus?: number;
  speedMult?: number;
  damageMult?: number;
  fireRateMult?: number;
  reloadMult?: number;
  armorBonus?: number;
  regenBonus?: number;
  coinMult?: number;
  cooldownMult?: number;
  bonusPierce?: number;
  critChance?: number;
  slowDuration?: number;
  healOnKill?: number;
}

export interface SkinItem {
  id: string;
  name: string;
  price: number;
  color: string;
  glow: string;
  aura?: string;
  perkLabel: string;
  statMod: SkinStatMod;
}

export type ArmoryUpgradeId =
  | 'vitality_core'
  | 'hollow_rounds'
  | 'kinetic_boots'
  | 'quick_mag'
  | 'scavenger_magnet'
  | 'pack_leader'
  | 'vampire_fangs'
  | 'luck_module';

export interface ArmoryUpgradeSpec {
  id: ArmoryUpgradeId;
  name: string;
  description: string;
  maxRank: number;
  basePrice: number;
  priceStep: number;
  perRankLabel: string;
}

export type FieldDropId = 'medkit_ammo' | 'allies' | 'weapon_crate' | 'frenzy' | 'boss_charge';

export interface FieldDropSpec {
  id: FieldDropId;
  name: string;
  description: string;
  price: number;
  accent: string;
}

export const ARMORY_UPGRADES: ArmoryUpgradeSpec[] = [
  {
    id: 'vitality_core',
    name: 'Vitality Core',
    description: 'Reinforces cellular armor and passive field recovery.',
    maxRank: 5,
    basePrice: 120,
    priceStep: 90,
    perRankLabel: '+20 Max HP · +0.8 HP/s',
  },
  {
    id: 'hollow_rounds',
    name: 'Apex Payload',
    description: 'Boosts both melee cleaves and firearm stopping power.',
    maxRank: 5,
    basePrice: 140,
    priceStep: 100,
    perRankLabel: '+8% All Damage',
  },
  {
    id: 'kinetic_boots',
    name: 'Kinetic Thrusters',
    description: 'Increases sprint speed and shortens dash recharge.',
    maxRank: 5,
    basePrice: 110,
    priceStep: 85,
    perRankLabel: '+5% Move Speed · -6% Dash CD',
  },
  {
    id: 'quick_mag',
    name: 'Rapid Striker',
    description: 'Speeds up weapon cycling and tactical magazine swaps.',
    maxRank: 5,
    basePrice: 130,
    priceStep: 95,
    perRankLabel: '+9% Fire Rate · +14% Reload',
  },
  {
    id: 'scavenger_magnet',
    name: 'Scavenger Magnet',
    description: 'Pulls orbs from farther away and boosts coin loot.',
    maxRank: 5,
    basePrice: 100,
    priceStep: 80,
    perRankLabel: '+35px Magnet · +12% Coins',
  },
  {
    id: 'pack_leader',
    name: 'Squad Command',
    description: 'Increases max allied zombies/troopers by +1 per rank.',
    maxRank: 4,
    basePrice: 160,
    priceStep: 120,
    perRankLabel: '+1 Max Ally',
  },
  {
    id: 'vampire_fangs',
    name: 'Blood Siphon',
    description: 'Steals life from every eliminated target in solo & PvP.',
    maxRank: 5,
    basePrice: 135,
    priceStep: 95,
    perRankLabel: '+3 HP Heal on Kill',
  },
  {
    id: 'luck_module',
    name: 'Critical Matrix',
    description: 'Boosts critical strike odds and bonus coin loot.',
    maxRank: 5,
    basePrice: 145,
    priceStep: 100,
    perRankLabel: '+6% Crit (1.85x) · +10% Coins',
  },
];

export const FIELD_DROPS: FieldDropSpec[] = [
  {
    id: 'medkit_ammo',
    name: 'Emergency Med & Ammo',
    description: 'Restore 60% HP and refill all unlocked weapon magazines immediately.',
    price: 75,
    accent: '#4ade80',
  },
  {
    id: 'allies',
    name: 'Deploy 2 Backup Allies',
    description: 'Summons 2 allied fighters right beside you.',
    price: 120,
    accent: '#38bdf8',
  },
  {
    id: 'weapon_crate',
    name: 'Supply Weapon Crate',
    description: 'Unlocks your next locked firearm immediately and equips it.',
    price: 150,
    accent: '#fbbf24',
  },
  {
    id: 'frenzy',
    name: 'Overdrive Surge (15s)',
    description: 'Grants 15 seconds of hyper speed and rapid fire.',
    price: 140,
    accent: '#f97316',
  },
  {
    id: 'boss_charge',
    name: 'Boss Core (+30 Kills)',
    description: 'Adds +30 kills toward Zombie Boss or Human Boss form.',
    price: 180,
    accent: '#c084fc',
  },
];

export const CHAR_SKINS: SkinItem[] = [
  {
    id: 'default',
    name: 'Classic Survivor',
    price: 0,
    color: '#10b981',
    glow: '#34d399',
    aura: 'ring',
    perkLabel: 'Standard Balanced Frame',
    statMod: {},
  },
  {
    id: 'cyber_ninja',
    name: 'Cyber Ninja',
    price: 150,
    color: '#0ea5e9',
    glow: '#38bdf8',
    aura: 'electric',
    perkLabel: '+10% Move Speed · -12% Dash CD',
    statMod: { speedMult: 0.1, cooldownMult: 0.12 },
  },
  {
    id: 'cyber',
    name: 'Neon Cyborg',
    price: 180,
    color: '#06b6d4',
    glow: '#22d3ee',
    aura: 'electric',
    perkLabel: '+10% Fire Rate · +10% Reload',
    statMod: { fireRateMult: 0.1, reloadMult: 0.1 },
  },
  {
    id: 'hazmat_suit',
    name: 'Hazmat Bio-Unit',
    price: 220,
    color: '#eab308',
    glow: '#fef08a',
    aura: 'bubbles',
    perkLabel: '+35 Max HP · +6% Armor',
    statMod: { hpBonus: 35, armorBonus: 0.06 },
  },
  {
    id: 'frost_wraith',
    name: 'Frost Wraith',
    price: 260,
    color: '#38bdf8',
    glow: '#e0f2fe',
    aura: 'frost',
    perkLabel: '+8% Speed · +15% Reload · -12% Dash CD',
    statMod: { speedMult: 0.08, reloadMult: 0.15, cooldownMult: 0.12 },
  },
  {
    id: 'toxic_mutant',
    name: 'Plague Stalker',
    price: 300,
    color: '#22c55e',
    glow: '#86efac',
    aura: 'bubbles',
    perkLabel: '+25 HP · +1.8 HP/s Regen · +6% Damage',
    statMod: { hpBonus: 25, regenBonus: 1.8, damageMult: 0.06 },
  },
  {
    id: 'reaper',
    name: 'Blood Reaper',
    price: 340,
    color: '#ef4444',
    glow: '#f87171',
    aura: 'orbit',
    perkLabel: '+12% All Damage · +8% Crit',
    statMod: { damageMult: 0.12, critChance: 0.08 },
  },
  {
    id: 'crimson_knight',
    name: 'Crimson Knight',
    price: 390,
    color: '#b91c1c',
    glow: '#fca5a5',
    aura: 'flame',
    perkLabel: '+55 Max HP · +9% Armor',
    statMod: { hpBonus: 55, armorBonus: 0.09 },
  },
  {
    id: 'phantom',
    name: 'Shadow Wraith',
    price: 450,
    color: '#a855f7',
    glow: '#d8b4fe',
    aura: 'void',
    perkLabel: '+12% Move Speed · +10% Damage',
    statMod: { speedMult: 0.12, damageMult: 0.1 },
  },
  {
    id: 'void_phantom',
    name: 'Void Sovereign',
    price: 520,
    color: '#6d28d9',
    glow: '#c084fc',
    aura: 'void',
    perkLabel: '+14% Damage · +12% Fire Rate · +15% Coins',
    statMod: { damageMult: 0.14, fireRateMult: 0.12, coinMult: 0.15 },
  },
  {
    id: 'inferno_demon',
    name: 'Inferno Apex',
    price: 580,
    color: '#ea580c',
    glow: '#fdba74',
    aura: 'flame',
    perkLabel: '+18% All Damage · +40 Max HP',
    statMod: { damageMult: 0.18, hpBonus: 40 },
  },
  {
    id: 'gold',
    name: 'Gold Titan',
    price: 700,
    color: '#f59e0b',
    glow: '#fde047',
    aura: 'sparkle',
    perkLabel: '+35% Coin Gain · +45 HP · +8% Armor',
    statMod: { coinMult: 0.35, hpBonus: 45, armorBonus: 0.08 },
  },
  {
    id: 'apex_prism',
    name: 'Prismatic Overlord',
    price: 900,
    color: '#ec4899',
    glow: '#f9a8d4',
    aura: 'rainbow',
    perkLabel: '+16% DMG/SPD/Fire · +50 HP · +25% Coins',
    statMod: {
      damageMult: 0.16,
      speedMult: 0.16,
      fireRateMult: 0.16,
      hpBonus: 50,
      coinMult: 0.25,
    },
  },
  {
    id: 'neon_samurai',
    name: 'Cyber Ronin',
    price: 360,
    color: '#2563eb',
    glow: '#60a5fa',
    aura: 'electric',
    perkLabel: '+14% Speed · +12% Crit · -15% Dash CD',
    statMod: { speedMult: 0.14, critChance: 0.12, cooldownMult: 0.15 },
  },
  {
    id: 'doom_trooper',
    name: 'Bio-Hazard Titan',
    price: 480,
    color: '#15803d',
    glow: '#bef264',
    aura: 'bubbles',
    perkLabel: '+75 Max HP · +12% Armor · +10% DMG',
    statMod: { hpBonus: 75, armorBonus: 0.12, damageMult: 0.1 },
  },
  {
    id: 'eclipse_king',
    name: 'Eclipse Monarch',
    price: 820,
    color: '#be123c',
    glow: '#fda4af',
    aura: 'orbit',
    perkLabel: '+6 HP/Kill · +18% DMG · +12% Fire Rate',
    statMod: { healOnKill: 6, damageMult: 0.18, fireRateMult: 0.12 },
  },
];

export const WEAPON_SKINS: SkinItem[] = [
  {
    id: 'default',
    name: 'Standard Issue',
    price: 0,
    color: '#cbd5e1',
    glow: '#94a3b8',
    aura: 'ring',
    perkLabel: 'Factory Calibration',
    statMod: {},
  },
  {
    id: 'plasma',
    name: 'Plasma Blue',
    price: 120,
    color: '#38bdf8',
    glow: '#7dd3fc',
    aura: 'electric',
    perkLabel: '+8% Fire Rate · +10% Reload',
    statMod: { fireRateMult: 0.08, reloadMult: 0.1 },
  },
  {
    id: 'plasma_edge',
    name: 'Plasma Edge',
    price: 160,
    color: '#06b6d4',
    glow: '#67e8f9',
    aura: 'electric',
    perkLabel: '+10% Weapon Damage · +8% Fire Rate',
    statMod: { damageMult: 0.1, fireRateMult: 0.08 },
  },
  {
    id: 'arctic_pulse',
    name: 'Arctic Cryo',
    price: 210,
    color: '#7dd3fc',
    glow: '#e0f2fe',
    aura: 'frost',
    perkLabel: 'Chills Targets 1.2s · +12% Reload',
    statMod: { slowDuration: 1.2, reloadMult: 0.12 },
  },
  {
    id: 'toxic',
    name: 'Toxic Acid',
    price: 250,
    color: '#4ade80',
    glow: '#86efac',
    aura: 'bubbles',
    perkLabel: '+12% Weapon Damage',
    statMod: { damageMult: 0.12 },
  },
  {
    id: 'toxic_fang',
    name: 'Bio-Venom Fang',
    price: 290,
    color: '#16a34a',
    glow: '#bbf7d0',
    aura: 'bubbles',
    perkLabel: '+14% Damage · +10% Crit Chance',
    statMod: { damageMult: 0.14, critChance: 0.1 },
  },
  {
    id: 'crimson',
    name: 'Crimson Fury',
    price: 400,
    color: '#fb7185',
    glow: '#fda4af',
    aura: 'flame',
    perkLabel: '+15% Crit Chance (2x) · +10% Fire Rate',
    statMod: { critChance: 0.15, fireRateMult: 0.1 },
  },
  {
    id: 'inferno_core',
    name: 'Inferno Core',
    price: 440,
    color: '#ea580c',
    glow: '#fdba74',
    aura: 'flame',
    perkLabel: '+18% Weapon Damage · +10% Fire Rate',
    statMod: { damageMult: 0.18, fireRateMult: 0.1 },
  },
  {
    id: 'royal_gold',
    name: 'Royal Gold',
    price: 550,
    color: '#ca8a04',
    glow: '#fde047',
    aura: 'sparkle',
    perkLabel: '+25% Reload · +25% Coin Gain',
    statMod: { reloadMult: 0.25, coinMult: 0.25 },
  },
  {
    id: 'solar',
    name: 'Solar Sovereign',
    price: 620,
    color: '#facc15',
    glow: '#fef08a',
    aura: 'sparkle',
    perkLabel: '+16% Damage · +16% Fire Rate · +10% Crit',
    statMod: { damageMult: 0.16, fireRateMult: 0.16, critChance: 0.1 },
  },
  {
    id: 'obsidian_neon',
    name: 'Void Obsidian',
    price: 750,
    color: '#9333ea',
    glow: '#e879f9',
    aura: 'void',
    perkLabel: '+1 Bullet Pierce · +20% Damage · +12% Crit',
    statMod: { bonusPierce: 1, damageMult: 0.2, critChance: 0.12 },
  },
  {
    id: 'electric_storm',
    name: 'Storm Arc',
    price: 330,
    color: '#0284c7',
    glow: '#38bdf8',
    aura: 'electric',
    perkLabel: '+15% Fire Rate · +10% Crit · +12% Reload',
    statMod: { fireRateMult: 0.15, critChance: 0.1, reloadMult: 0.12 },
  },
  {
    id: 'vampire_ruby',
    name: 'Blood Ruby',
    price: 500,
    color: '#e11d48',
    glow: '#fda4af',
    aura: 'orbit',
    perkLabel: '+16% Damage · +4 HP Heal/Kill',
    statMod: { damageMult: 0.16, healOnKill: 4 },
  },
];

export interface ShopState {
  coins: number;
  ownedCharSkins: string[];
  ownedWeaponSkins: string[];
  equippedCharSkin: string;
  equippedWeaponSkin: string;
  upgrades: Record<ArmoryUpgradeId, number>;
}

export interface CombinedShopBonuses {
  hpBonus: number;
  speedMult: number;
  damageMult: number;
  fireRateMult: number;
  reloadMult: number;
  armorBonus: number;
  regenBonus: number;
  coinMult: number;
  cooldownMult: number;
  bonusPierce: number;
  critChance: number;
  slowDuration: number;
  magnetBonus: number;
  extraAllies: number;
  healOnKillBonus: number;
}

const KEY = 'dead_reign_shop_v1';

function defaultUpgrades(): Record<ArmoryUpgradeId, number> {
  return {
    vitality_core: 0,
    hollow_rounds: 0,
    kinetic_boots: 0,
    quick_mag: 0,
    scavenger_magnet: 0,
    pack_leader: 0,
    vampire_fangs: 0,
    luck_module: 0,
  };
}

class ShopStore {
  private state: ShopState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = this.load();
  }

  private load(): ShopState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ShopState>;
        return {
          coins: typeof parsed.coins === 'number' ? parsed.coins : 500,
          ownedCharSkins: Array.isArray(parsed.ownedCharSkins)
            ? parsed.ownedCharSkins
            : ['default'],
          ownedWeaponSkins: Array.isArray(parsed.ownedWeaponSkins)
            ? parsed.ownedWeaponSkins
            : ['default'],
          equippedCharSkin: parsed.equippedCharSkin || 'default',
          equippedWeaponSkin: parsed.equippedWeaponSkin || 'default',
          upgrades: { ...defaultUpgrades(), ...(parsed.upgrades || {}) },
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      coins: 500,
      ownedCharSkins: ['default'],
      ownedWeaponSkins: ['default'],
      equippedCharSkin: 'default',
      equippedWeaponSkin: 'default',
      upgrades: defaultUpgrades(),
    };
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage errors
    }
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getState(): ShopState {
    return {
      ...this.state,
      upgrades: { ...this.state.upgrades },
    };
  }

  addCoins(amount: number) {
    if (amount <= 0) return;
    const bonusMult = 1 + this.getCombinedBonuses().coinMult;
    this.state.coins += Math.round(amount * bonusMult);
    this.save();
  }

  spendCoins(amount: number): boolean {
    if (amount <= 0 || this.state.coins < amount) return false;
    this.state.coins -= amount;
    this.save();
    return true;
  }

  getUpgradeCost(spec: ArmoryUpgradeSpec): number {
    const rank = this.state.upgrades[spec.id] ?? 0;
    return spec.basePrice + rank * spec.priceStep;
  }

  buyUpgrade(id: ArmoryUpgradeId): boolean {
    const spec = ARMORY_UPGRADES.find((u) => u.id === id);
    if (!spec) return false;
    const rank = this.state.upgrades[id] ?? 0;
    if (rank >= spec.maxRank) return false;
    const cost = this.getUpgradeCost(spec);
    if (this.state.coins < cost) return false;
    this.state.coins -= cost;
    this.state.upgrades[id] = rank + 1;
    this.save();
    return true;
  }

  selectCharSkin(id: string): boolean {
    const item = CHAR_SKINS.find((s) => s.id === id);
    if (!item) return false;
    if (this.state.ownedCharSkins.includes(id)) {
      this.state.equippedCharSkin = id;
      this.save();
      return true;
    }
    if (this.state.coins >= item.price) {
      this.state.coins -= item.price;
      this.state.ownedCharSkins.push(id);
      this.state.equippedCharSkin = id;
      this.save();
      return true;
    }
    return false;
  }

  selectWeaponSkin(id: string): boolean {
    const item = WEAPON_SKINS.find((s) => s.id === id);
    if (!item) return false;
    if (this.state.ownedWeaponSkins.includes(id)) {
      this.state.equippedWeaponSkin = id;
      this.save();
      return true;
    }
    if (this.state.coins >= item.price) {
      this.state.coins -= item.price;
      this.state.ownedWeaponSkins.push(id);
      this.state.equippedWeaponSkin = id;
      this.save();
      return true;
    }
    return false;
  }

  getActiveCharSkin(): SkinItem {
    return CHAR_SKINS.find((s) => s.id === this.state.equippedCharSkin) ?? CHAR_SKINS[0];
  }

  getActiveWeaponSkin(): SkinItem {
    return WEAPON_SKINS.find((s) => s.id === this.state.equippedWeaponSkin) ?? WEAPON_SKINS[0];
  }

  rollMysteryCrate(cost = 150): { ok: boolean; label: string; category: 'skin' | 'upgrade' | 'coins' | 'error' } {
    if (this.state.coins < cost) {
      return { ok: false, label: `Need ${cost} Coins`, category: 'error' };
    }
    this.state.coins -= cost;

    const lockedChar = CHAR_SKINS.filter((s) => !this.state.ownedCharSkins.includes(s.id));
    const lockedWeapon = WEAPON_SKINS.filter((s) => !this.state.ownedWeaponSkins.includes(s.id));
    const upgradable = ARMORY_UPGRADES.filter((u) => (this.state.upgrades[u.id] ?? 0) < u.maxRank);

    const roll = Math.random();
    if (roll < 0.42 && (lockedChar.length > 0 || lockedWeapon.length > 0)) {
      if (lockedChar.length > 0 && (lockedWeapon.length === 0 || Math.random() < 0.55)) {
        const pick = lockedChar[Math.floor(Math.random() * lockedChar.length)];
        this.state.ownedCharSkins.push(pick.id);
        this.state.equippedCharSkin = pick.id;
        this.save();
        return { ok: true, label: `Unlocked Character Skin: ${pick.name}`, category: 'skin' };
      }
      const pick = lockedWeapon[Math.floor(Math.random() * lockedWeapon.length)];
      this.state.ownedWeaponSkins.push(pick.id);
      this.state.equippedWeaponSkin = pick.id;
      this.save();
      return { ok: true, label: `Unlocked Weapon Finish: ${pick.name}`, category: 'skin' };
    }

    if (roll < 0.72 && upgradable.length > 0) {
      const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
      this.state.upgrades[pick.id] = (this.state.upgrades[pick.id] ?? 0) + 1;
      this.save();
      return {
        ok: true,
        label: `Upgraded ${pick.name} to Rank ${this.state.upgrades[pick.id]}`,
        category: 'upgrade',
      };
    }

    const jackpot = Math.random() < 0.25 ? 420 : 190 + Math.floor(Math.random() * 140);
    this.state.coins += jackpot;
    this.save();
    return { ok: true, label: `Coin Jackpot: +${jackpot} Coins`, category: 'coins' };
  }

  getCombinedBonuses(): CombinedShopBonuses {
    const c = this.getActiveCharSkin().statMod;
    const w = this.getActiveWeaponSkin().statMod;
    const u = this.state.upgrades;
    return {
      hpBonus: (c.hpBonus ?? 0) + (w.hpBonus ?? 0) + (u.vitality_core ?? 0) * 20,
      speedMult: (c.speedMult ?? 0) + (w.speedMult ?? 0) + (u.kinetic_boots ?? 0) * 0.05,
      damageMult: (c.damageMult ?? 0) + (w.damageMult ?? 0) + (u.hollow_rounds ?? 0) * 0.08,
      fireRateMult: (c.fireRateMult ?? 0) + (w.fireRateMult ?? 0) + (u.quick_mag ?? 0) * 0.09,
      reloadMult: (c.reloadMult ?? 0) + (w.reloadMult ?? 0) + (u.quick_mag ?? 0) * 0.14,
      armorBonus: (c.armorBonus ?? 0) + (w.armorBonus ?? 0),
      regenBonus: (c.regenBonus ?? 0) + (w.regenBonus ?? 0) + (u.vitality_core ?? 0) * 0.8,
      coinMult:
        (c.coinMult ?? 0) +
        (w.coinMult ?? 0) +
        (u.scavenger_magnet ?? 0) * 0.12 +
        (u.luck_module ?? 0) * 0.1,
      cooldownMult: (c.cooldownMult ?? 0) + (w.cooldownMult ?? 0) + (u.kinetic_boots ?? 0) * 0.06,
      bonusPierce: (c.bonusPierce ?? 0) + (w.bonusPierce ?? 0),
      critChance: (c.critChance ?? 0) + (w.critChance ?? 0) + (u.luck_module ?? 0) * 0.06,
      slowDuration: Math.max(c.slowDuration ?? 0, w.slowDuration ?? 0),
      magnetBonus: (u.scavenger_magnet ?? 0) * 35,
      extraAllies: u.pack_leader ?? 0,
      healOnKillBonus: (c.healOnKill ?? 0) + (w.healOnKill ?? 0) + (u.vampire_fangs ?? 0) * 3,
    };
  }
}

export const shopStore = new ShopStore();
