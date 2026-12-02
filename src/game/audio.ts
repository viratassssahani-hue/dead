import { WeaponId } from './types';

export type MusicTrack = 'none' | 'menu' | 'gameplay' | 'boss';

export type MultiplayerSfxId =
  | 'chup_mc'
  | 'thoda_lund'
  | 'gian_hain'
  | 'modi_ji'
  | 'lere_kill';

export interface MultiplayerSfxMeta {
  id: MultiplayerSfxId;
  label: string;
  shortTag: string;
  url: string;
  maxDurationSec?: number;
}

export const MULTIPLAYER_SOUNDBOARD_CLIPS: MultiplayerSfxMeta[] = [
  {
    id: 'chup_mc',
    label: 'Chup MC',
    shortTag: 'Chup MC',
    url: '/assets/aistudio/chup-mc-old-man_f8587e17.mp3',
  },
  {
    id: 'thoda_lund',
    label: 'Thoda L**d Hai Kya',
    shortTag: 'Thoda Hai Kya',
    url: '/assets/aistudio/tu-thoda-l-nd-hai-kya_UA8sxOz_7454fac7.mp3',
  },
  {
    id: 'gian_hain',
    label: 'Gian Hain Aap',
    shortTag: 'Gian Hain Aap',
    url: '/assets/aistudio/gian-hain-aap_1ed56620.mp3',
  },
  {
    id: 'modi_ji',
    label: 'Modi Ji BKL',
    shortTag: 'Modi Ji BKL',
    url: '/assets/aistudio/modi-ji-bkl_e672e58c.mp3',
  },
];

export const MULTIPLAYER_SFX_META: Record<MultiplayerSfxId, MultiplayerSfxMeta> = {
  chup_mc: MULTIPLAYER_SOUNDBOARD_CLIPS[0],
  thoda_lund: MULTIPLAYER_SOUNDBOARD_CLIPS[1],
  gian_hain: MULTIPLAYER_SOUNDBOARD_CLIPS[2],
  modi_ji: MULTIPLAYER_SOUNDBOARD_CLIPS[3],
  lere_kill: {
    id: 'lere_kill',
    label: 'Le Re L**d Ke',
    shortTag: 'Le Re L**d Ke',
    url: '/assets/aistudio/lere-lund-ke_2482a256.mp3',
    maxDurationSec: 1.5,
  },
};

const TRACK_URLS: Record<Exclude<MusicTrack, 'none'>, string> = {
  menu: '/assets/aistudio/menu_theme_a87c06c1.wav',
  gameplay: '/assets/aistudio/gameplay_loop_f92ab962.wav',
  boss: '/assets/aistudio/battle_boss_6f2a8da3.wav',
};

const MUSIC_VOL_KEY = 'dead_reign_music_vol_v1';
const DEFAULT_MUSIC_VOL = 0.13;

function loadSavedMusicVolume(): number {
  if (typeof window === 'undefined') return DEFAULT_MUSIC_VOL;
  try {
    const raw = window.localStorage.getItem(MUSIC_VOL_KEY);
    if (raw === null) return DEFAULT_MUSIC_VOL;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MUSIC_VOL;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMuted = false;
  private musicVolume = loadSavedMusicVolume();
  private musicDucked = false;
  private sfxDuckActive = false;
  private sfxStopTimer: ReturnType<typeof setTimeout> | null = null;
  private activeVoiceSfx: HTMLAudioElement | null = null;
  private voiceSfxCache = new Map<MultiplayerSfxId, HTMLAudioElement>();
  private currentTrack: MusicTrack = 'none';
  private pendingTrack: MusicTrack = 'none';
  private trackAudio = new Map<Exclude<MusicTrack, 'none'>, HTMLAudioElement>();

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

  private getOrCreateAudio(track: Exclude<MusicTrack, 'none'>): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    let el = this.trackAudio.get(track);
    if (!el) {
      el = new Audio(TRACK_URLS[track]);
      el.loop = true;
      el.preload = 'auto';
      this.trackAudio.set(track, el);
    }
    return el;
  }

  private syncMusicVolumes(): void {
    const duckFactor = this.sfxDuckActive ? 0.25 : this.musicDucked ? 0.35 : 1;
    const effectiveVol =
      this.muted || this.musicMuted ? 0 : this.musicVolume * duckFactor;
    for (const [key, el] of this.trackAudio.entries()) {
      el.volume = effectiveVol;
      el.muted = this.muted || this.musicMuted;
      if (key !== this.currentTrack && !el.paused) {
        el.pause();
      }
    }
  }

  public setMusicTrack(track: MusicTrack): void {
    if (this.currentTrack === track) {
      this.syncMusicVolumes();
      return;
    }
    this.currentTrack = track;
    this.pendingTrack = track;

    for (const [key, el] of this.trackAudio.entries()) {
      if (key !== track) {
        el.pause();
        try {
          el.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }

    if (track === 'none') return;
    const target = this.getOrCreateAudio(track);
    if (!target) return;
    this.syncMusicVolumes();
    if (!this.muted && !this.musicMuted) {
      target.play().catch(() => {
        this.pendingTrack = track;
      });
    }
  }

  public setMusicDucked(ducked: boolean): void {
    this.musicDucked = ducked;
    this.syncMusicVolumes();
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUSIC_VOL_KEY, String(this.musicVolume));
      } catch {
        // ignore storage errors
      }
    }
    this.syncMusicVolumes();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.syncMusicVolumes();
    if (!muted && !this.muted && this.currentTrack !== 'none') {
      const target = this.getOrCreateAudio(this.currentTrack);
      target?.play().catch(() => {});
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMusicVolumes();
    if (!muted && this.currentTrack !== 'none' && !this.musicMuted) {
      const target = this.getOrCreateAudio(this.currentTrack);
      target?.play().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.pendingTrack !== 'none' && !this.muted && !this.musicMuted) {
      const target = this.getOrCreateAudio(this.pendingTrack);
      if (target && target.paused) {
        this.syncMusicVolumes();
        target.play().catch(() => {});
      }
    }
  }

  public playMultiplayerSfx(id: MultiplayerSfxId): void {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const meta = MULTIPLAYER_SFX_META[id];
    if (!meta) return;

    if (this.sfxStopTimer) {
      clearTimeout(this.sfxStopTimer);
      this.sfxStopTimer = null;
    }
    if (this.activeVoiceSfx) {
      try {
        this.activeVoiceSfx.pause();
        this.activeVoiceSfx.currentTime = 0;
      } catch {
        // ignore
      }
    }

    let el = this.voiceSfxCache.get(id);
    if (!el) {
      el = new Audio(meta.url);
      el.preload = 'auto';
      this.voiceSfxCache.set(id, el);
    }

    const clearDuck = () => {
      if (this.activeVoiceSfx === el) {
        this.sfxDuckActive = false;
        this.syncMusicVolumes();
      }
    };

    try {
      el.currentTime = 0;
    } catch {
      // ignore
    }
    el.volume = 0.78;
    el.onended = clearDuck;
    el.onerror = clearDuck;

    this.activeVoiceSfx = el;
    this.sfxDuckActive = true;
    this.syncMusicVolumes();
    el.play().catch(() => {
      clearDuck();
    });

    if (meta.maxDurationSec && meta.maxDurationSec > 0) {
      this.sfxStopTimer = setTimeout(() => {
        if (this.activeVoiceSfx === el) {
          try {
            el.pause();
            el.currentTime = 0;
          } catch {
            // ignore
          }
          clearDuck();
        }
      }, meta.maxDurationSec * 1000);
    }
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
