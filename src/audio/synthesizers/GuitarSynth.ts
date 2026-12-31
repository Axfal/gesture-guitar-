import type { GuitarSoundPreset } from '../../types';

export interface GuitarPresetMeta {
  id: GuitarSoundPreset;
  label: string;
  subtitle: string;
  dotColor: string;
}

export const GUITAR_PRESETS: GuitarPresetMeta[] = [
  { id: 'acoustic', label: 'Acoustic Steel', subtitle: 'Warm dreadnought resonance', dotColor: '#d97706' },
  { id: 'classical', label: 'Classical Nylon', subtitle: 'Mellow concert nylon', dotColor: '#059669' },
  { id: 'electric', label: 'Electric Clean', subtitle: 'Glassy single-coil chime', dotColor: '#0284c7' },
  { id: 'electric-rock', label: 'Electric Overdrive', subtitle: 'Warm crunch humbucker', dotColor: '#dc2626' },
  { id: 'jazz-hollow', label: 'Jazz Hollowbody', subtitle: 'Smooth round archtop', dotColor: '#7c3aed' },
  { id: 'twelve-string', label: '12-String Chorus', subtitle: 'Lush octave shimmer', dotColor: '#0d9488' },
  { id: 'bass', label: 'Electric Bass', subtitle: 'Deep punchy low-end', dotColor: '#1e293b' },
  { id: 'synth-strings', label: 'Ambient Strings', subtitle: 'Atmospheric sustain', dotColor: '#6366f1' },
];

/**
 * Generates and caches realistic stereo guitar AudioBuffers using fractional-delay
 * Karplus-Strong waveguide synthesis, pick-position comb filtering, body resonance,
 * and subtle natural room reflections.
 */
export class GuitarSynth {
  private cache = new Map<string, AudioBuffer>();

  public prewarm(ctx: AudioContext, frequencies: number[], preset: GuitarSoundPreset): void {
    for (const freq of frequencies) {
      this.getOrCreateBuffer(ctx, freq, preset);
    }
  }

