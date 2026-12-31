import type {
  FingerName,
  Handedness,
  NormalizedLandmark,
  ProcessedHand,
  Vec3,
} from '../../types';

export function createNormalizedHand(options: {
  thumbExtended?: boolean;
  indexExtended?: boolean;
  middleExtended?: boolean;
  ringExtended?: boolean;
  pinkyExtended?: boolean;
  wristX?: number;
  wristY?: number;
  pinching?: boolean;
} = {}): NormalizedLandmark[] {
  const {
    thumbExtended = false,
    indexExtended = false,
    middleExtended = false,
    ringExtended = false,
    pinkyExtended = false,
    wristX = 0.5,
    wristY = 0.7,
    pinching = false,
  } = options;

  const lm: NormalizedLandmark[] = new Array(21);
  lm[0] = { x: wristX, y: wristY, z: 0 };

  lm[1] = { x: wristX - 0.04, y: wristY - 0.05, z: 0 };
  lm[2] = { x: wristX - 0.08, y: wristY - 0.1, z: 0 };
  lm[3] = { x: wristX - 0.11, y: wristY - 0.14, z: 0 };
  lm[4] = pinching
    ? { x: wristX - 0.055, y: wristY - 0.25, z: 0 }
    : thumbExtended
      ? { x: wristX - 0.16, y: wristY - 0.18, z: 0 }
      : { x: wristX - 0.05, y: wristY - 0.12, z: 0 };

  lm[5] = { x: wristX - 0.04, y: wristY - 0.16, z: 0 };
  lm[6] = { x: wristX - 0.045, y: wristY - 0.22, z: 0 };
  lm[7] = { x: wristX - 0.048, y: wristY - 0.26, z: 0 };
  lm[8] = pinching
    ? { x: wristX - 0.052, y: wristY - 0.252, z: 0 }
    : indexExtended
      ? { x: wristX - 0.05, y: wristY - 0.32, z: 0 }
      : { x: wristX - 0.04, y: wristY - 0.18, z: 0 };

  lm[9] = { x: wristX, y: wristY - 0.17, z: 0 };
  lm[10] = { x: wristX, y: wristY - 0.23, z: 0 };
  lm[11] = { x: wristX, y: wristY - 0.28, z: 0 };
  lm[12] = middleExtended
    ? { x: wristX, y: wristY - 0.34, z: 0 }
    : { x: wristX, y: wristY - 0.19, z: 0 };

  lm[13] = { x: wristX + 0.04, y: wristY - 0.16, z: 0 };
  lm[14] = { x: wristX + 0.042, y: wristY - 0.22, z: 0 };
  lm[15] = { x: wristX + 0.045, y: wristY - 0.26, z: 0 };
  lm[16] = ringExtended
    ? { x: wristX + 0.048, y: wristY - 0.32, z: 0 }
    : { x: wristX + 0.038, y: wristY - 0.18, z: 0 };

  lm[17] = { x: wristX + 0.07, y: wristY - 0.14, z: 0 };
  lm[18] = { x: wristX + 0.075, y: wristY - 0.19, z: 0 };
  lm[19] = { x: wristX + 0.078, y: wristY - 0.23, z: 0 };
  lm[20] = pinkyExtended
    ? { x: wristX + 0.08, y: wristY - 0.28, z: 0 }
    : { x: wristX + 0.065, y: wristY - 0.16, z: 0 };

  return lm;
}

export function createProcessedHandFixture(options: {
  handedness?: Handedness;
  indexTip?: Vec3;
  indexVelocity?: Vec3;
  thumbTip?: Vec3;
  palmCenter?: Vec3;
  palmWidth?: number;
  extendedFingers?: Partial<Record<FingerName, boolean>>;
  timestamp?: number;
} = {}): ProcessedHand {
  const handedness = options.handedness ?? 'Right';
  const indexTip = options.indexTip ?? { x: 0, y: 0, z: 0 };
  const indexVel = options.indexVelocity ?? { x: 0, y: 0, z: 0 };
  const thumbTip = options.thumbTip ?? { x: 0.2, y: 0.2, z: 0 };
  const palmCenter = options.palmCenter ?? { x: 0, y: -0.2, z: 0 };
  const palmWidth = options.palmWidth ?? 0.3;
  const ext = options.extendedFingers ?? { index: true };

  const zero = { x: 0, y: 0, z: 0 };
  const fingertips: Record<FingerName, Vec3> = {
    thumb: thumbTip,
    index: indexTip,
    middle: { x: indexTip.x + 0.06, y: indexTip.y, z: indexTip.z },
    ring: { x: indexTip.x + 0.12, y: indexTip.y, z: indexTip.z },
    pinky: { x: indexTip.x + 0.18, y: indexTip.y, z: indexTip.z },
  };
  const velocities: Record<FingerName, Vec3> = {
    thumb: zero,
    index: indexVel,
    middle: zero,
    ring: zero,
    pinky: zero,
  };

  return {
    id: `${handedness}-fixture`,
    handedness,
    score: 0.95,
    landmarks: createNormalizedHand({}),
    worldLandmarks: new Array(21).fill(palmCenter),
    fingertips,
    fingertipVelocities: velocities,
    palmCenter,
    wrist: { x: palmCenter.x, y: palmCenter.y - 0.15, z: palmCenter.z },
    palmWidth,
    orientation: { roll: 0, pitch: 0, yaw: 0 },
    fingerStates: {
      thumb: { extended: Boolean(ext.thumb), confidence: 0.9, tipWorld: thumbTip, tipVelocity: zero },
      index: { extended: Boolean(ext.index), confidence: 0.9, tipWorld: indexTip, tipVelocity: indexVel },
      middle: { extended: Boolean(ext.middle), confidence: 0.9, tipWorld: fingertips.middle, tipVelocity: zero },
      ring: { extended: Boolean(ext.ring), confidence: 0.9, tipWorld: fingertips.ring, tipVelocity: zero },
      pinky: { extended: Boolean(ext.pinky), confidence: 0.9, tipWorld: fingertips.pinky, tipVelocity: zero },
    },
    openness: 0.4,
    timestamp: options.timestamp ?? 1000,
  };
}
