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
        this.tone(ctx, now, 'sawtooth', 260, 72, 0.13, 0.16);
        this.noiseBurst(ctx, now, 0.09, 1100, 0.12);
        return;

      case 'crowbar':
        this.noiseBurst(ctx, now, 0.07, 1700, 0.13);
        this.tone(ctx, now, 'triangle', 460, 145, 0.09, 0.14);
        this.tone(ctx, now + 0.02, 'sine', 920, 680, 0.07, 0.06);
        return;

      case 'spiked_bat':
        this.noiseBurst(ctx, now, 0.08, 950, 0.15);
        this.tone(ctx, now, 'triangle', 210, 58, 0.12, 0.18);
        return;

      case 'fire_axe':
        this.noiseBurst(ctx, now, 0.14, 720, 0.18);
        this.tone(ctx, now, 'sawtooth', 190, 48, 0.16, 0.19);
        return;

      case 'chainsaw':
        this.tone(ctx, now, 'sawtooth', 115, 165, 0.15, 0.15);
        this.tone(ctx, now + 0.03, 'square', 230, 180, 0.14, 0.09);
        this.noiseBurst(ctx, now, 0.15, 1800, 0.13);
        return;

      case 'stun_baton':
        this.tone(ctx, now, 'square', 820, 310, 0.1, 0.11);
        this.noiseBurst(ctx, now, 0.09, 3200, 0.14);
        this.tone(ctx, now + 0.04, 'sawtooth', 1240, 480, 0.07, 0.08);
        return;

      case 'scrap_revolver':
        this.noiseBurst(ctx, now, 0.09, 1100, 0.18);
        this.tone(ctx, now, 'triangle', 240, 62, 0.1, 0.2);
        return;

      case 'tactical_smg':
        this.noiseBurst(ctx, now, 0.055, 1950, 0.14);
        this.tone(ctx, now, 'square', 340, 95, 0.055, 0.1);
        return;

      case 'bio_scattergun':
      case 'riot_shotgun':
        this.noiseBurst(ctx, now, 0.16, 650, 0.24);
        this.tone(ctx, now, 'sawtooth', 155, 40, 0.17, 0.24);
        return;

      case 'acid_spitter':
        this.tone(ctx, now, 'square', 520, 185, 0.07, 0.09);
        this.noiseBurst(ctx, now, 0.06, 2200, 0.09);
        return;

      case 'pyro_thrower':
        this.noiseBurst(ctx, now, 0.13, 460, 0.18);
        this.tone(ctx, now, 'sawtooth', 140, 85, 0.11, 0.08);
        return;

      case 'laser_rifle':
        this.tone(ctx, now, 'sawtooth', 1350, 240, 0.13, 0.14);
        this.tone(ctx, now, 'sine', 880, 175, 0.11, 0.12);
        return;

      case 'spine_railgun':
        this.tone(ctx, now, 'sawtooth', 860, 85, 0.22, 0.2);
        this.noiseBurst(ctx, now, 0.15, 1550, 0.18);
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
    this.tone(ctx, now + 0.08, 'triangle', 460, 680, 0.06, 0.1);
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
    this.tone(ctx, now, 'sawtooth', 110, 440, 0.35, 0.18);
    this.tone(ctx, now + 0.08, 'triangle', 220, 660, 0.38, 0.14);
    this.noiseBurst(ctx, now + 0.05, 0.3, 900, 0.18);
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
