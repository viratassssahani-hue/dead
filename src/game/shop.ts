export interface SkinItem {
  id: string;
  name: string;
  price: number;
  color: string;
  glow: string;
  aura?: string;
}

export const CHAR_SKINS: SkinItem[] = [
  { id: 'cyber_ninja', name: 'Cyber Ninja', price: 180, color: '#0ea5e9', glow: '#38bdf8' },
  { id: 'hazmat_suit', name: 'Hazmat Suit', price: 240, color: '#eab308', glow: '#fef08a' },
  { id: 'crimson_knight', name: 'Crimson Knight', price: 380, color: '#b91c1c', glow: '#f87171' },
  { id: 'void_phantom', name: 'Void Phantom', price: 520, color: '#6d28d9', glow: '#c084fc' },
  { id: 'default', name: 'Classic', price: 0, color: '#10b981', glow: '#34d399' },
  { id: 'cyber', name: 'Cyber Neon', price: 150, color: '#06b6d4', glow: '#22d3ee' },
  { id: 'reaper', name: 'Blood Reaper', price: 300, color: '#ef4444', glow: '#f87171' },
  { id: 'phantom', name: 'Void Phantom', price: 450, color: '#a855f7', glow: '#c084fc' },
  { id: 'gold', name: 'Gold Titan', price: 700, color: '#f59e0b', glow: '#fde047' },
];

export const WEAPON_SKINS: SkinItem[] = [
  { id: 'plasma_edge', name: 'Plasma Edge', price: 160, color: '#06b6d4', glow: '#67e8f9' },
  { id: 'toxic_fang', name: 'Toxic Fang', price: 260, color: '#16a34a', glow: '#86efac' },
  { id: 'inferno_core', name: 'Inferno Core', price: 420, color: '#ea580c', glow: '#fdba74' },
  { id: 'royal_gold', name: 'Royal Gold', price: 550, color: '#ca8a04', glow: '#fde047' },
  { id: 'default', name: 'Standard', price: 0, color: '#cbd5e1', glow: '#94a3b8' },
  { id: 'plasma', name: 'Plasma Blue', price: 120, color: '#38bdf8', glow: '#7dd3fc' },
  { id: 'toxic', name: 'Toxic Acid', price: 250, color: '#4ade80', glow: '#86efac' },
  { id: 'crimson', name: 'Crimson Fury', price: 400, color: '#fb7185', glow: '#fda4af' },
  { id: 'solar', name: 'Solar Gold', price: 600, color: '#facc15', glow: '#fef08a' },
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
