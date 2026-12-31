import type {
  AdsrEnvelope,
  AudioStatus,
  EffectSettings,
  GuitarSoundPreset,
  SynthNoteParams,
} from '../types';
import { GUITAR_TUNINGS, noteToFrequency } from '../utils/musicTheory';
import { GuitarSynth } from './synthesizers/GuitarSynth';

interface ActiveVoice {
  id: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  panner: StereoPannerNode;
  startedAt: number;
}

/**
 * Low-latency, click-free native Web Audio engine for real-time guitar playback.
 * Uses pre-warmed Karplus-Strong string buffers, per-voice smooth gain fading,
 * and a master DynamicsCompressor + Gain bus.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private guitarSynth = new GuitarSynth();
  private activeVoices = new Map<string, ActiveVoice>();
  private maxPolyphony = 20;

  private masterVolume = 0.95;
  private muted = false;
  private status: AudioStatus = {
    initialized: false,
    contextState: 'uninitialized',
    muted: false,
    activeVoices: 0,
    maxPolyphony: 20,
    latencyMs: 0,
    error: null,
  };
  private onStatusChange?: (status: AudioStatus) => void;
  private voiceCounter = 0;

  constructor(onStatusChange?: (status: AudioStatus) => void) {
    this.onStatusChange = onStatusChange;
  }

  public getStatus(): AudioStatus {
    return {
      ...this.status,
      activeVoices: this.activeVoices.size,
    };
  }

  private emitStatus(partial: Partial<AudioStatus>): void {
    this.status = {
      ...this.status,
      ...partial,
      activeVoices: this.activeVoices.size,
    };
    this.onStatusChange?.(this.getStatus());
  }

  public isAudioRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public async initialize(): Promise<boolean> {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error('Web Audio API is not supported in this browser.');
        }

        this.ctx = new AudioCtx({ latencyHint: 'interactive' });

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(3.5, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        const effectiveGain = this.muted ? 0 : this.masterVolume * 1.45;
        this.masterGain.gain.setValueAtTime(effectiveGain, this.ctx.currentTime);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.ctx.addEventListener('statechange', () => {
          const state = this.ctx?.state ?? 'closed';
          this.emitStatus({
            initialized: state === 'running',
            contextState: state as AudioStatus['contextState'],
          });
        });

        // Pre-warm standard guitar notes for zero-latency first strum
        const freqs = GUITAR_TUNINGS.standard.notes.map((n) =>
          noteToFrequency(n.note, n.octave),
        );
        this.guitarSynth.prewarm(this.ctx, freqs, 'acoustic');
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const running = this.ctx.state === 'running';
      const latencyMs =
        typeof this.ctx.baseLatency === 'number' ? Math.round(this.ctx.baseLatency * 1000) : 10;

      this.emitStatus({
        initialized: running,
        contextState: this.ctx.state as AudioStatus['contextState'],
        latencyMs,
        error: null,
      });

      return running;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize Web Audio engine.';
      this.emitStatus({ initialized: false, error: msg });
      return false;
    }
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.masterVolume * 1.45;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.masterVolume * 1.45;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
    this.emitStatus({ muted });
  }

  public updateEffects(_settings: EffectSettings): void {
    // Master dynamics & tone shaping are handled directly per-voice + compressor
  }

  public playStringNote(
    params: SynthNoteParams & { preset?: GuitarSoundPreset; envelope?: Partial<AdsrEnvelope> },
  ): boolean {
    if (!this.ctx || !this.compressor) return false;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;

    // Gentle per-voice stealing: fade out only the single oldest voice, never killing others
    if (this.activeVoices.size >= this.maxPolyphony) {
      let oldest: ActiveVoice | null = null;
      for (const v of this.activeVoices.values()) {
        if (!oldest || v.startedAt < oldest.startedAt) oldest = v;
      }
      if (oldest) {
        this.fadeOutVoice(oldest, now);
      }
    }

    const preset = params.preset ?? 'acoustic';
    const buffer = this.guitarSynth.getOrCreateBuffer(this.ctx, params.frequency, preset);

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    // Velocity-sensitive lowpass brightness (faster plucks sound brighter)
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const vel = Math.max(0.25, Math.min(1, params.velocity));
    const cutoff =
      preset === 'bass'
        ? 850 + vel * 1300
        : preset === 'jazz-hollow' || preset === 'classical'
          ? 1400 + vel * 2600
          : 2000 + vel * 5000;
    filter.frequency.setValueAtTime(cutoff, now);

    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, params.pan ?? 0)), now);

    const gain = this.ctx.createGain();
    const voiceGain = Math.max(0.3, Math.min(1.2, vel * (params.volume ?? 0.95)));
    gain.gain.setValueAtTime(voiceGain, now);

    source.connect(filter);
    filter.connect(panner);
    panner.connect(gain);
    gain.connect(this.compressor);

    this.voiceCounter += 1;
    const id = `v-${this.voiceCounter}`;
    const voice: ActiveVoice = { id, source, gain, filter, panner, startedAt: now };
    this.activeVoices.set(id, voice);

    source.onended = () => {
      this.activeVoices.delete(id);
      try {
        source.disconnect();
        filter.disconnect();
        panner.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      this.emitStatus({});
    };

    source.start(now);
    this.emitStatus({});
    return true;
  }

  private fadeOutVoice(voice: ActiveVoice, now: number): void {
    this.activeVoices.delete(voice.id);
    try {
      voice.gain.gain.setTargetAtTime(0, now, 0.015);
      voice.source.stop(now + 0.05);
    } catch {
      // Ignore already stopped
    }
  }

  public stopAllVoices(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const voice of this.activeVoices.values()) {
      this.fadeOutVoice(voice, now);
    }
    this.activeVoices.clear();
    this.emitStatus({});
  }

  public dispose(): void {
    this.stopAllVoices();
    this.guitarSynth.clearCache();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.emitStatus({ initialized: false, contextState: 'closed' });
  }
}
