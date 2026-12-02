export const BOSS_CHARGE_MAX = 100;
export const BOSS_DURATION_SEC = 60;
export const BOSS_SPECIAL1_MAX = 3.5;
export const BOSS_SPECIAL2_MAX = 6.0;
export const BOSS_SPECIAL3_MAX = 8.0;

type Listener = () => void;

class BossTransformManager {
  killsCharge = 0;
  activeTimer = 0;
  activeFaction: 'zombie' | 'human' | null = null;
  specialCooldown = 0;
  special2Cooldown = 0;
  special3Cooldown = 0;
  shieldTimer = 0;
  rageTimer = 0;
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
    this.special2Cooldown = 0;
    this.special3Cooldown = 0;
    this.shieldTimer = faction === 'human' ? 5 : 0;
    this.rageTimer = faction === 'zombie' ? 5 : 0;
    this.emit();
    return true;
  }

  reset(): void {
    this.killsCharge = 0;
    this.activeTimer = 0;
    this.activeFaction = null;
    this.specialCooldown = 0;
    this.special2Cooldown = 0;
    this.special3Cooldown = 0;
    this.shieldTimer = 0;
    this.rageTimer = 0;
    this.emit();
  }

  triggerSpecial1(): void {
    this.specialCooldown = BOSS_SPECIAL1_MAX;
    this.emit();
  }

  triggerSpecial2(): void {
    this.special2Cooldown = BOSS_SPECIAL2_MAX;
    this.emit();
  }

  triggerSpecial3(): void {
    this.special3Cooldown = BOSS_SPECIAL3_MAX;
    this.emit();
  }

  tick(dt: number): void {
    let changed = false;
    const prevS1 = Math.ceil(this.specialCooldown * 4);
    const prevS2 = Math.ceil(this.special2Cooldown * 4);
    const prevS3 = Math.ceil(this.special3Cooldown * 4);

    if (this.specialCooldown > 0) {
      this.specialCooldown = Math.max(0, this.specialCooldown - dt);
      if (Math.ceil(this.specialCooldown * 4) !== prevS1) changed = true;
    }
    if (this.special2Cooldown > 0) {
      this.special2Cooldown = Math.max(0, this.special2Cooldown - dt);
      if (Math.ceil(this.special2Cooldown * 4) !== prevS2) changed = true;
    }
    if (this.special3Cooldown > 0) {
      this.special3Cooldown = Math.max(0, this.special3Cooldown - dt);
      if (Math.ceil(this.special3Cooldown * 4) !== prevS3) changed = true;
    }
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    }
    if (this.rageTimer > 0) {
      this.rageTimer = Math.max(0, this.rageTimer - dt);
    }
    if (this.activeTimer > 0) {
      const prevSec = Math.ceil(this.activeTimer);
      this.activeTimer = Math.max(0, this.activeTimer - dt);
      if (this.activeTimer <= 0) {
        this.activeFaction = null;
        this.specialCooldown = 0;
        this.special2Cooldown = 0;
        this.special3Cooldown = 0;
        this.shieldTimer = 0;
        this.rageTimer = 0;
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
      specialCooldown: this.specialCooldown,
      specialMax: BOSS_SPECIAL1_MAX,
      special2Cooldown: this.special2Cooldown,
      special2Max: BOSS_SPECIAL2_MAX,
      special3Cooldown: this.special3Cooldown,
      special3Max: BOSS_SPECIAL3_MAX,
      shieldTimer: this.shieldTimer,
      rageTimer: this.rageTimer,
    };
  }
}

export const bossTransform = new BossTransformManager();

/**
 * Draws 10 distinct visual skins on AI zombies so hordes look rich and varied:
 * 0: Medic (white coat + red cross)
 * 1: Riot Police (helmet + tactical shield)
 * 2: Construction/Hazmat (yellow hard hat + vest)
 * 3: Electric Shock (cyan arcs)
 * 4: Toxic Acid (glowing bio-ooze)
 * 5: Hooded Stalker (dark hood + red eyes)
 * 6: Firefighter (crimson helmet + reflective stripes)
 * 7: Lab Specimen (purple bio-veins + collar)
 * 8: Cryo Infected (icy shoulders + frost crystals)
 * 9: Armored Juggernaut (steel shoulder plates + visor)
 */
