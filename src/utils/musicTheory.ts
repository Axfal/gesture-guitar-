import type { VirtualString, Vec3 } from '../types';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export interface TuningPreset {
  id: string;
  label: string;
  notes: Array<{ note: string; octave: number }>;
}

export const GUITAR_TUNINGS: Record<string, TuningPreset> = {
  standard: {
    id: 'standard',
    label: 'Standard (E A D G B E)',
    notes: [
      { note: 'E', octave: 2 },
      { note: 'A', octave: 2 },
      { note: 'D', octave: 3 },
      { note: 'G', octave: 3 },
      { note: 'B', octave: 3 },
      { note: 'E', octave: 4 },
    ],
  },
  dropD: {
    id: 'dropD',
    label: 'Drop D (D A D G B E)',
    notes: [
      { note: 'D', octave: 2 },
      { note: 'A', octave: 2 },
      { note: 'D', octave: 3 },
      { note: 'G', octave: 3 },
      { note: 'B', octave: 3 },
      { note: 'E', octave: 4 },
    ],
  },
};

export const BASS_TUNINGS: Record<string, TuningPreset> = {
  standard4: {
    id: 'standard4',
    label: '4-String Bass (E A D G)',
    notes: [
      { note: 'E', octave: 1 },
      { note: 'A', octave: 1 },
      { note: 'D', octave: 2 },
      { note: 'G', octave: 2 },
    ],
  },
};

const STRING_COLORS = ['#0f172a', '#1e1b4b', '#3b0764', '#450a0a', '#064e3b', '#27272a'];

export function noteToFrequency(noteName: string, octave: number, cents = 0): number {
  const normalized = normalizeNoteName(noteName);
  const index = NOTE_NAMES.indexOf(normalized);
  if (index === -1) return 440;
  const midi = (octave + 1) * 12 + index;
  const semitoneShift = midi - 69 + cents / 100;
  return Number((440 * Math.pow(2, semitoneShift / 12)).toFixed(2));
}

export function noteStringToMidi(noteStr: string): number {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(noteStr.trim());
  if (!match) return 60;
  const normalized = normalizeNoteName(`${match[1].toUpperCase()}${match[2]}`);
  const index = NOTE_NAMES.indexOf(normalized);
  if (index === -1) return 60;
  return (parseInt(match[3], 10) + 1) * 12 + index;
}

export function midiToNoteString(midi: number): string {
  const clamped = Math.max(0, Math.min(127, Math.round(midi)));
  const octave = Math.floor(clamped / 12) - 1;
  return `${NOTE_NAMES[clamped % 12]}${octave}`;
}

export function frequencyToMidi(frequency: number): number {
  if (frequency <= 0) return 60;
  return Math.round(69 + 12 * Math.log2(frequency / 440));
}

export function shiftFrequency(baseFreq: number, semitones = 0, cents = 0): number {
  return baseFreq * Math.pow(2, (semitones + cents / 100) / 12);
}

function normalizeNoteName(raw: string): (typeof NOTE_NAMES)[number] {
  const flatMap: Record<string, (typeof NOTE_NAMES)[number]> = {
    DB: 'C#',
    EB: 'D#',
    GB: 'F#',
    AB: 'G#',
    BB: 'A#',
  };
  const upper = raw.toUpperCase();
  if (upper in flatMap) return flatMap[upper];
  if (NOTE_NAMES.includes(upper as (typeof NOTE_NAMES)[number])) {
    return upper as (typeof NOTE_NAMES)[number];
  }
  return 'C';
}

export function buildParallelStrings(options: {
  count: number;
  tuning: TuningPreset;
  spacing: number;
  soundPreset: VirtualString['soundPreset'];
  center: Vec3;
  length?: number;
  thicknessBase?: number;
}): VirtualString[] {
  const { count, tuning, spacing, soundPreset, center, length = 2.8, thicknessBase = 0.018 } = options;
  const halfLen = length / 2;
  const totalHeight = (count - 1) * spacing;
  const strings: VirtualString[] = [];

  for (let i = 0; i < count; i++) {
    const spec = tuning.notes[i % tuning.notes.length];
    const octave = spec.octave + Math.floor(i / tuning.notes.length);
    const y = center.y + totalHeight / 2 - i * spacing;
    const frequency = noteToFrequency(spec.note, octave);
    const gaugeFactor = 1 - (i / Math.max(1, count)) * 0.45;

    strings.push({
      id: `str-${i + 1}-${spec.note}${octave}`,
      label: `${spec.note}${octave}`,
      startAnchor: { x: center.x - halfLen, y, z: center.z },
      endAnchor: { x: center.x + halfLen, y, z: center.z },
      note: `${spec.note}${octave}`,
      frequency,
      octave,
      tuningCents: 0,
      volume: 0.85,
      soundPreset,
      pluckSensitivity: 0.75,
      thickness: Number((thicknessBase * gaugeFactor).toFixed(4)),
      color: STRING_COLORS[i % STRING_COLORS.length],
    });
  }
  return strings;
}
