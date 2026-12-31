export type InteractionMode = 'CREATE' | 'PLAY' | 'EDIT' | 'RECORD';
export type SceneVisualMode = 'studio' | 'camera-overlay';

export interface UserPreferences {
  mirrorCamera: boolean;
  showHandSkeleton: boolean;
  visualMode: SceneVisualMode;
  selectedCameraId: string;
  cameraResolution: '720p' | '480p' | '1080p';
  trackingConfidence: number;
  smoothingAlpha: number;
  masterVolume: number;
  bpm: number;
  metronomeEnabled: boolean;
}
