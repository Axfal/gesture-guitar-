import type {
  FingerName,
  PluckEvent,
  ProcessedHand,
  Vec3,
  VirtualString,
} from '../../types';
import {
  clamp,
  closestPointOnSegment,
  distanceVec3,
  lengthVec3,
  segmentsIntersect2D,
} from '../../utils/math3d';

export interface PluckDetectorConfig {
  contactRadius: number;
  releaseRadius: number;
  cooldownMs: number;
  minVelocity: number;
}

interface StringEngagement {
  engaged: boolean;
  initialSide: number;
  maxDisplacement: number;
  peakVelocity: number;
  contactPoint: Vec3;
  lastPluckTime: number;
}

const PLUCK_FINGERS: FingerName[] = ['index', 'middle', 'ring', 'pinky', 'thumb'];

export class PluckDetector {
  private config: PluckDetectorConfig;
  private states = new Map<string, StringEngagement>();
  private previousActuators = new Map<string, Vec3>();
  private handStringCooldown = new Map<string, number>();
  private counter = 0;

  constructor(config: Partial<PluckDetectorConfig> = {}) {
    this.config = {
      contactRadius: config.contactRadius ?? 0.22,
      releaseRadius: config.releaseRadius ?? 0.32,
      cooldownMs: config.cooldownMs ?? 95,
      minVelocity: config.minVelocity ?? 0.05,
    };
  }