  public getOrCreateBuffer(
    ctx: AudioContext,
    frequency: number,
    preset: GuitarSoundPreset,
  ): AudioBuffer {
    const roundedFreq = Math.round(frequency * 10) / 10;
    const key = `${preset}:${roundedFreq}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const buffer = this.synthesizeRealisticGuitar(ctx, roundedFreq, preset);
    this.cache.set(key, buffer);
    return buffer;
  }

  public clearCache(): void {
    this.cache.clear();
  }

  private synthesizeRealisticGuitar(
    ctx: AudioContext,
    frequency: number,
    preset: GuitarSoundPreset,
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const durationSec = preset === 'synth-strings' ? 3.0 : preset === 'bass' ? 2.5 : 2.8;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const safeFreq = Math.max(40, Math.min(2000, frequency));

    const left = this.renderSingleString(sampleRate, totalSamples, safeFreq, preset);

    // 12-string blends a subtle octave-up sympathetic course
    if (preset === 'twelve-string') {
      const octave = this.renderSingleString(sampleRate, totalSamples, safeFreq * 2.003, 'electric');
      for (let i = 0; i < totalSamples; i++) {
        left[i] = left[i] * 0.72 + octave[i] * 0.42;
      }
    }

    // Create natural stereo room width via gentle 11ms/17ms early reflections
    const right = new Float32Array(totalSamples);
    const reflDelayA = Math.floor(sampleRate * 0.011);
    const reflDelayB = Math.floor(sampleRate * 0.017);

    for (let i = 0; i < totalSamples; i++) {
      const dry = left[i];
      const rA = i >= reflDelayA ? left[i - reflDelayA] * 0.14 : 0;
      const rB = i >= reflDelayB ? left[i - reflDelayB] * 0.1 : 0;
      left[i] = dry + rB * 0.5;
      right[i] = dry * 0.94 + rA;
    }

    // Normalize stereo peak to 0.92
    let peak = 0;
    for (let i = 0; i < totalSamples; i++) {
      const absL = Math.abs(left[i]);
      const absR = Math.abs(right[i]);
      if (absL > peak) peak = absL;
      if (absR > peak) peak = absR;
    }
    if (peak > 0.001) {
      const scale = 0.92 / peak;
      for (let i = 0; i < totalSamples; i++) {
        left[i] *= scale;
        right[i] *= scale;
      }
    }

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    return buffer;
  }

  private renderSingleString(
    sampleRate: number,
    totalSamples: number,
    frequency: number,
    preset: GuitarSoundPreset,
  ): Float32Array {
    // Fractional delay keeps upper frets/notes strictly in tune
    const exactPeriod = sampleRate / frequency;
    const period = Math.max(4, Math.floor(exactPeriod));
    const frac = exactPeriod - period;

    const rawNoise = new Float32Array(period);
    for (let i = 0; i < period; i++) {
      const phase = i / period;
      const white = Math.random() * 2 - 1;
      if (preset === 'classical' || preset === 'jazz-hollow') {
        rawNoise[i] = white * 0.42 + Math.sin(phase * Math.PI * 2) * 0.58;
      } else if (preset === 'bass') {
        rawNoise[i] = white * 0.28 + Math.sin(phase * Math.PI * 2) * 0.72;
      } else if (preset === 'synth-strings') {
        rawNoise[i] = Math.sin(phase * Math.PI * 2) * 0.7 + Math.sin(phase * Math.PI * 4) * 0.3;
      } else {
        rawNoise[i] = white * 0.72 + Math.sin(phase * Math.PI * 2) * 0.28;
      }
    }

    // Pick-position comb filter (simulates plucking ~18% from bridge)
    const ring = new Float32Array(period);
    const pickDelay = Math.max(1, Math.floor(period * 0.18));
    for (let i = 0; i < period; i++) {
      const delayed = rawNoise[(i - pickDelay + period) % period];
      ring[i] = rawNoise[i] - delayed * 0.45;
    }

    const damping =
      preset === 'electric-rock'
        ? 0.9972
        : preset === 'synth-strings'
          ? 0.9975
          : preset === 'electric' || preset === 'twelve-string'
            ? 0.9964
            : preset === 'jazz-hollow'
              ? 0.995
              : preset === 'classical'
                ? 0.9946
                : 0.9958;

    const blend =
      preset === 'jazz-hollow'
        ? 0.34
        : preset === 'classical' || preset === 'bass'
          ? 0.4
          : preset === 'electric' || preset === 'twelve-string'
            ? 0.56
            : 0.5;

    const out = new Float32Array(totalSamples);
    let idx = 0;
    let prev = 0;
    let bodyLp = 0;
    const attackSamples =
      preset === 'synth-strings'
        ? Math.floor(sampleRate * 0.045)
        : Math.floor(sampleRate * 0.004);
    const releaseStart = Math.floor(totalSamples * 0.8);

    for (let i = 0; i < totalSamples; i++) {
      const nextIdx = (idx + 1) % period;
      const cur = ring[idx] * (1 - frac * 0.5) + ring[nextIdx] * (frac * 0.5);
      const filtered = (cur * blend + prev * (1 - blend)) * damping;
      ring[idx] = filtered;
      prev = cur;
      idx = nextIdx;

      let sample = cur;

      // Wooden body warmth for acoustic/classical/jazz
      if (preset === 'acoustic' || preset === 'classical' || preset === 'jazz-hollow') {
        bodyLp = bodyLp * 0.92 + sample * 0.08;
        sample = sample * 0.82 + bodyLp * 0.52;
      } else if (preset === 'electric-rock') {
        sample = Math.tanh(sample * 2.6) * 0.72;
      } else if (preset === 'electric') {
        sample = Math.tanh(sample * 1.25) * 0.88;
      }

      if (i < attackSamples) {
        sample *= i / attackSamples;
      } else if (i > releaseStart) {
        sample *= 1 - (i - releaseStart) / (totalSamples - releaseStart);
      }

      out[i] = sample;
    }

    return out;
  }
}
