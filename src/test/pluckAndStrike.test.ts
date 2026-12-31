import { describe, expect, it } from 'vitest';
import type { VirtualString } from '../types';
import { PluckDetector } from '../vision/gestures/PluckDetector';
import { createProcessedHandFixture } from './fixtures/handFixtures';

const HORIZ_STRING: VirtualString = {
  id: 'str-e2',
  label: 'E2',
  startAnchor: { x: -1.2, y: 0, z: 0 },
  endAnchor: { x: 1.2, y: 0, z: 0 },
  note: 'E2',
  frequency: 82.41,
  octave: 2,
  tuningCents: 0,
  volume: 0.9,
  soundPreset: 'acoustic',
  pluckSensitivity: 0.8,
  thickness: 0.018,
  color: '#0f172a',
};

const VERT_STRING: VirtualString = {
  ...HORIZ_STRING,
  id: 'str-a2',
  label: 'A2',
  note: 'A2',
  frequency: 110,
  startAnchor: { x: 0, y: -1.0, z: 0 },
  endAnchor: { x: 0, y: 1.0, z: 0 },
};

describe('PluckDetector', () => {
  it('engages a virtual string, tracks displacement, and fires a single expressive pluck on crossing', () => {
    const detector = new PluckDetector({ contactRadius: 0.14, releaseRadius: 0.24, cooldownMs: 120 });

    const h1 = createProcessedHandFixture({
      indexTip: { x: 0, y: 0.06, z: 0 },
      indexVelocity: { x: 0, y: -0.4, z: 0 },
    });
    const r1 = detector.evaluate([h1], 'inst-1', [HORIZ_STRING], 1, 100);
    expect(r1.events).toHaveLength(0);
    expect(r1.activePulls['str-e2']).toBeDefined();

    const h2 = createProcessedHandFixture({
      indexTip: { x: 0, y: 0.03, z: 0 },
      indexVelocity: { x: 0, y: -0.6, z: 0 },
    });
    const r2 = detector.evaluate([h2], 'inst-1', [HORIZ_STRING], 1, 116);
    expect(r2.events).toHaveLength(0);

    const h3 = createProcessedHandFixture({
      indexTip: { x: 0, y: -0.06, z: 0 },
      indexVelocity: { x: 0, y: -1.8, z: 0 },
    });
    const r3 = detector.evaluate([h3], 'inst-1', [HORIZ_STRING], 1, 132);
    expect(r3.events).toHaveLength(1);
    expect(r3.events[0].stringId).toBe('str-e2');
    expect(r3.events[0].velocity).toBeGreaterThanOrEqual(1.8);

    const h4 = createProcessedHandFixture({
      indexTip: { x: 0, y: -0.02, z: 0 },
      indexVelocity: { x: 0, y: 1.5, z: 0 },
    });
    const r4 = detector.evaluate([h4], 'inst-1', [HORIZ_STRING], 1, 160);
    expect(r4.events).toHaveLength(0);
  });

  it('detects fast strums across vertical or diagonal user-created strings', () => {
    const detector = new PluckDetector({ cooldownMs: 120, minVelocity: 0.2 });

    const leftSide = createProcessedHandFixture({
      indexTip: { x: -0.35, y: 0.1, z: 0 },
      indexVelocity: { x: 1.5, y: 0, z: 0 },
    });
    const r1 = detector.evaluate([leftSide], 'inst-1', [VERT_STRING], 1, 500);
    expect(r1.events).toHaveLength(0);

    const rightSide = createProcessedHandFixture({
      indexTip: { x: 0.35, y: 0.1, z: 0 },
      indexVelocity: { x: 2.2, y: 0, z: 0 },
    });
    const r2 = detector.evaluate([rightSide], 'inst-1', [VERT_STRING], 1, 533);
    expect(r2.events).toHaveLength(1);
    expect(r2.events[0].stringId).toBe('str-a2');
  });

  it('triggers music on gentle palm/hand swings across a string', () => {
    const detector = new PluckDetector();
    const above = createProcessedHandFixture({
      indexTip: { x: 0, y: 0.45, z: 0 },
      palmCenter: { x: 0, y: 0.25, z: 0 },
      indexVelocity: { x: 0, y: -0.35, z: 0 },
    });
    detector.evaluate([above], 'inst-1', [HORIZ_STRING], 1, 800);

    const below = createProcessedHandFixture({
      indexTip: { x: 0, y: 0.05, z: 0 },
      palmCenter: { x: 0, y: -0.2, z: 0 },
      indexVelocity: { x: 0, y: -0.45, z: 0 },
    });
    const res = detector.evaluate([below], 'inst-1', [HORIZ_STRING], 1, 833);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].stringId).toBe('str-e2');
  });
});
