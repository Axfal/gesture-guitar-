import type { CalibrationProfile, UserPreferences } from '../types';
import { DEFAULT_CALIBRATION } from '../vision/calibration/HandCalibration';

const PREFS_KEY = 'airstrings_preferences_v1';
const CALIBRATION_KEY = 'airstrings_calibration_v1';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  mirrorCamera: true,
  showHandSkeleton: true,
  visualMode: 'camera-overlay',
  selectedCameraId: '',
  cameraResolution: '480p',
  trackingConfidence: 0.55,
  smoothingAlpha: 0.55,
  masterVolume: 0.9,
  bpm: 110,
  metronomeEnabled: false,
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFERENCES };
    return { ...DEFAULT_USER_PREFERENCES, ...(JSON.parse(raw) as Partial<UserPreferences>) };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function loadCalibration(): CalibrationProfile {
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw) as Partial<CalibrationProfile>;
    if (typeof parsed.scale !== 'number' || !parsed.center) {
      return { ...DEFAULT_CALIBRATION };
    }
    return { ...DEFAULT_CALIBRATION, ...parsed };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibration(profile: CalibrationProfile): void {
  try {
    localStorage.setItem(CALIBRATION_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}
