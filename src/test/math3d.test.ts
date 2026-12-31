import { describe, expect, it } from 'vitest';
import {
  AR_CAMERA_FOV_DEG,
  AR_CAMERA_Z,
  closestPointOnSegment,
  getCameraWorldHalfExtents,
  normalizedToWorld,
  segmentsIntersect2D,
} from '../utils/math3d';
import {
  frequencyToMidi,
  midiToNoteString,
  noteStringToMidi,
  noteToFrequency,
} from '../utils/musicTheory';

describe('math3d AR projection, segment geometry, and fast-strum intersection', () => {
  it('maps center normalized landmark (0.5, 0.5, 0) to world origin', () => {
    const world = normalizedToWorld({ x: 0.5, y: 0.5, z: 0 }, { mirrored: true });
    expect(world.x).toBeCloseTo(0, 5);
    expect(world.y).toBeCloseTo(0, 5);
    expect(world.z).toBeCloseTo(0, 5);
  });

  it('aligns top-left/bottom-right mirrored landmarks to AR camera half-extents', () => {
    const aspect = 16 / 9;
    const { halfWidth, halfHeight } = getCameraWorldHalfExtents(aspect, AR_CAMERA_Z, AR_CAMERA_FOV_DEG);
    const mirrored = normalizedToWorld(
      { x: 0.25, y: 0.25, z: 0 },
      { mirrored: true, viewportAspect: aspect, videoAspect: aspect },
    );

    expect(mirrored.x).toBeCloseTo(halfWidth * 0.5, 4);
    expect(mirrored.y).toBeCloseTo(halfHeight * 0.5, 4);
  });

  it('computes orientation-invariant perpendicular offset for horizontal and vertical strings', () => {
    const horiz = closestPointOnSegment(
      { x: 0.25, y: 0.12, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    );
    expect(horiz.distance).toBeCloseTo(0.12, 5);
    expect(Math.abs(horiz.signedPerpOffset)).toBeCloseTo(0.12, 5);

    const vert = closestPointOnSegment(
      { x: 0.15, y: 0.2, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 1, z: 0 },
    );
    expect(vert.distance).toBeCloseTo(0.15, 5);
    expect(Math.abs(vert.signedPerpOffset)).toBeCloseTo(0.15, 5);
  });

  it('detects 2D segment intersection for fast strums across a string', () => {
    const hit = segmentsIntersect2D(
      { x: 0, y: 0.4, z: 0 },
      { x: 0, y: -0.4, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    );
    expect(hit.hit).toBe(true);
    expect(hit.intersection.x).toBeCloseTo(0, 5);
    expect(hit.intersection.y).toBeCloseTo(0, 5);
  });
});

describe('musicTheory pitch & MIDI conversions', () => {
  it('computes A4 = 440Hz and E2 = 82.41Hz', () => {
    expect(noteToFrequency('A', 4)).toBeCloseTo(440, 2);
    expect(noteToFrequency('E', 2)).toBeCloseTo(82.41, 2);
  });

  it('round-trips MIDI numbers and note names', () => {
    expect(noteStringToMidi('C4')).toBe(60);
    expect(midiToNoteString(60)).toBe('C4');
    expect(frequencyToMidi(440)).toBe(69);
  });
});
