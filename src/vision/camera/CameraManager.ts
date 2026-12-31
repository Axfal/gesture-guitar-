import type { CameraStatus } from '../../types';

export type CameraResolutionPreset = '480p' | '720p' | '1080p';

const RESOLUTION_MAP: Record<CameraResolutionPreset, { width: number; height: number }> = {
  '480p': { width: 640, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
};

/**
 * Manages browser WebRTC getUserMedia lifecycle with in-flight deduplication
 * and Permissions API checks so the user is never spammed with repeated prompts.
 */
export class CameraManager {
  private currentStream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private status: CameraStatus = 'idle';
  private errorMessage: string | null = null;
  private inFlightStart: Promise<boolean> | null = null;
  private onStatusChange?: (status: CameraStatus, error: string | null) => void;
  private boundDeviceChangeListener?: () => void;

  constructor(onStatusChange?: (status: CameraStatus, error: string | null) => void) {
    this.onStatusChange = onStatusChange;
    this.setupDeviceListener();
  }

  public getStatus(): CameraStatus {
    return this.status;
  }

  public getErrorMessage(): string | null {
    return this.errorMessage;
  }

  private setStatus(status: CameraStatus, error: string | null = null): void {
    this.status = status;
    this.errorMessage = error;
    this.onStatusChange?.(status, error);
  }

  /** Checks browser camera permission state without triggering a prompt. */
  public async getPermissionState(): Promise<'granted' | 'denied' | 'prompt'> {
    try {
      if (!navigator.permissions?.query) return 'prompt';
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      return result.state;
    } catch {
      return 'prompt';
    }
  }

  public async getAvailableCameras(): Promise<MediaDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'videoinput');
    } catch {
      return [];
    }
  }

  public async startCamera(
    videoElement: HTMLVideoElement,
    options: { deviceId?: string; resolution?: CameraResolutionPreset } = {},
  ): Promise<boolean> {
    if (this.inFlightStart) {
      return this.inFlightStart;
    }
    if (this.status === 'ready' && this.currentStream) {
      return true;
    }

    this.inFlightStart = this.executeStart(videoElement, options).finally(() => {
      this.inFlightStart = null;
    });

    return this.inFlightStart;
  }

  private async executeStart(
    videoElement: HTMLVideoElement,
    options: { deviceId?: string; resolution?: CameraResolutionPreset },
  ): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.setStatus('camera-error', 'Webcam access (getUserMedia) is not supported in this browser.');
      return false;
    }

    this.stopCamera();
    this.videoElement = videoElement;
    this.setStatus('requesting-permission');

    const { width, height } = RESOLUTION_MAP[options.resolution ?? '480p'];
    const videoConstraints: MediaTrackConstraints = options.deviceId
      ? { deviceId: { exact: options.deviceId }, width: { ideal: width }, height: { ideal: height } }
      : { facingMode: 'user', width: { ideal: width }, height: { ideal: height } };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: videoConstraints,
      });

      this.setStatus('initializing');
      this.currentStream = stream;

      for (const track of stream.getVideoTracks()) {
        track.onended = () => {
          this.setStatus('camera-error', 'Camera device was disconnected.');
          this.stopCamera();
        };
      }

      videoElement.srcObject = stream;
      videoElement.playsInline = true;
      videoElement.muted = true;

      if (videoElement.readyState >= 1) {
        await videoElement.play();
      } else {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Camera preview initialization timed out.'));
          }, 6000);

          videoElement.onloadedmetadata = () => {
            clearTimeout(timeout);
            videoElement.play().then(() => resolve()).catch(reject);
          };
          videoElement.onerror = (e) => {
            clearTimeout(timeout);
            reject(e);
          };
        });
      }

      this.setStatus('ready');
      return true;
    } catch (err: unknown) {
      this.stopCamera();
      let message = 'Failed to access camera.';

      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          message =
            'Camera permission was denied. Click the camera icon in your browser address bar to allow access, then retry.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          message = 'No camera found. Please connect a webcam and try again.';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          message = 'Camera is currently in use by another application or browser tab.';
        } else if (err.name === 'OverconstrainedError') {
          message = 'Requested camera resolution is unavailable on this device.';
        }
      } else if (err instanceof Error) {
        message = err.message;
      }

      this.setStatus('camera-error', message);
      return false;
    }
  }

  public stopCamera(): void {
    if (this.currentStream) {
      for (const track of this.currentStream.getTracks()) {
        track.onended = null;
        track.stop();
      }
      this.currentStream = null;
    }

    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement.onloadedmetadata = null;
      this.videoElement.onerror = null;
      this.videoElement = null;
    }

    if (this.status !== 'camera-error' && this.status !== 'idle') {
      this.setStatus('stopped');
    }
  }

  private setupDeviceListener(): void {
    if (navigator.mediaDevices?.addEventListener) {
      this.boundDeviceChangeListener = () => {
        if (this.currentStream) {
          const track = this.currentStream.getVideoTracks()[0];
          if (track && track.readyState === 'ended') {
            this.setStatus('camera-error', 'Camera device was disconnected.');
            this.stopCamera();
          }
        }
      };
      navigator.mediaDevices.addEventListener('devicechange', this.boundDeviceChangeListener);
    }
  }

  public dispose(): void {
    this.stopCamera();
    if (navigator.mediaDevices?.removeEventListener && this.boundDeviceChangeListener) {
      navigator.mediaDevices.removeEventListener('devicechange', this.boundDeviceChangeListener);
    }
  }
}
