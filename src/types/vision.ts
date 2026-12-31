export type Handedness = 'Left' | 'Right';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

export interface FingerState {
  extended: boolean;
  confidence: number;
  tipWorld: Vec3;
  tipVelocity: Vec3;
}

export type FingerStates = Record<FingerName, FingerState>;

export interface HandOrientation {
  roll: number;
  pitch: number;
  yaw: number;
}

export interface ProcessedHand {
  id: string;
  handedness: Handedness;
  score: number;
  landmarks: NormalizedLandmark[];
  worldLandmarks: Vec3[];
  fingertips: Record<FingerName, Vec3>;
  fingertipVelocities: Record<FingerName, Vec3>;
  palmCenter: Vec3;
  wrist: Vec3;
  palmWidth: number;
  orientation: HandOrientation;
  fingerStates: FingerStates;
  openness: number;
  timestamp: number;
}

export type PinchPhase = 'idle' | 'start' | 'hold' | 'release';

export interface PinchState {
  handedness: Handedness;
  phase: PinchPhase;
  isPinching: boolean;
  distance: number;
  normalizedDistance: number;
  strength: number;
  durationMs: number;
  position: Vec3;
  startPosition: Vec3 | null;
}

export type HandPose =
  | 'unknown'
  | 'open-palm'
  | 'closed-fist'
  | 'pointing'
  | 'pinch'
  | 'two-finger'
  | 'spread';

export interface PluckEvent {
  id: string;
  stringId: string;
  instrumentId: string;
  handedness: Handedness;
  finger: FingerName;
  displacement: number;
  velocity: number;
  intensity: number;
  contactPoint: Vec3;
  timestamp: number;
}

export type CameraStatus =
  | 'idle'
  | 'requesting-permission'
  | 'initializing'
  | 'ready'
  | 'stopped'
  | 'camera-error';

export interface CalibrationProfile {
  calibrated: boolean;
  boundsMin: Vec3;
  boundsMax: Vec3;
  center: Vec3;
  scale: number;
  sensitivityMultiplier: number;
  calibratedAt: number | null;
}

export interface GestureFrameSnapshot {
  hands: ProcessedHand[];
  pinches: Record<Handedness, PinchState>;
  poses: Record<Handedness, HandPose>;
  activeGestures: string[];
  timestamp: number;
}
