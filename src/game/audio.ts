import { WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playWeapon(weaponId: WeaponId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (weaponId) {
      case 'bone_cleaver':
        this.tone(ctx, now, 'sawtooth', 290, 68, 0.14, 0.17);
        this.noiseBurst(ctx, now, 0.09, 1300, 0.13);
        return;

      case 'chainsaw':
        this.tone(ctx, now, 'sawtooth', 115, 175, 0.16, 0.16);
        this.tone(ctx, now + 0.03, 'square', 235, 190, 0.15, 0.1);
        this.noiseBurst(ctx, now, 0.16, 1950, 0.14);
        return;

      case 'stun_baton':
        this.tone(ctx, now, 'square', 840, 310, 0.11, 0.12);
        this.noiseBurst(ctx, now, 0.1, 3400, 0.15);
        this.tone(ctx, now + 0.04, 'sawtooth', 1280, 500, 0.08, 0.09);
        return;

      case 'rocket_launcher':
        this.tone(ctx, now, 'sawtooth', 180, 52, 0.3, 0.23);
        this.noiseBurst(ctx, now, 0.26, 950, 0.24);
        this.tone(ctx, now + 0.05, 'triangle', 420, 140, 0.22, 0.12);
        return;

      case 'minigun':
        this.noiseBurst(ctx, now, 0.042, 2400, 0.12);
        this.tone(ctx, now, 'sawtooth', 260, 88, 0.04, 0.11);
        return;

      case 'plasma_cannon':
        this.tone(ctx, now, 'sine', 960, 190, 0.19, 0.18);
        this.tone(ctx, now + 0.02, 'sawtooth', 520, 120, 0.18, 0.14);
        this.noiseBurst(ctx, now, 0.09, 2600, 0.1);
        return;

      case 'scrap_revolver':
        this.noiseBurst(ctx, now, 0.1, 1250, 0.19);
        this.tone(ctx, now, 'triangle', 260, 58, 0.11, 0.22);
        this.tone(ctx, now + 0.015, 'sine', 640, 180, 0.05, 0.08);
        return;

      case 'tactical_smg':
        this.noiseBurst(ctx, now, 0.055, 2100, 0.14);
        this.tone(ctx, now, 'square', 360, 95, 0.055, 0.11);
        return;

      case 'bio_scattergun':
      case 'riot_shotgun':
        this.noiseBurst(ctx, now, 0.18, 680, 0.25);
        this.tone(ctx, now, 'sawtooth', 165, 38, 0.18, 0.24);
        this.tone(ctx, now + 0.09, 'triangle', 320, 220, 0.05, 0.08);
        return;

      case 'acid_spitter':
        this.tone(ctx, now, 'square', 540, 180, 0.08, 0.1);
        this.noiseBurst(ctx, now, 0.07, 2300, 0.1);
        return;

      case 'pyro_thrower':
        this.noiseBurst(ctx, now, 0.14, 480, 0.19);
        this.tone(ctx, now, 'sawtooth', 145, 82, 0.12, 0.09);
        return;

      case 'laser_rifle':
        this.tone(ctx, now, 'sawtooth', 1420, 230, 0.14, 0.15);
        this.tone(ctx, now, 'sine', 920, 175, 0.12, 0.13);
        return;

      case 'spine_railgun':
        this.tone(ctx, now, 'sawtooth', 920, 75, 0.24, 0.21);
        this.noiseBurst(ctx, now, 0.16, 1650, 0.19);
        this.tone(ctx, now + 0.02, 'sine', 1600, 320, 0.14, 0.1);
        return;
    }
  }

  public playWeaponSwitch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'triangle', 420, 620, 0.045, 0.1);
    this.tone(ctx, now + 0.035, 'sine', 740, 920, 0.04, 0.08);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'square', 280, 190, 0.05, 0.08);
    this.tone(ctx, now + 0.09, 'triangle', 460, 720, 0.06, 0.11);
    this.tone(ctx, now + 0.17, 'sine', 820, 980, 0.04, 0.08);
  }

  public playMeleeImpact(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, heavy ? 0.09 : 0.05, heavy ? 780 : 1200, heavy ? 0.15 : 0.1);
    this.tone(ctx, now, 'triangle', heavy ? 135 : 190, 48, heavy ? 0.1 : 0.06, heavy ? 0.17 : 0.11);
  }

  public playBossTransform(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sawtooth', 95, 480, 0.42, 0.2);
    this.tone(ctx, now + 0.08, 'triangle', 190, 680, 0.44, 0.15);
    this.noiseBurst(ctx, now + 0.05, 0.34, 980, 0.2);
  }

  public playBossArrival(isZombieBoss: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isZombieBoss) {
      // Deep mutated ground eruption + apex roar
      this.tone(ctx, now, 'sawtooth', 160, 42, 0.65, 0.22);
      this.tone(ctx, now + 0.15, 'sawtooth', 92, 185, 0.45, 0.18);
      this.tone(ctx, now + 0.45, 'sawtooth', 240, 65, 0.5, 0.2);
      this.noiseBurst(ctx, now + 0.1, 0.55, 620, 0.22);
    } else {
      // Orbital tactical siren + drop pod slam
      this.tone(ctx, now, 'square', 640, 420, 0.22, 0.14);
      this.tone(ctx, now + 0.24, 'square', 680, 440, 0.22, 0.14);
      this.tone(ctx, now + 0.48, 'sawtooth', 220, 38, 0.5, 0.24);
      this.noiseBurst(ctx, now + 0.48, 0.38, 820, 0.24);
    }
  }

  public playBossSpecial(
    kind: 'slam' | 'nova' | 'missile' | 'shield' | 'laser' | 'roar' | 'heal' | 'orbital'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (kind) {
      case 'slam':
        this.tone(ctx, now, 'sawtooth', 140, 34, 0.38, 0.24);
        this.noiseBurst(ctx, now, 0.28, 480, 0.24);
        return;
      case 'nova':
        this.tone(ctx, now, 'square', 480, 140, 0.28, 0.14);
        this.tone(ctx, now + 0.06, 'sine', 720, 260, 0.28, 0.12);
        this.noiseBurst(ctx, now, 0.22, 1800, 0.16);
        return;
      case 'missile':
        for (let i = 0; i < 3; i++) {
          this.noiseBurst(ctx, now + i * 0.06, 0.12, 1500, 0.15);
          this.tone(ctx, now + i * 0.06, 'sawtooth', 320 + i * 60, 110, 0.14, 0.13);
        }
        return;
      case 'shield':
        this.tone(ctx, now, 'sine', 440, 880, 0.22, 0.15);
        this.tone(ctx, now + 0.06, 'triangle', 660, 1320, 0.24, 0.12);
        return;
      case 'laser':
        this.tone(ctx, now, 'sawtooth', 1650, 290, 0.24, 0.17);
        this.tone(ctx, now + 0.04, 'sine', 1100, 210, 0.22, 0.13);
        return;
      case 'roar':
        this.tone(ctx, now, 'sawtooth', 130, 58, 0.42, 0.2);
        this.tone(ctx, now + 0.06, 'triangle', 260, 95, 0.36, 0.14);
        return;
      case 'heal':
        this.tone(ctx, now, 'sine', 520, 780, 0.16, 0.12);
        this.tone(ctx, now + 0.08, 'triangle', 680, 980, 0.18, 0.1);
        return;
      case 'orbital':
        this.tone(ctx, now, 'sawtooth', 880, 120, 0.34, 0.2);
        this.noiseBurst(ctx, now + 0.06, 0.3, 620, 0.22);
        return;
    }
  }

  public playZombieTurn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sawtooth', 145, 220, 0.14, 0.09);
    this.tone(ctx, now + 0.08, 'sine', 420, 680, 0.12, 0.08);
  }

  public playComboMilestone(combo: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = Math.min(880, 440 + combo * 16);
    this.tone(ctx, now, 'triangle', base, base * 1.25, 0.1, 0.11);
    this.tone(ctx, now + 0.07, 'sine', base * 1.25, base * 1.5, 0.14, 0.12);
  }

  public playShieldBlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sine', 960, 1480, 0.07, 0.1);
    this.noiseBurst(ctx, now, 0.04, 3400, 0.07);
  }

  public playUiSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sine', 540, 760, 0.045, 0.08);
  }

  public playEnemyShot(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, heavy ? 0.11 : 0.05, heavy ? 700 : 1400, heavy ? 0.09 : 0.05);
  }

  public playHit(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'triangle', heavy ? 130 : 210, 50, heavy ? 0.11 : 0.06, heavy ? 0.16 : 0.09);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sawtooth', 165, 65, 0.16, 0.18);
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sine', 160, 420, 0.12, 0.13);
    this.noiseBurst(ctx, now, 0.1, 1200, 0.09);
  }

  public playExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, now, 0.28, 380, 0.22);
    this.tone(ctx, now, 'sawtooth', 95, 28, 0.3, 0.22);
  }

  public playPickup(kind: 'dna' | 'medkit' | 'crate'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'dna') {
      this.tone(ctx, now, 'sine', 520, 760, 0.07, 0.07);
    } else if (kind === 'medkit') {
      this.tone(ctx, now, 'triangle', 420, 640, 0.12, 0.11);
    } else {
      this.tone(ctx, now, 'triangle', 330, 660, 0.15, 0.13);
      this.tone(ctx, now + 0.08, 'triangle', 495, 880, 0.16, 0.12);
    }
  }

  public playLevelUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [330, 415, 495, 660];
    notes.forEach((freq, i) => {
      this.tone(ctx, now + i * 0.06, 'triangle', freq, freq * 1.04, 0.16, 0.12);
    });
  }

  public playMutationUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sine', 392, 587, 0.14, 0.14);
    this.tone(ctx, now + 0.08, 'triangle', 587, 784, 0.2, 0.13);
  }

  public playWaveStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sawtooth', 140, 180, 0.22, 0.09);
    this.tone(ctx, now + 0.14, 'sawtooth', 180, 220, 0.25, 0.1);
  }

  public playKillcam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, now, 'sine', 150, 42, 0.55, 0.24);
    this.tone(ctx, now + 0.04, 'triangle', 520, 260, 0.38, 0.12);
    this.noiseBurst(ctx, now, 0.24, 520, 0.18);
  }

  private tone(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    cutoffHz: number,
    volume: number
  ): void {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration + 0.01);
  }
}

export const soundEngine = new SoundEngine();
