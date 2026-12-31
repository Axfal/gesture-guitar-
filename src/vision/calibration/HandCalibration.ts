import type { CalibrationProfile } from '../../types';

export const DEFAULT_CALIBRATION: CalibrationProfile = {
  calibrated: false,
  boundsMin: { x: -1.5, y: -1.0, z: -0.6 },
  boundsMax: { x: 1.5, y: 1.0, z: 0.6 },
  center: { x: 0, y: 0, z: 0 },
  scale: 1,
  sensitivityMultiplier: 1,
  calibratedAt: null,
};
