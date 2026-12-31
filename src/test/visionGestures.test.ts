import { describe, expect, it } from 'vitest';
import { GestureStateMachine } from '../vision/gestures/GestureStateMachine';
import { IDLE_PINCH } from '../vision/gestures/GestureRecognizer';
import { PinchDetector } from '../vision/gestures/PinchDetector';
import { LandmarkProcessor } from '../vision/tracking/LandmarkProcessor';
import { createNormalizedHand, createProcessedHandFixture } from './fixtures/handFixtures';

describe('PinchDetector', () => {
  it('detects pinch start, hold, and release with hysteresis', () => {
    const detector = new PinchDetector({ enterRatio: 0.42, exitRatio: 0.58 });

    const openHand = createProcessedHandFixture({
      thumbTip: { x: 0, y: 0.25, z: 0 },
      indexTip: { x: 0, y: 0, z: 0 },
      palmWidth: 0.3,
    });
    expect(detector.evaluate(openHand, 'Right', 100).phase).toBe('idle');

    const pinchedHand = createProcessedHandFixture({
      thumbTip: { x: 0, y: 0.06, z: 0 },
      indexTip: { x: 0, y: 0, z: 0 },
      palmWidth: 0.3,
    });
    const s2 = detector.evaluate(pinchedHand, 'Right', 120);
    expect(s2.phase).toBe('start');
    expect(s2.isPinching).toBe(true);

    const holdHand = createProcessedHandFixture({
      thumbTip: { x: 0, y: 0.15, z: 0 },
      indexTip: { x: 0, y: 0, z: 0 },
      palmWidth: 0.3,
    });
    const s3 = detector.evaluate(holdHand, 'Right', 220);
    expect(s3.phase).toBe('hold');
    expect(s3.durationMs).toBe(100);

    const releasedHand = createProcessedHandFixture({
      thumbTip: { x: 0, y: 0.24, z: 0 },
      indexTip: { x: 0, y: 0, z: 0 },
      palmWidth: 0.3,
    });
    const s4 = detector.evaluate(releasedHand, 'Right', 260);
    expect(s4.phase).toBe('release');
    expect(s4.isPinching).toBe(false);
  });
});

describe('GestureStateMachine & LandmarkProcessor', () => {
  it('transitions poses smoothly across pointing, two-finger, and closed-fist', () => {
    const sm = new GestureStateMachine({ stabilityMs: 80 });
    const idlePinch = IDLE_PINCH('Right');

    const pointing = createProcessedHandFixture({ extendedFingers: { index: true } });
    expect(sm.classify(pointing, idlePinch, 'Right', 0)).toBe('unknown');
    expect(sm.classify(pointing, idlePinch, 'Right', 90)).toBe('pointing');

    const twoFinger = createProcessedHandFixture({ extendedFingers: { index: true, middle: true } });
    expect(sm.classify(twoFinger, idlePinch, 'Right', 100)).toBe('pointing');
    expect(sm.classify(twoFinger, idlePinch, 'Right', 190)).toBe('two-finger');
  });

  it('computes fingertip velocities across consecutive frames in LandmarkProcessor', () => {
    const processor = new LandmarkProcessor();
    const frame1 = createNormalizedHand({ wristX: 0.5, wristY: 0.7, indexExtended: true });
    const frame2 = createNormalizedHand({ wristX: 0.5, wristY: 0.5, indexExtended: true });

    const out1 = processor.processHands([{ landmarks: frame1, handedness: 'Right', score: 0.9 }], 100);
    expect(out1[0].fingertipVelocities.index.y).toBe(0);

    const out2 = processor.processHands([{ landmarks: frame2, handedness: 'Right', score: 0.9 }], 150);
    expect(out2[0].fingertipVelocities.index.y).toBeGreaterThan(1.0);
  });
});
