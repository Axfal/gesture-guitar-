import type { Handedness, PinchState, ProcessedHand, Vec3 } from '../../types';
import { clamp, distanceVec3, lerpVec3 } from '../../utils/math3d';

export interface PinchDetectorConfig {
  enterRatio: number;
  exitRatio: number;
}

interface InternalPinchTrack {
  isPinching: boolean;
  startTime: number;
  startPosition: Vec3 | null;
}

export class PinchDetector {
  private config: PinchDetectorConfig;
  private tracks: Record<Handedness, InternalPinchTrack> = {
    Left: { isPinching: false, startTime: 0, startPosition: null },
    Right: { isPinching: false, startTime: 0, startPosition: null },
  };

  constructor(config: Partial<PinchDetectorConfig> = {}) {
    this.config = {
      enterRatio: config.enterRatio ?? 0.42,
      exitRatio: config.exitRatio ?? 0.58,
    };
  }

  public reset(handedness?: Handedness): void {
    if (handedness) {
      this.tracks[handedness] = { isPinching: false, startTime: 0, startPosition: null };
    } else {
      this.reset('Left');
      this.reset('Right');
    }
  }

  public evaluate(hand: ProcessedHand | null, handedness: Handedness, timestamp: number): PinchState {
    const track = this.tracks[handedness];

    if (!hand) {
      const wasPinching = track.isPinching;
      const startPos = track.startPosition;
      const durationMs = wasPinching ? Math.max(0, timestamp - track.startTime) : 0;
      this.reset(handedness);
      return {
        handedness,
        phase: wasPinching ? 'release' : 'idle',
        isPinching: false,
        distance: 1,
        normalizedDistance: 2,
        strength: 0,
        durationMs,
        position: startPos ?? { x: 0, y: 0, z: 0 },
        startPosition: startPos,
      };
    }

    const thumbTip = hand.fingertips.thumb;
    const indexTip = hand.fingertips.index;
    const distance = distanceVec3(thumbTip, indexTip);
    const normalizedDistance = distance / Math.max(0.05, hand.palmWidth);
    const midpoint = lerpVec3(thumbTip, indexTip, 0.5);

    const strength = clamp(
      1 - (normalizedDistance - this.config.enterRatio * 0.5) / (this.config.exitRatio * 1.4),
      0,
      1,
    );

    if (!track.isPinching) {
      if (normalizedDistance <= this.config.enterRatio) {
        track.isPinching = true;
        track.startTime = timestamp;
        track.startPosition = midpoint;
        return {
          handedness,
          phase: 'start',
          isPinching: true,
          distance,
          normalizedDistance,
          strength,
          durationMs: 0,
          position: midpoint,
          startPosition: midpoint,
        };
      }

      return {
        handedness,
        phase: 'idle',
        isPinching: false,
        distance,
        normalizedDistance,
        strength,
        durationMs: 0,
        position: midpoint,
        startPosition: null,
      };
    }

    const durationMs = Math.max(0, timestamp - track.startTime);

    if (normalizedDistance >= this.config.exitRatio) {
      const startPosition = track.startPosition;
      this.reset(handedness);
      return {
        handedness,
        phase: 'release',
        isPinching: false,
        distance,
        normalizedDistance,
        strength,
        durationMs,
        position: midpoint,
        startPosition,
      };
    }

    return {
      handedness,
      phase: 'hold',
      isPinching: true,
      distance,
      normalizedDistance,
      strength,
      durationMs,
      position: midpoint,
      startPosition: track.startPosition,
    };
  }
}
