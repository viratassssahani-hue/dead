export interface SkinItem {
  id: string;
  name: string;
  price: number;
  color: string;
  glow: string;
  aura?: string;
}

export const CHAR_SKINS: SkinItem[] = [
  { id: 'default', name: 'Classic Survivor', price: 0, color: '#10b981', glow: '#34d399', aura: 'ring' },
  { id: 'cyber_ninja', name: 'Cyber Ninja', price: 150, color: '#0ea5e9', glow: '#38bdf8', aura: 'electric' },
  { id: 'cyber', name: 'Neon Cyborg', price: 180, color: '#06b6d4', glow: '#22d3ee', aura: 'electric' },
  { id: 'hazmat_suit', name: 'Hazmat Bio-Unit', price: 220, color: '#eab308', glow: '#fef08a', aura: 'bubbles' },
  { id: 'frost_wraith', name: 'Frost Wraith', price: 260, color: '#38bdf8', glow: '#e0f2fe', aura: 'frost' },
  { id: 'toxic_mutant', name: 'Plague Stalker', price: 300, color: '#22c55e', glow: '#86efac', aura: 'bubbles' },
  { id: 'reaper', name: 'Blood Reaper', price: 340, color: '#ef4444', glow: '#f87171', aura: 'orbit' },
  { id: 'crimson_knight', name: 'Crimson Knight', price: 390, color: '#b91c1c', glow: '#fca5a5', aura: 'flame' },
  { id: 'phantom', name: 'Shadow Wraith', price: 450, color: '#a855f7', glow: '#d8b4fe', aura: 'void' },
  { id: 'void_phantom', name: 'Void Sovereign', price: 520, color: '#6d28d9', glow: '#c084fc', aura: 'void' },
  { id: 'inferno_demon', name: 'Inferno Apex', price: 580, color: '#ea580c', glow: '#fdba74', aura: 'flame' },
  { id: 'gold', name: 'Gold Titan', price: 700, color: '#f59e0b', glow: '#fde047', aura: 'sparkle' },
  { id: 'apex_prism', name: 'Prismatic Overlord', price: 900, color: '#ec4899', glow: '#f9a8d4', aura: 'rainbow' },
];

export const WEAPON_SKINS: SkinItem[] = [
  { id: 'default', name: 'Standard Issue', price: 0, color: '#cbd5e1', glow: '#94a3b8', aura: 'ring' },
  { id: 'plasma', name: 'Plasma Blue', price: 120, color: '#38bdf8', glow: '#7dd3fc', aura: 'electric' },
  { id: 'plasma_edge', name: 'Plasma Edge', price: 160, color: '#06b6d4', glow: '#67e8f9', aura: 'electric' },
  { id: 'arctic_pulse', name: 'Arctic Cryo', price: 210, color: '#7dd3fc', glow: '#e0f2fe', aura: 'frost' },
  { id: 'toxic', name: 'Toxic Acid', price: 250, color: '#4ade80', glow: '#86efac', aura: 'bubbles' },
  { id: 'toxic_fang', name: 'Bio-Venom Fang', price: 290, color: '#16a34a', glow: '#bbf7d0', aura: 'bubbles' },
  { id: 'crimson', name: 'Crimson Fury', price: 400, color: '#fb7185', glow: '#fda4af', aura: 'flame' },
  { id: 'inferno_core', name: 'Inferno Core', price: 440, color: '#ea580c', glow: '#fdba74', aura: 'flame' },
  { id: 'royal_gold', name: 'Royal Gold', price: 550, color: '#ca8a04', glow: '#fde047', aura: 'sparkle' },
  { id: 'solar', name: 'Solar Sovereign', price: 620, color: '#facc15', glow: '#fef08a', aura: 'sparkle' },
  { id: 'obsidian_neon', name: 'Void Obsidian', price: 750, color: '#9333ea', glow: '#e879f9', aura: 'void' },
];

export interface ShopState {
  coins: number;
  ownedCharSkins: string[];
  ownedWeaponSkins: string[];
  equippedCharSkin: string;
  equippedWeaponSkin: string;
}

const KEY = 'dead_reign_shop_v1';

class ShopStore {
  private state: ShopState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = this.load();
  }

  private load(): ShopState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      coins: 100,
      ownedCharSkins: ['default'],
      ownedWeaponSkins: ['default'],
      equippedCharSkin: 'default',
      equippedWeaponSkin: 'default',
    };
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {}
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getState(): ShopState {
    return { ...this.state };
  }

  addCoins(amount: number) {
    if (amount <= 0) return;
    this.state.coins += Math.round(amount);
    this.save();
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
}

export const shopStore = new ShopStore();
