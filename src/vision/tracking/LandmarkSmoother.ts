import type { NormalizedLandmark } from '../../types';

/**
 * Velocity-adaptive Exponential Moving Average (EMA) smoother.
 * Smooths out webcam jitter when hands are steady while ramping alpha up
 * during fast swings so tracking remains instantaneous.
 */
export class LandmarkSmoother {
  private baseAlpha: number;
  private previous: NormalizedLandmark[] | null = null;
  private lastTimestamp = 0;
  private maxGapMs: number;

  constructor(alpha = 0.55, maxGapMs = 250) {
    this.baseAlpha = Math.max(0.15, Math.min(0.95, alpha));
    this.maxGapMs = maxGapMs;
  }

  public setAlpha(alpha: number): void {
    this.baseAlpha = Math.max(0.15, Math.min(0.95, alpha));
  }

  public reset(): void {
    this.previous = null;
    this.lastTimestamp = 0;
  }

  public smooth(landmarks: NormalizedLandmark[], timestamp: number): NormalizedLandmark[] {
    if (!landmarks || landmarks.length === 0) {
      this.reset();
      return [];
    }

    const dt = timestamp - this.lastTimestamp;
    if (this.previous === null || dt > this.maxGapMs || this.previous.length !== landmarks.length) {
      this.previous = landmarks.map((l) => ({ ...l }));
      this.lastTimestamp = timestamp;
      return this.previous;
    }

    const smoothed: NormalizedLandmark[] = new Array(landmarks.length);

    for (let i = 0; i < landmarks.length; i++) {
      const cur = landmarks[i];
      const prev = this.previous[i];
      const distSq = (cur.x - prev.x) ** 2 + (cur.y - prev.y) ** 2;

      if (distSq > 0.15) {
        smoothed[i] = { x: cur.x, y: cur.y, z: cur.z };
      } else {
        // Adaptive alpha: low when still (~0.35), high when moving fast (~0.92)
        const motionFactor = Math.min(1, Math.sqrt(distSq) * 18);
        const alpha = Math.min(0.94, Math.max(0.32, this.baseAlpha * 0.65 + motionFactor * 0.6));
        const inv = 1 - alpha;
        smoothed[i] = {
          x: alpha * cur.x + inv * prev.x,
          y: alpha * cur.y + inv * prev.y,
          z: alpha * cur.z + inv * prev.z,
        };
      }
    }

    this.previous = smoothed;
    this.lastTimestamp = timestamp;
    return smoothed;
  }
}
