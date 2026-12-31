import type {
  CalibrationProfile,
  FingerName,
  FingerState,
  FingerStates,
  Handedness,
  HandOrientation,
  NormalizedLandmark,
  ProcessedHand,
  Vec3,
} from '../../types';
import { distanceVec3, normalizedToWorld, subVec3 } from '../../utils/math3d';
import type { RawTrackedHand } from './HandTracker';
import { LandmarkSmoother } from './LandmarkSmoother';

const FINGERTIP_INDEX: Record<FingerName, number> = {
  thumb: 4,
  index: 8,
  middle: 12,
  ring: 16,
  pinky: 20,
};

const FINGER_NAMES: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

interface PreviousHandSample {
  fingertips: Record<FingerName, Vec3>;
  timestamp: number;
}

export class LandmarkProcessor {
  private smoothers: Record<Handedness, LandmarkSmoother> = {
    Left: new LandmarkSmoother(0.55),
    Right: new LandmarkSmoother(0.55),
  };
  private previousSamples: Partial<Record<Handedness, PreviousHandSample>> = {};

  public setSmoothingAlpha(alpha: number): void {
    this.smoothers.Left.setAlpha(alpha);
    this.smoothers.Right.setAlpha(alpha);
  }

  public reset(handedness?: Handedness): void {
    if (handedness) {
      this.smoothers[handedness].reset();
      delete this.previousSamples[handedness];
    } else {
      this.smoothers.Left.reset();
      this.smoothers.Right.reset();
      this.previousSamples = {};
    }
  }

  public processHands(
    rawHands: RawTrackedHand[],
    timestamp: number,
    options: {
      mirrored?: boolean;
      viewportAspect?: number;
      videoAspect?: number;
      calibration?: CalibrationProfile;
    } = {},
  ): ProcessedHand[] {
    const seenSides = new Set<Handedness>();
    const processed: ProcessedHand[] = [];

    for (const raw of rawHands) {
      if (raw.landmarks.length < 21) continue;
      const side = raw.handedness;
      seenSides.add(side);

      const smoothedLandmarks = this.smoothers[side].smooth(raw.landmarks, timestamp);
      const worldLandmarks = smoothedLandmarks.map((lm) => normalizedToWorld(lm, options));

      const wrist = worldLandmarks[0];
      const palmCenter = {
        x: (worldLandmarks[0].x + worldLandmarks[5].x + worldLandmarks[9].x + worldLandmarks[17].x) / 4,
        y: (worldLandmarks[0].y + worldLandmarks[5].y + worldLandmarks[9].y + worldLandmarks[17].y) / 4,
        z: (worldLandmarks[0].z + worldLandmarks[5].z + worldLandmarks[9].z + worldLandmarks[17].z) / 4,
      };
      const palmWidth = Math.max(0.05, distanceVec3(worldLandmarks[5], worldLandmarks[17]));

      const fingertips: Record<FingerName, Vec3> = {
        thumb: worldLandmarks[FINGERTIP_INDEX.thumb],
        index: worldLandmarks[FINGERTIP_INDEX.index],
        middle: worldLandmarks[FINGERTIP_INDEX.middle],
        ring: worldLandmarks[FINGERTIP_INDEX.ring],
        pinky: worldLandmarks[FINGERTIP_INDEX.pinky],
      };

      const prevSample = this.previousSamples[side];
      const dtSec = prevSample ? (timestamp - prevSample.timestamp) / 1000 : 0;
      const validDt = dtSec > 0.002 && dtSec < 0.25;

      const fingertipVelocities: Record<FingerName, Vec3> = {
        thumb: { x: 0, y: 0, z: 0 },
        index: { x: 0, y: 0, z: 0 },
        middle: { x: 0, y: 0, z: 0 },
        ring: { x: 0, y: 0, z: 0 },
        pinky: { x: 0, y: 0, z: 0 },
      };

      if (validDt && prevSample) {
        for (const name of FINGER_NAMES) {
          const delta = subVec3(fingertips[name], prevSample.fingertips[name]);
          fingertipVelocities[name] = {
            x: delta.x / dtSec,
            y: delta.y / dtSec,
            z: delta.z / dtSec,
          };
        }
      }

      this.previousSamples[side] = { fingertips, timestamp };

      const fingerStates = this.evaluateFingerStates(
        smoothedLandmarks,
        fingertips,
        fingertipVelocities,
      );
      const extendedCount = FINGER_NAMES.filter((f) => fingerStates[f].extended).length;
      const orientation = this.computeOrientation(worldLandmarks);

      processed.push({
        id: `${side}-${timestamp}`,
        handedness: side,
        score: raw.score,
        landmarks: smoothedLandmarks,
        worldLandmarks,
        fingertips,
        fingertipVelocities,
        palmCenter,
        wrist,
        palmWidth,
        orientation,
        fingerStates,
        openness: extendedCount / 5,
        timestamp,
      });
    }

    if (!seenSides.has('Left')) this.reset('Left');
    if (!seenSides.has('Right')) this.reset('Right');

    return processed;
  }

