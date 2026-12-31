import { create } from 'zustand';
import type {
  CalibrationProfile,
  CameraStatus,
  InteractionMode,
  UserPreferences,
} from '../types';
import {
  loadCalibration,
  loadPreferences,
  saveCalibration,
  savePreferences,
} from '../persistence/preferencesStorage';

interface AppState {
  interactionMode: Extract<InteractionMode, 'CREATE' | 'PLAY'>;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  preferences: UserPreferences;
  calibration: CalibrationProfile;
  activeHandsCount: number;
  lastTriggerSummary: string;

  setInteractionMode: (mode: Extract<InteractionMode, 'CREATE' | 'PLAY'>) => void;
  setCameraStatus: (status: CameraStatus, error?: string | null) => void;
  updatePreferences: (partial: Partial<UserPreferences>) => void;
  setActiveHandsCount: (count: number) => void;
  setLastTriggerSummary: (summary: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  interactionMode: 'CREATE',
  cameraStatus: 'idle',
  cameraError: null,
  preferences: {
    ...loadPreferences(),
    visualMode: 'camera-overlay',
  },
  calibration: loadCalibration(),
  activeHandsCount: 0,
  lastTriggerSummary: 'Pinch thumb & index, drag across air, and release to create a string',

  setInteractionMode: (interactionMode) => set({ interactionMode }),
  setCameraStatus: (cameraStatus, error = null) => set({ cameraStatus, cameraError: error }),
  updatePreferences: (partial) =>
    set((state) => {
      const next = { ...state.preferences, ...partial };
      savePreferences(next);
      return { preferences: next };
    }),
  setActiveHandsCount: (activeHandsCount) => set({ activeHandsCount }),
  setLastTriggerSummary: (lastTriggerSummary) => set({ lastTriggerSummary }),
}));

export { saveCalibration };
