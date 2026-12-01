export const BOSS_CHARGE_MAX = 200;
export const BOSS_DURATION_SEC = 60;

type Listener = () => void;

class BossTransformManager {
  killsCharge = 0;
  activeTimer = 0;
  activeFaction: 'zombie' | 'human' | null = null;
  specialCooldown = 0;
  shieldTimer = 0;
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  addKills(delta: number): void {
    if (delta <= 0 || this.activeTimer > 0) return;
    this.killsCharge = Math.min(BOSS_CHARGE_MAX, this.killsCharge + delta);
    this.emit();
  }

  isReady(): boolean {
    return this.activeTimer <= 0 && this.killsCharge >= BOSS_CHARGE_MAX;
  }

  isActive(faction?: 'zombie' | 'human'): boolean {
    if (this.activeTimer <= 0) return false;
    return faction ? this.activeFaction === faction : true;
  }

  activate(faction: 'zombie' | 'human'): boolean {
    if (!this.isReady()) return false;
    this.killsCharge = 0;
    this.activeTimer = BOSS_DURATION_SEC;
    this.activeFaction = faction;
    this.specialCooldown = 0;
    this.shieldTimer = faction === 'human' ? 5 : 0;
    this.emit();
    return true;
  }

  tick(dt: number): void {
    let changed = false;
    if (this.specialCooldown > 0) {
      this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    }
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    }
    if (this.activeTimer > 0) {
      const prevSec = Math.ceil(this.activeTimer);
      this.activeTimer = Math.max(0, this.activeTimer - dt);
      if (this.activeTimer <= 0) {
        this.activeFaction = null;
        changed = true;
      } else if (Math.ceil(this.activeTimer) !== prevSec) {
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  getSnapshot() {
    return {
      killsCharge: this.killsCharge,
      maxCharge: BOSS_CHARGE_MAX,
      activeTimer: Math.ceil(this.activeTimer),
      activeFaction: this.activeFaction,
      ready: this.isReady(),
    };
  }
}

export const bossTransform = new BossTransformManager();

/**
 * Draws 6 distinct visual skins on AI zombies so they don't all look the same:
 * 0: Medic (white coat + red cross)
 * 1: Riot Police (helmet + tactical shield)
 * 2: Construction/Hazmat (yellow hard hat + vest)
 * 3: Electric Shock (cyan arcs)
 * 4: Toxic Acid (glowing bio-ooze)
 * 5: Hooded Stalker (dark hood + red eyes)
 */
export function drawZombieVariantSkin(
  ctx: CanvasRenderingContext2D,
  variantSeed: number,
  radius: number
): void {
  const variant = Math.abs(Math.floor(variantSeed)) % 6;
  ctx.save();

  switch (variant) {
    case 0: // Medic Zombie
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-5, -1.8, 10, 3.6);
      ctx.fillRect(-1.8, -5, 3.6, 10);
      break;

    case 1: // Riot Police Zombie
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(radius * 0.45, -radius * 0.75, 6, radius * 1.5);
      ctx.strokeRect(radius * 0.45, -radius * 0.75, 6, radius * 1.5);
      break;

    case 2: // Construction / Hazmat Zombie
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-radius * 0.5, -radius * 0.5, 4, radius);
      break;

    case 3: // Electric Zombie
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      const t = performance.now() * 0.012;
      for (let i = 0; i < 3; i++) {
        const a = t + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7);
        ctx.lineTo(Math.cos(a + 0.3) * (radius + 6), Math.sin(a + 0.3) * (radius + 6));
        ctx.stroke();
      }
      break;

    case 4: // Toxic Ooze Zombie
      ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(radius * 0.4, -3, 2.5, 0, Math.PI * 2);
      ctx.arc(radius * 0.4, 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 5: // Hooded Stalker Zombie
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.arc(-2, 0, radius * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(radius * 0.35, -3.5, 2.2, 0, Math.PI * 2);
      ctx.arc(radius * 0.35, 3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}
