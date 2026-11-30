let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playNoise(ctx: AudioContext, duration: number, freq: number, gainVal: number, filterType: BiquadFilterType = 'bandpass') {
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainVal, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

function playTone(ctx: AudioContext, startFreq: number, endFreq: number, duration: number, type: OscillatorType, gainVal: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + duration);

  gain.gain.setValueAtTime(gainVal, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playGunSfx(weaponId: string): void {
  const ctx = getCtx();
  if (!ctx) return;

  try {
    switch (weaponId) {
      case 'tactical_smg':
        playNoise(ctx, 0.06, 1800, 0.22, 'highpass');
        playTone(ctx, 320, 90, 0.06, 'square', 0.14);
        break;
      case 'riot_shotgun':
      case 'bio_scattergun':
        playNoise(ctx, 0.18, 650, 0.38, 'lowpass');
        playTone(ctx, 160, 40, 0.16, 'sawtooth', 0.26);
        break;
      case 'laser_rifle':
        playTone(ctx, 1400, 260, 0.14, 'sawtooth', 0.18);
        playTone(ctx, 900, 180, 0.12, 'sine', 0.15);
        break;
      case 'spine_railgun':
        playNoise(ctx, 0.22, 1200, 0.3, 'bandpass');
        playTone(ctx, 980, 55, 0.24, 'sawtooth', 0.25);
        break;
      case 'pyro_thrower':
        playNoise(ctx, 0.12, 420, 0.24, 'lowpass');
        break;
      case 'scrap_revolver':
        playNoise(ctx, 0.11, 1100, 0.3, 'bandpass');
        playTone(ctx, 260, 65, 0.11, 'triangle', 0.24);
        break;
      case 'acid_spitter':
        playTone(ctx, 520, 190, 0.09, 'sine', 0.16);
        playNoise(ctx, 0.07, 2200, 0.12, 'highpass');
        break;
      default:
        playNoise(ctx, 0.08, 1200, 0.15, 'bandpass');
        break;
    }
  } catch {}
}
