import type { Vec3 } from './vision';

export type InstrumentCategory = 'guitar' | 'bass' | 'drums' | 'piano' | 'synth';

export type GuitarSoundPreset =
  | 'acoustic'
  | 'classical'
  | 'electric'
  | 'electric-rock'
  | 'jazz-hollow'
  | 'twelve-string'
  | 'bass'
  | 'synth-strings';

export type DrumPieceType =
  | 'kick'
  | 'snare'
  | 'closed-hihat'
  | 'open-hihat'
  | 'high-tom'
  | 'low-tom'
  | 'crash'
  | 'ride';

export type OscillatorWaveform = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface VirtualString {
  id: string;
  label: string;
  startAnchor: Vec3;
  endAnchor: Vec3;
  note: string;
  frequency: number;
  octave: number;
  tuningCents: number;
  volume: number;
  soundPreset: GuitarSoundPreset;
  pluckSensitivity: number;
  thickness: number;
  color: string;
}

export interface StringInstrumentConfig {
  id: string;
  name: string;
  category: 'guitar' | 'bass';
  soundPreset: GuitarSoundPreset;
  tuningPreset: string;
  stringSpacing: number;
  volume: number;
  pluckSensitivity: number;
  pitchShiftSemitones: number;
  position: Vec3;
  strings: VirtualString[];
}

export interface DrumPad {
  id: string;
  piece: DrumPieceType;
  label: string;
  position: Vec3;
  radius: number;
  volume: number;
  sensitivity: number;
  pitchOffset: number;
  color: string;
}

export interface DrumKitConfig {
  id: string;
  name: string;
  category: 'drums';
  kitPreset: 'studio-acoustic' | 'electronic-808' | 'arena-rock';
  volume: number;
  strikeSensitivity: number;
  position: Vec3;
  pads: DrumPad[];
}

export interface PianoKey {
  id: string;
  note: string;
  frequency: number;
  isSharp: boolean;
  position: Vec3;
  width: number;
  depth: number;
}

export interface KeyboardInstrumentConfig {
  id: string;
  name: string;
  category: 'piano';
  startOctave: number;
  octaveCount: number;
  volume: number;
  touchSensitivity: number;
  sustain: number;
  position: Vec3;
  keys: PianoKey[];
}

export interface SynthPadConfig {
  id: string;
  name: string;
  category: 'synth';
  waveform: OscillatorWaveform;
  baseFrequency: number;
  scale: string;
  filterCutoff: number;
  filterResonance: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  lfoRate: number;
  lfoDepth: number;
  volume: number;
  position: Vec3;
}

export type AnyInstrumentConfig =
  | StringInstrumentConfig
  | DrumKitConfig
  | KeyboardInstrumentConfig
  | SynthPadConfig;

export interface InstrumentRuntimeTrigger {
  instrumentId: string;
  targetId: string;
  note?: string;
  frequency?: number;
  drumPiece?: DrumPieceType;
  velocity: number;
  timestamp: number;
}
