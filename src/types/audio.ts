import type { DrumPieceType, GuitarSoundPreset, OscillatorWaveform } from './instruments';

export interface EffectSettings {
  reverb: { enabled: boolean; wet: number; decay: number };
  delay: { enabled: boolean; wet: number; delayTime: number; feedback: number };
  chorus: { enabled: boolean; wet: number; frequency: number; depth: number };
  distortion: { enabled: boolean; enabledDrive: boolean; amount: number; wet: number };
  equalizer: { enabled: boolean; low: number; mid: number; high: number };
  compressor: { enabled: boolean; threshold: number; ratio: number };
}

export interface AdsrEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface AudioStatus {
  initialized: boolean;
  contextState: 'uninitialized' | 'suspended' | 'running' | 'closed';
  muted: boolean;
  activeVoices: number;
  maxPolyphony: number;
  latencyMs: number;
  error: string | null;
}

export interface SynthNoteParams {
  instrumentId: string;
  note: string;
  frequency: number;
  velocity: number;
  durationSec?: number;
  preset?: GuitarSoundPreset;
  waveform?: OscillatorWaveform;
  envelope?: AdsrEnvelope;
  pan?: number;
  volume?: number;
}

export interface DrumHitParams {
  instrumentId: string;
  piece: DrumPieceType;
  velocity: number;
  pitchOffset?: number;
  pan?: number;
  volume?: number;
}