  public updateConfig(partial: Partial<PluckDetectorConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public reset(): void {
    this.states.clear();
    this.previousActuators.clear();
    this.handStringCooldown.clear();
  }

  public evaluate(
    hands: ProcessedHand[],
    instrumentId: string,
    strings: VirtualString[],
    sensitivityMultiplier: number,
    timestamp: number,
  ): {
    events: PluckEvent[];
    activePulls: Record<string, { point: Vec3; displacement: number }>;
  } {
    const events: PluckEvent[] = [];
    const activePulls: Record<string, { point: Vec3; displacement: number }> = {};

    const effectiveContactRadius = this.config.contactRadius * sensitivityMultiplier;
    const effectiveReleaseRadius = this.config.releaseRadius * sensitivityMultiplier;

    for (const hand of hands) {
      const actuators: Array<{ id: FingerName; pos: Vec3; vel: Vec3 }> = PLUCK_FINGERS.map(
        (finger) => ({
          id: finger,
          pos: hand.fingertips[finger],
          vel: hand.fingertipVelocities[finger],
        }),
      );

      actuators.push({
        id: 'middle',
        pos: hand.palmCenter,
        vel: {
          x: (hand.fingertipVelocities.index.x + hand.fingertipVelocities.middle.x) * 0.5 || hand.fingertipVelocities.index.x,
          y: (hand.fingertipVelocities.index.y + hand.fingertipVelocities.middle.y) * 0.5 || hand.fingertipVelocities.index.y,
          z: (hand.fingertipVelocities.index.z + hand.fingertipVelocities.middle.z) * 0.5 || hand.fingertipVelocities.index.z,
        },
      });

      for (let aIdx = 0; aIdx < actuators.length; aIdx++) {
        const actuator = actuators[aIdx];
        const tip = actuator.pos;
        const actuatorKey = `${hand.handedness}:${aIdx}`;
        const prevTip = this.previousActuators.get(actuatorKey);
        const frameDisplacement = prevTip ? distanceVec3(prevTip, tip) : 0;
        const speed = Math.max(lengthVec3(actuator.vel), frameDisplacement * 10);

        for (const str of strings) {
          const stateKey = `${hand.handedness}:${aIdx}:${str.id}`;
          const handStringKey = `${hand.handedness}:${str.id}`;
          const prev = this.states.get(stateKey) ?? {
            engaged: false,
            initialSide: 0,
            maxDisplacement: 0,
            peakVelocity: 0,
            contactPoint: str.startAnchor,
            lastPluckTime: -Infinity,
          };

          const lastHandPluck = this.handStringCooldown.get(handStringKey) ?? -Infinity;
          const inCooldown =
            timestamp - prev.lastPluckTime < this.config.cooldownMs ||
            timestamp - lastHandPluck < this.config.cooldownMs;

          const proj = closestPointOnSegment(tip, str.startAnchor, str.endAnchor);
          const onSpan = proj.t > 0.01 && proj.t < 0.99;

          // Instant strum trigger if actuator crossed the string between frames (even if engaged)
          if (!inCooldown && prevTip) {
            const cross = segmentsIntersect2D(prevTip, tip, str.startAnchor, str.endAnchor);
            if (cross.hit && speed >= this.config.minVelocity) {
              const intensity = clamp(0.48 + Math.min(1, speed / 3.5) * 0.52, 0.45, 1.0);
              this.counter += 1;
              this.handStringCooldown.set(handStringKey, timestamp);
              events.push({
                id: `pluck-${this.counter}-${timestamp}`,
                stringId: str.id,
                instrumentId,
                handedness: hand.handedness,
                finger: actuator.id,
                displacement: 0.12,
                velocity: speed,
                intensity,
                contactPoint: cross.intersection,
                timestamp,
              });
              this.states.set(stateKey, {
                engaged: false,
                initialSide: 0,
                maxDisplacement: 0,
                peakVelocity: 0,
                contactPoint: cross.intersection,
                lastPluckTime: timestamp,
              });
              continue;
            }
          }

          if (!prev.engaged) {
            if (!inCooldown && onSpan && proj.distance <= effectiveContactRadius) {
              const side = proj.signedPerpOffset >= 0 ? 1 : -1;
              this.states.set(stateKey, {
                engaged: true,
                initialSide: side,
                maxDisplacement: proj.distance,
                peakVelocity: speed,
                contactPoint: proj.point,
                lastPluckTime: prev.lastPluckTime,
              });
              activePulls[str.id] = { point: tip, displacement: proj.signedPerpOffset };
            }
            continue;
          }

          const currentSide = proj.signedPerpOffset >= 0 ? 1 : -1;
          const crossedCenterline =
            currentSide !== prev.initialSide && Math.abs(proj.signedPerpOffset) > 0.02;
          const pulledOut = proj.distance > effectiveReleaseRadius || !onSpan;

          const updatedMaxDisp = Math.max(prev.maxDisplacement, proj.distance);
          const updatedPeakVel = Math.max(prev.peakVelocity, speed);

          if (crossedCenterline || pulledOut) {
            if (!inCooldown && (updatedPeakVel >= this.config.minVelocity || updatedMaxDisp >= 0.035)) {
              const intensity = clamp(
                0.35 + updatedPeakVel * 0.28 + updatedMaxDisp * 2.0,
                0.32,
                1.0,
              );
              this.counter += 1;
              this.handStringCooldown.set(handStringKey, timestamp);
              events.push({
                id: `pluck-${this.counter}-${timestamp}`,
                stringId: str.id,
                instrumentId,
                handedness: hand.handedness,
                finger: actuator.id,
                displacement: updatedMaxDisp,
                velocity: updatedPeakVel,
                intensity,
                contactPoint: prev.contactPoint,
                timestamp,
              });

              this.states.set(stateKey, {
                engaged: false,
                initialSide: 0,
                maxDisplacement: 0,
                peakVelocity: 0,
                contactPoint: proj.point,
                lastPluckTime: timestamp,
              });
            } else {
              this.states.set(stateKey, {
                engaged: false,
                initialSide: 0,
                maxDisplacement: 0,
                peakVelocity: 0,
                contactPoint: proj.point,
                lastPluckTime: prev.lastPluckTime,
              });
            }
          } else {
            this.states.set(stateKey, {
              ...prev,
              maxDisplacement: updatedMaxDisp,
              peakVelocity: updatedPeakVel,
              contactPoint: proj.point,
            });
            activePulls[str.id] = { point: tip, displacement: proj.signedPerpOffset };
          }
        }

        this.previousActuators.set(actuatorKey, tip);
      }
    }

    return { events, activePulls };
  }
}
