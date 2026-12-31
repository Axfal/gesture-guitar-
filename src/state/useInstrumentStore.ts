import { create } from 'zustand';
import {
  createCustomVirtualString,
  createDefaultGuitarInstrument,
} from '../instruments/strings/StringInstrument';
import type {
  GuitarSoundPreset,
  StringInstrumentConfig,
  Vec3,
  VirtualString,
} from '../types';
import { GUITAR_TUNINGS } from '../utils/musicTheory';

export interface StringDraftAnchor {
  start: Vec3;
  current: Vec3;
}

const STRING_COLORS = [
  '#0f172a',
  '#1e1b4b',
  '#3b0764',
  '#450a0a',
  '#064e3b',
  '#27272a',
];

interface InstrumentStoreState {
  guitar: StringInstrumentConfig;
  stringDraft: StringDraftAnchor | null;

  setStringDraft: (draft: StringDraftAnchor | null) => void;
  addFingerString: (startAnchor: Vec3, endAnchor: Vec3) => VirtualString;
  undoLastString: () => void;
  clearStrings: () => void;
  setSoundPreset: (preset: GuitarSoundPreset) => void;
}

const baseGuitar = createDefaultGuitarInstrument('inst-guitar-1');

export const useInstrumentStore = create<InstrumentStoreState>((set, get) => ({
  guitar: {
    ...baseGuitar,
    strings: [],
  },
  stringDraft: null,

  setStringDraft: (stringDraft) => set({ stringDraft }),

  addFingerString: (startAnchor, endAnchor) => {
    const current = get().guitar;
    const index = current.strings.length;
    const tuningNotes = GUITAR_TUNINGS.standard.notes;
    const spec = tuningNotes[index % tuningNotes.length];
    const octaveShift = Math.floor(index / tuningNotes.length);

    const created = createCustomVirtualString({
      startAnchor,
      endAnchor,
      note: spec.note,
      octave: spec.octave + octaveShift,
      soundPreset: current.soundPreset,
      color: STRING_COLORS[index % STRING_COLORS.length],
    });

    set({
      guitar: {
        ...current,
        strings: [...current.strings, created],
      },
    });
    return created;
  },

  undoLastString: () =>
    set((state) => ({
      guitar: {
        ...state.guitar,
        strings: state.guitar.strings.slice(0, -1),
      },
    })),

  clearStrings: () =>
    set((state) => ({
      guitar: {
        ...state.guitar,
        strings: [],
      },
    })),

  setSoundPreset: (soundPreset) =>
    set((state) => ({
      guitar: {
        ...state.guitar,
        soundPreset,
        strings: state.guitar.strings.map((s) => ({ ...s, soundPreset })),
      },
    })),
}));