export function drawZombieVariantSkin(
  ctx: CanvasRenderingContext2D,
  variantSeed: number,
  radius: number
): void {
  const variant = Math.abs(Math.floor(variantSeed)) % 10;
  const t = performance.now() * 0.008;
  ctx.save();

  switch (variant) {
    case 0: // Medic Zombie
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-radius * 0.54, -radius * 0.85, radius * 1.08, radius * 1.7, 7);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-5, -1.8, 10, 3.6);
      ctx.fillRect(-1.8, -5, 3.6, 10);
      break;

    case 1: // Riot Police Zombie
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-radius * 0.56, -radius * 0.86, radius * 1.1, radius * 1.72, 7);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(radius * 0.45, -radius * 0.78, 6, radius * 1.56);
      ctx.strokeRect(radius * 0.45, -radius * 0.78, 6, radius * 1.56);
      break;

    case 2: // Construction / Hazmat Zombie
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(2, 0, radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-radius * 0.48, -radius * 0.65, 5, radius * 1.3);
      break;

    case 3: // Electric Zombie
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = t * 1.5 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.65, Math.sin(a) * radius * 0.65);
        ctx.lineTo(Math.cos(a + 0.3) * (radius + 6), Math.sin(a + 0.3) * (radius + 6));
        ctx.stroke();
      }
      break;

    case 4: // Toxic Ooze Zombie
      ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
      ctx.beginPath();
      ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(-5, -radius * 0.45, 3, 0, Math.PI * 2);
      ctx.arc(-5, radius * 0.45, 3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 5: // Hooded Stalker Zombie
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.arc(-1, 0, radius * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;

    case 6: // Firefighter Zombie
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.roundRect(-radius * 0.55, -radius * 0.85, radius * 1.05, radius * 1.7, 7);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-radius * 0.42, -radius * 0.78, 4, radius * 1.56);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(1, 0, radius * 0.64, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 7: // Lab Specimen Zombie
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(-6, -6, 3.2, 0, Math.PI * 2);
      ctx.arc(-6, 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 8: // Cryo Infected
      ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-2, side * radius * 0.7);
        ctx.lineTo(-10, side * (radius + 6));
        ctx.lineTo(5, side * radius * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;

    case 9: // Armored Juggernaut
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(-6, side * radius * 0.68 - 4, 13, 8, 3);
        ctx.fill();
        ctx.stroke();
      }
      break;
  }

  ctx.restore();
}

/**
 * Draws distinct tactical gear & silhouettes on human enemies and allies.
 */
export function drawHumanVariantGear(
  ctx: CanvasRenderingContext2D,
  kind: string,
  radius: number
): void {
  ctx.save();
  if (kind === 'sniper' || kind === 'marksman' || kind === 'laser_rifle') {
    // Ghillie hood + dual optic lens
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(-2, 0, radius * 0.72, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(radius * 0.35, -3, 5, 2.5);
    ctx.fillRect(radius * 0.35, 1, 5, 2.5);
  } else if (kind === 'shotgunner' || kind === 'breacher' || kind === 'riot_shotgun') {
    // Heavy padded shoulder pauldrons
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(-5, side * radius * 0.72 - 4, 12, 8, 3);
      ctx.fill();
      ctx.stroke();
    }
  } else if (kind === 'pyro' || kind === 'pyro_thrower') {
    // Dual pressurized fuel canisters + yellow hazard band
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-radius - 5, -9, 7, 7);
    ctx.strokeRect(-radius - 5, -9, 7, 7);
    ctx.fillRect(-radius - 5, 2, 7, 7);
    ctx.strokeRect(-radius - 5, 2, 7, 7);
  } else if (kind === 'grenadier') {
    // Ammo bandolier & olive tactical beret
    ctx.fillStyle = '#fde047';
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(-2, i * 6 - 1.5, 4, 3);
    }
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-2, -3, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'riot_shield') {
    // Heavy steel + glowing cyan front riot shield + visor bar
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(radius * 0.65, -radius * 1.05, 8, radius * 2.1, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(radius * 0.72, -6, 3, 12);
  } else if (kind === 'medic') {
    // White trauma pack on back with bright crimson medical cross
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-radius - 5, -9, 9, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-radius - 2.5, -5, 4, 10);
    ctx.fillRect(-radius - 5, -2, 9, 4);
  } else if (kind === 'jetpack') {
    // Twin rear thruster pods with pulsing exhaust flames
    const jetFlicker = 5 + Math.sin(performance.now() * 0.04) * 3;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-radius - 6, -10, 8, 7);
    ctx.strokeRect(-radius - 6, -10, 8, 7);
    ctx.fillRect(-radius - 6, 3, 8, 7);
    ctx.strokeRect(-radius - 6, 3, 8, 7);
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-radius - 6, -9);
    ctx.lineTo(-radius - 7 - jetFlicker, -6.5);
    ctx.lineTo(-radius - 6, -4);
    ctx.moveTo(-radius - 6, 4);
    ctx.lineTo(-radius - 7 - jetFlicker, 6.5);
    ctx.lineTo(-radius - 6, 9);
    ctx.fill();
  } else if (kind === 'rocket_trooper') {
    // Olive demolition vest + shoulder-mounted RPG launcher tube
    ctx.fillStyle = '#3f6212';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-radius * 0.4, radius * 0.55, 28, 8);
    ctx.strokeRect(-radius * 0.4, radius * 0.55, 28, 8);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(22, radius * 0.52);
    ctx.lineTo(31, radius * 0.55 + 4);
    ctx.lineTo(22, radius * 0.55 + 10);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'exterminator') {
    // Heavy crimson exo-frame + twin shoulder vents
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.fillRect(-radius - 6, -15, 10, 30);
    ctx.strokeRect(-radius - 6, -15, 10, 30);
  } else {
    // Scout / Trooper tactical radio antenna & shoulder strap
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-radius * 0.65, -radius * 0.7, 4, 5);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.55, -radius * 0.7);
    ctx.lineTo(-radius * 0.85, -radius * 1.05);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws custom visual model accessories on the local player for Shop Skins!
 */