  private evaluateFingerStates(
    lm: NormalizedLandmark[],
    fingertips: Record<FingerName, Vec3>,
    velocities: Record<FingerName, Vec3>,
  ): FingerStates {
    const wrist = lm[0];
    const middleMcp = lm[9];
    const palmLength = Math.max(0.01, Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y));

    const evalFinger = (
      name: Exclude<FingerName, 'thumb'>,
      mcpIdx: number,
      pipIdx: number,
      dipIdx: number,
      tipIdx: number,
    ): FingerState => {
      const mcp = lm[mcpIdx];
      const pip = lm[pipIdx];
      const dip = lm[dipIdx];
      const tip = lm[tipIdx];
      const dWristTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const dWristPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
      const dMcpTip = Math.hypot(tip.x - mcp.x, tip.y - mcp.y);
      const segLen =
        Math.hypot(pip.x - mcp.x, pip.y - mcp.y) +
        Math.hypot(dip.x - pip.x, dip.y - pip.y) +
        Math.hypot(tip.x - dip.x, tip.y - dip.y);
      const straightness = segLen > 0.001 ? dMcpTip / segLen : 0;
      const extRatio = dWristPip > 0.001 ? dWristTip / dWristPip : 0;

      return {
        extended: extRatio > 1.15 && straightness > 0.72,
        confidence: Math.min(1, Math.max(0.1, straightness)),
        tipWorld: fingertips[name],
        tipVelocity: velocities[name],
      };
    };

    const thumbCmc = lm[1];
    const thumbMcp = lm[2];
    const thumbIp = lm[3];
    const thumbTip = lm[4];
    const indexMcp = lm[5];
    const pinkyMcp = lm[17];
    const thumbSegLen =
      Math.hypot(thumbMcp.x - thumbCmc.x, thumbMcp.y - thumbCmc.y) +
      Math.hypot(thumbIp.x - thumbMcp.x, thumbIp.y - thumbMcp.y) +
      Math.hypot(thumbTip.x - thumbIp.x, thumbTip.y - thumbIp.y);
    const thumbStraightness =
      thumbSegLen > 0.001
        ? Math.hypot(thumbTip.x - thumbCmc.x, thumbTip.y - thumbCmc.y) / thumbSegLen
        : 0;
    const normTipPinky = Math.hypot(thumbTip.x - pinkyMcp.x, thumbTip.y - pinkyMcp.y) / palmLength;
    const normTipIndex = Math.hypot(thumbTip.x - indexMcp.x, thumbTip.y - indexMcp.y) / palmLength;
    const dWristThumbTip = Math.hypot(thumbTip.x - wrist.x, thumbTip.y - wrist.y);
    const dWristThumbMcp = Math.hypot(thumbMcp.x - wrist.x, thumbMcp.y - wrist.y);

    const thumbExtended =
      (normTipPinky > 0.65 || normTipIndex > 0.42) &&
      dWristThumbTip > dWristThumbMcp * 1.08 &&
      thumbStraightness > 0.7;

    return {
      thumb: {
        extended: thumbExtended,
        confidence: Math.min(1, Math.max(0.1, thumbStraightness)),
        tipWorld: fingertips.thumb,
        tipVelocity: velocities.thumb,
      },
      index: evalFinger('index', 5, 6, 7, 8),
      middle: evalFinger('middle', 9, 10, 11, 12),
      ring: evalFinger('ring', 13, 14, 15, 16),
      pinky: evalFinger('pinky', 17, 18, 19, 20),
    };
  }

  private computeOrientation(world: Vec3[]): HandOrientation {
    const wrist = world[0];
    const indexMcp = world[5];
    const middleMcp = world[9];
    const pinkyMcp = world[17];

    const roll = Math.atan2(indexMcp.y - pinkyMcp.y, indexMcp.x - pinkyMcp.x);
    const pitch = Math.atan2(middleMcp.y - wrist.y, middleMcp.z - wrist.z);
    const yaw = Math.atan2(indexMcp.z - pinkyMcp.z, indexMcp.x - pinkyMcp.x);
    return { roll, pitch, yaw };
  }
}
