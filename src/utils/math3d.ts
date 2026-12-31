import type { CalibrationProfile, NormalizedLandmark, Vec3 } from '../types';

export const AR_CAMERA_Z = 4;
export const AR_CAMERA_FOV_DEG = 50;

export const DEFAULT_WORLD_BOUNDS = {
  width: 3.4,
  height: 2.2,
  depth: 1.6,
} as const;

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scaleVec3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function lengthVec3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function distanceVec3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getCameraWorldHalfExtents(
  viewportAspect = 16 / 9,
  cameraZ = AR_CAMERA_Z,
  fovDeg = AR_CAMERA_FOV_DEG,
): { halfWidth: number; halfHeight: number } {
  const halfHeight = cameraZ * Math.tan(((fovDeg / 2) * Math.PI) / 180);
  const halfWidth = halfHeight * Math.max(0.25, viewportAspect);
  return { halfWidth, halfHeight };
}

export function normalizedToWorld(
  lm: NormalizedLandmark,
  options: {
    mirrored?: boolean;
    viewportAspect?: number;
    videoAspect?: number;
    calibration?: CalibrationProfile;
  } = {},
): Vec3 {
  const {
    mirrored = true,
    viewportAspect = 16 / 9,
    videoAspect = 16 / 9,
    calibration,
  } = options;

  const nx = mirrored ? 1 - lm.x : lm.x;
  const ny = 1 - lm.y;

  let ndcX = (nx - 0.5) * 2;
  let ndcY = (ny - 0.5) * 2;

  if (viewportAspect > videoAspect && videoAspect > 0) {
    ndcY *= viewportAspect / videoAspect;
  } else if (viewportAspect < videoAspect && viewportAspect > 0) {
    ndcX *= videoAspect / viewportAspect;
  }

  const { halfWidth, halfHeight } = getCameraWorldHalfExtents(viewportAspect);
  let worldX = ndcX * halfWidth;
  let worldY = ndcY * halfHeight;
  let worldZ = clamp(-lm.z * 1.4, -0.5, 0.5);

  if (calibration?.calibrated) {
    worldX = (worldX - calibration.center.x) * calibration.scale;
    worldY = (worldY - calibration.center.y) * calibration.scale;
    worldZ = (worldZ - calibration.center.z) * calibration.scale;
  }

  return { x: worldX, y: worldY, z: worldZ };
}

export function closestPointOnSegment(
  p: Vec3,
  a: Vec3,
  b: Vec3,
): {
  point: Vec3;
  t: number;
  distance: number;
  signedPerpOffset: number;
  normalXY: { x: number; y: number };
} {
  const ab = subVec3(b, a);
  const abLenSq = dotVec3(ab, ab);

  if (abLenSq < 1e-8) {
    return {
      point: { ...a },
      t: 0,
      distance: distanceVec3(p, a),
      signedPerpOffset: p.y - a.y,
      normalXY: { x: 0, y: 1 },
    };
  }

  const ap = subVec3(p, a);
  const t = clamp(dotVec3(ap, ab) / abLenSq, 0, 1);
  const closest = addVec3(a, scaleVec3(ab, t));

  const len2d = Math.hypot(ab.x, ab.y);
  const normalXY = len2d > 1e-6 ? { x: -ab.y / len2d, y: ab.x / len2d } : { x: 0, y: 1 };
  const signedPerpOffset = (p.x - closest.x) * normalXY.x + (p.y - closest.y) * normalXY.y;

  return {
    point: closest,
    t,
    distance: distanceVec3(p, closest),
    signedPerpOffset,
    normalXY,
  };
}

export function segmentsIntersect2D(
  p1: Vec3,
  p2: Vec3,
  q1: Vec3,
  q2: Vec3,
): { hit: boolean; intersection: Vec3 } {
  const rX = p2.x - p1.x;
  const rY = p2.y - p1.y;
  const sX = q2.x - q1.x;
  const sY = q2.y - q1.y;

  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-8) {
    return { hit: false, intersection: q1 };
  }

  const qpX = q1.x - p1.x;
  const qpY = q1.y - p1.y;

  const t = (qpX * sY - qpY * sX) / denom;
  const u = (qpX * rY - qpY * rX) / denom;

  const hit = t >= 0 && t <= 1 && u >= 0.01 && u <= 0.99;
  return {
    hit,
    intersection: {
      x: p1.x + t * rX,
      y: p1.y + t * rY,
      z: (q1.z + q2.z) * 0.5,
    },
  };
}
