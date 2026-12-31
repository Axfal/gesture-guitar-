import type { Handedness, HandPose, PinchState, ProcessedHand } from '../../types';

export interface PoseStabilityConfig {
  stabilityMs: number;
}

interface PoseTrack {
  stablePose: HandPose;
  candidatePose: HandPose;
  candidateSince: number;
}

export class GestureStateMachine {
  private stabilityMs: number;
  private tracks: Record<Handedness, PoseTrack> = {
    Left: { stablePose: 'unknown', candidatePose: 'unknown', candidateSince: 0 },
    Right: { stablePose: 'unknown', candidatePose: 'unknown', candidateSince: 0 },
  };

  constructor(config: Partial<PoseStabilityConfig> = {}) {
    this.stabilityMs = config.stabilityMs ?? 90;
  }

  public reset(handedness?: Handedness): void {
    if (handedness) {
      this.tracks[handedness] = {
        stablePose: 'unknown',
        candidatePose: 'unknown',
        candidateSince: 0,
      };
    } else {
      this.reset('Left');
      this.reset('Right');
    }
  }

  public classify(
    hand: ProcessedHand | null,
    pinch: PinchState,
    handedness: Handedness,
    timestamp: number,
  ): HandPose {
    if (!hand) {
      this.reset(handedness);
      return 'unknown';
    }

    const rawPose = this.detectRawPose(hand, pinch);
    const track = this.tracks[handedness];

    if (rawPose !== track.candidatePose) {
      track.candidatePose = rawPose;
      track.candidateSince = timestamp;
    } else if (timestamp - track.candidateSince >= this.stabilityMs) {
      track.stablePose = rawPose;
    }

    return track.stablePose;
  }

  private detectRawPose(hand: ProcessedHand, pinch: PinchState): HandPose {
    if (pinch.isPinching) return 'pinch';

    const f = hand.fingerStates;
    const extendedCount = [
      f.thumb.extended,
      f.index.extended,
      f.middle.extended,
      f.ring.extended,
      f.pinky.extended,
    ].filter(Boolean).length;

    if (extendedCount === 0) return 'closed-fist';
    if (f.index.extended && !f.middle.extended && !f.ring.extended && !f.pinky.extended) {
      return 'pointing';
    }
    if (f.index.extended && f.middle.extended && !f.ring.extended && !f.pinky.extended) {
      return 'two-finger';
    }
    if (extendedCount >= 4) {
      return hand.openness >= 0.85 ? 'spread' : 'open-palm';
    }

    return 'unknown';
  }
}
