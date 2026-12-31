import { create } from 'zustand';
import type { AudioStatus, EffectSettings } from '../types';

export const DEFAULT_EFFECT_SETTINGS: EffectSettings = {
  reverb: { enabled: true, wet: 0.15, decay: 1.6 },
  delay: { enabled: false, wet: 0.2, delayTime: 0.25, feedback: 0.3 },
  chorus: { enabled: false, wet: 0.2, frequency: 1.8, depth: 0.5 },
  distortion: { enabled: false, enabledDrive: false, amount: 0.25, wet: 0.3 },
  equalizer: { enabled: true, low: 2, mid: 2, high: 3 },
  compressor: { enabled: true, threshold: -10, ratio: 2.5 },
};

interface AudioStoreState {
  status: AudioStatus;
  effects: EffectSettings;
  setStatus: (status: AudioStatus) => void;
  updateEffects: (updater: (prev: EffectSettings) => EffectSettings) => void;
  resetEffects: () => void;
}

export const useAudioStore = create<AudioStoreState>((set) => ({
  status: {
    initialized: false,
    contextState: 'uninitialized',
    muted: false,
    activeVoices: 0,
    maxPolyphony: 20,
    latencyMs: 0,
    error: null,
  },
  effects: DEFAULT_EFFECT_SETTINGS,
  setStatus: (status) => set({ status }),
  updateEffects: (updater) => set((state) => ({ effects: updater(state.effects) })),
  resetEffects: () => set({ effects: DEFAULT_EFFECT_SETTINGS }),
}));
