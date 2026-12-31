import type {
  CalibrationProfile,
  GestureFrameSnapshot,
  Handedness,
  HandPose,
  PinchState,
  ProcessedHand,
} from '../../types';
import type { RawTrackedHand } from '../tracking/HandTracker';
import { LandmarkProcessor } from '../tracking/LandmarkProcessor';
import { GestureStateMachine } from './GestureStateMachine';
import { PinchDetector } from './PinchDetector';

const IDLE_PINCH = (handedness: Handedness): PinchState => ({
  handedness,
  phase: 'idle',
  isPinching: false,
  distance: 1,
  normalizedDistance: 2,
  strength: 0,
  durationMs: 0,
  position: { x: 0, y: 0, z: 0 },
  startPosition: null,
});

export class GestureRecognizer {
  private processor = new LandmarkProcessor();
  private pinchDetector = new PinchDetector();
  private stateMachine = new GestureStateMachine();

  public setSmoothingAlpha(alpha: number): void {
    this.processor.setSmoothingAlpha(alpha);
  }

  public reset(): void {
    this.processor.reset();
    this.pinchDetector.reset();
    this.stateMachine.reset();
  }

  public processFrame(
    rawHands: RawTrackedHand[],
    timestamp: number,
    options: {
      mirrored?: boolean;
      viewportAspect?: number;
      videoAspect?: number;
      calibration?: CalibrationProfile;
    } = {},
  ): GestureFrameSnapshot {
    const hands = this.processor.processHands(rawHands, timestamp, options);

    const bySide: Record<Handedness, ProcessedHand | null> = {
      Left: hands.find((h) => h.handedness === 'Left') ?? null,
      Right: hands.find((h) => h.handedness === 'Right') ?? null,
    };

    const pinches: Record<Handedness, PinchState> = {
      Left: this.pinchDetector.evaluate(bySide.Left, 'Left', timestamp),
      Right: this.pinchDetector.evaluate(bySide.Right, 'Right', timestamp),
    };

    const poses: Record<Handedness, HandPose> = {
      Left: this.stateMachine.classify(bySide.Left, pinches.Left, 'Left', timestamp),
      Right: this.stateMachine.classify(bySide.Right, pinches.Right, 'Right', timestamp),
    };

    const activeGestures: string[] = [];
    (['Left', 'Right'] as const).forEach((side) => {
      if (bySide[side]) {
        if (pinches[side].isPinching) {
          activeGestures.push(`${side}:pinch`);
        } else if (poses[side] !== 'unknown') {
          activeGestures.push(`${side}:${poses[side]}`);
        }
      }
    });

    return {
      hands,
      pinches,
      poses,
      activeGestures,
      timestamp,
    };
  }
}

export { IDLE_PINCH };
