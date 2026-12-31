import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Handedness, NormalizedLandmark } from '../../types';

export interface RawTrackedHand {
  landmarks: NormalizedLandmark[];
  handedness: Handedness;
  score: number;
}

/**
 * Wraps MediaPipe HandLandmarker for real-time 2-hand, 21-landmark detection.
 * Uses local WASM & model files with CDN fallback and enforces monotonic timestamps.
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private isInitializing = false;
  private lastVideoTime = -1;
  private lastInferenceTimestamp = 0;
  private confidence = 0.55;

  public async initialize(confidence = 0.55): Promise<void> {
    this.confidence = confidence;
    if (this.landmarker || this.isInitializing) return;
    this.isInitializing = true;

    try {
      let vision;
      try {
        vision = await FilesetResolver.forVisionTasks('/wasm');
      } catch {
        vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm',
        );
      }

      const createWithDelegate = async (modelAssetPath: string, delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: this.confidence,
          minHandPresenceConfidence: this.confidence,
          minTrackingConfidence: this.confidence,
        });

      try {
        this.landmarker = await createWithDelegate('/models/hand_landmarker.task', 'GPU');
      } catch {
        try {
          this.landmarker = await createWithDelegate('/models/hand_landmarker.task', 'CPU');
        } catch {
          this.landmarker = await createWithDelegate(
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            'GPU',
          );
        }
      }
    } finally {
      this.isInitializing = false;
    }
  }

  public isReady(): boolean {
    return this.landmarker !== null;
  }

  public async setConfidence(confidence: number): Promise<void> {
    const clamped = Math.max(0.2, Math.min(0.95, confidence));
    if (Math.abs(clamped - this.confidence) < 0.02) return;
    this.confidence = clamped;
    if (this.landmarker) {
      await this.landmarker.setOptions({
        minHandDetectionConfidence: clamped,
        minHandPresenceConfidence: clamped,
        minTrackingConfidence: clamped,
      });
    }
  }

  /**
   * Detects hands on the current video frame.
   * Returns null if the video frame has not advanced since the last tick.
   */
  public detect(videoElement: HTMLVideoElement, timestamp: number): RawTrackedHand[] | null {
    if (!this.landmarker || videoElement.readyState < 2) {
      return [];
    }

    if (this.lastVideoTime !== -1 && videoElement.currentTime === this.lastVideoTime) {
      return null;
    }
    this.lastVideoTime = videoElement.currentTime;

    let safeTimestamp = timestamp;
    if (safeTimestamp <= this.lastInferenceTimestamp) {
      safeTimestamp = this.lastInferenceTimestamp + 1;
    }
    this.lastInferenceTimestamp = safeTimestamp;

    try {
      const results = this.landmarker.detectForVideo(videoElement, safeTimestamp);
      if (!results.landmarks || results.landmarks.length === 0) {
        return [];
      }

      const rawHandednessList =
        (results as { handednesses?: Array<Array<{ categoryName?: string; score?: number }>>; handedness?: Array<Array<{ categoryName?: string; score?: number }>> }).handednesses ??
        results.handedness;

      return results.landmarks.map((pts, index) => {
        const info = rawHandednessList?.[index]?.[0];
        const category = info?.categoryName;
        // MediaPipe reports handedness assuming selfie-mirrored input, whereas raw <video> is unmirrored.
        const handedness: Handedness = category === 'Left' ? 'Right' : 'Left';
        return {
          landmarks: pts.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z })),
          handedness,
          score: info?.score ?? 0.8,
        };
      });
    } catch {
      return [];
    }
  }

  public dispose(): void {
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // Ignore close errors
      }
      this.landmarker = null;
    }
    this.lastVideoTime = -1;
    this.lastInferenceTimestamp = 0;
  }
}