export function drawPlayerSkinModelAccents(
  ctx: CanvasRenderingContext2D,
  skinId: string,
  radius: number,
  isZombie: boolean
): void {
  if (skinId === 'default') return;
  const t = performance.now() * 0.008;
  ctx.save();

  switch (skinId) {
    case 'cyber_ninja':
    case 'cyber':
    case 'neon_samurai':
      // Flowing neon headband tails + cyber visor stripe
      ctx.strokeStyle = skinId === 'neon_samurai' ? '#60a5fa' : '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.45, -4);
      ctx.quadraticCurveTo(-radius * 1.1, -9 + Math.sin(t) * 4, -radius * 1.55, -5 + Math.cos(t) * 5);
      ctx.moveTo(-radius * 0.45, 4);
      ctx.quadraticCurveTo(-radius * 1.05, 8 - Math.sin(t) * 4, -radius * 1.45, 6 - Math.cos(t) * 5);
      ctx.stroke();
      break;

    case 'hazmat_suit':
    case 'toxic_mutant':
    case 'doom_trooper':
      // Bio-tank on back + glowing green tubes
      ctx.fillStyle = skinId === 'hazmat_suit' ? '#ca8a04' : '#15803d';
      ctx.strokeStyle = skinId === 'hazmat_suit' ? '#fef08a' : skinId === 'doom_trooper' ? '#bef264' : '#86efac';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-radius - 4, -8, 8, 16, 3);
      ctx.fill();
      ctx.stroke();
      break;

    case 'frost_wraith':
      // Crystalline ice spikes on shoulders
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, side * radius * 0.75);
        ctx.lineTo(-10, side * (radius + 9));
        ctx.lineTo(7, side * radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;

    case 'crimson_knight':
    case 'reaper':
    case 'eclipse_king':
      // Armored pauldrons & horned crest
      ctx.fillStyle = skinId === 'eclipse_king' ? '#9f1239' : '#7f1d1d';
      ctx.strokeStyle = skinId === 'eclipse_king' ? '#fda4af' : '#f87171';
      ctx.lineWidth = 1.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(-2, side * radius * 0.84, 9, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;

    case 'inferno_demon':
      // Curved flame horns
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(3, side * radius * 0.42);
        ctx.quadraticCurveTo(10, side * (radius + 4), -4, side * (radius + 9));
        ctx.lineTo(0, side * radius * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;

    case 'phantom':
    case 'void_phantom':
      // Shadow cloak wisps
      ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.beginPath();
      ctx.moveTo(-2, -radius * 0.8);
      ctx.lineTo(-radius * 1.55, -radius * 0.55 + Math.sin(t) * 4);
      ctx.lineTo(-radius * 1.35, 0);
      ctx.lineTo(-radius * 1.55, radius * 0.55 - Math.sin(t) * 4);
      ctx.lineTo(-2, radius * 0.8);
      ctx.closePath();
      ctx.fill();
      break;

    case 'gold':
    case 'apex_prism':
      // Golden / Prismatic crown spikes & royal trim
      ctx.fillStyle = skinId === 'gold' ? '#fde047' : `hsl(${(t * 45) % 360}, 95%, 65%)`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(2, i * 6 - 2.5);
        ctx.lineTo(-8, i * 8);
        ctx.lineTo(2, i * 6 + 2.5);
        ctx.closePath();
        ctx.fill();
      }
      if (isZombie) {
        ctx.stroke();
      }
      break;
  }

  ctx.restore();
}
