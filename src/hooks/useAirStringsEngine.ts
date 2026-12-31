import { useCallback, useEffect, useRef } from 'react';
import { AudioEngine } from '../audio/AudioEngine';
import { InstrumentManager } from '../instruments/base/InstrumentManager';
import { useAppStore } from '../state/useAppStore';
import { useAudioStore } from '../state/useAudioStore';
import { useGestureStore } from '../state/useGestureStore';
import { useInstrumentStore } from '../state/useInstrumentStore';
import type { GestureFrameSnapshot, InstrumentRuntimeTrigger } from '../types';
import { distanceVec3 } from '../utils/math3d';
import { CameraManager } from '../vision/camera/CameraManager';
import { GestureRecognizer } from '../vision/gestures/GestureRecognizer';
import { HandTracker } from '../vision/tracking/HandTracker';

export function useAirStringsEngine() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const cameraManagerRef = useRef<CameraManager | null>(null);
  const handTrackerRef = useRef<HandTracker | null>(null);
  const gestureRecognizerRef = useRef<GestureRecognizer | null>(null);
  const instrumentManagerRef = useRef<InstrumentManager | null>(null);

  const liveSnapshotRef = useRef<GestureFrameSnapshot | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const isTrackingRef = useRef(false);
  const lastUiSyncRef = useRef(0);
  const lastStringCreatedAtRef = useRef(0);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioEngine((status) => {
      useAudioStore.getState().setStatus(status);
    });
  }
  if (!cameraManagerRef.current) {
    cameraManagerRef.current = new CameraManager((status, error) => {
      useAppStore.getState().setCameraStatus(status, error);
    });
  }
  if (!handTrackerRef.current) {
    handTrackerRef.current = new HandTracker();
  }
  if (!gestureRecognizerRef.current) {
    gestureRecognizerRef.current = new GestureRecognizer();
  }
  if (!instrumentManagerRef.current) {
    instrumentManagerRef.current = new InstrumentManager();
  }

  const initAudio = useCallback(async () => {
    const audio = audioEngineRef.current;
    if (!audio) return false;
    const ok = await audio.initialize();
    if (ok) {
      audio.setMasterVolume(useAppStore.getState().preferences.masterVolume);
      audio.updateEffects(useAudioStore.getState().effects);
    }
    return ok;
  }, []);

  const handleInstrumentTrigger = useCallback((trigger: InstrumentRuntimeTrigger) => {
    const noteLabel = trigger.note ?? 'Note';
    useAppStore
      .getState()
      .setLastTriggerSummary(`♪ ${noteLabel} • ${Math.round(trigger.velocity * 100)}%`);
  }, []);

  const processVisionLoop = useCallback(() => {
    if (!isTrackingRef.current) return;

    const video = videoRef.current;
    const tracker = handTrackerRef.current;
    const recognizer = gestureRecognizerRef.current;
    const manager = instrumentManagerRef.current;
    const audio = audioEngineRef.current;

    const now = performance.now();

    if (video && video.readyState >= 2 && tracker?.isReady() && recognizer && manager && audio) {
      const rawHands = tracker.detect(video, now);

      if (rawHands !== null) {
        const appState = useAppStore.getState();
        const instState = useInstrumentStore.getState();

        const viewportAspect =
          window.innerHeight > 0 ? window.innerWidth / window.innerHeight : 16 / 9;
        const videoAspect =
          video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 16 / 9;

        const snapshot = recognizer.processFrame(rawHands, now, {
          mirrored: appState.preferences.mirrorCamera,
          viewportAspect,
          videoAspect,
          calibration: appState.calibration,
        });

        liveSnapshotRef.current = snapshot;

        const rightPinch = snapshot.pinches.Right;
        const leftPinch = snapshot.pinches.Left;
        const activePinch =
          rightPinch.phase !== 'idle'
            ? rightPinch
            : leftPinch.phase !== 'idle'
              ? leftPinch
              : null;

        if (appState.interactionMode === 'CREATE') {
          if (activePinch) {
            if (activePinch.phase === 'start') {
              instState.setStringDraft({
                start: activePinch.position,
                current: activePinch.position,
              });
            } else if (activePinch.phase === 'hold' && instState.stringDraft) {
              instState.setStringDraft({
                start: instState.stringDraft.start,
                current: activePinch.position,
              });
            } else if (activePinch.phase === 'release' && instState.stringDraft) {
              const start = instState.stringDraft.start;
              const end = activePinch.position;
              instState.setStringDraft(null);

              if (distanceVec3(start, end) >= 0.25) {
                const created = instState.addFingerString(start, end);
                lastStringCreatedAtRef.current = now;
                manager.guitarPlugin.physics.triggerPluck(
                  created.id,
                  0.7,
                  created.frequency,
                  now,
                );
                audio.playStringNote({
                  instrumentId: instState.guitar.id,
                  note: created.note,
                  frequency: created.frequency,
                  velocity: 0.7,
                  preset: created.soundPreset,
                  volume: instState.guitar.volume,
                });
                appState.setLastTriggerSummary(`Created String ${created.note}`);
              }
            }
          } else if (
            instState.guitar.strings.length > 0 &&
            !instState.stringDraft &&
            now - lastStringCreatedAtRef.current > 280
          ) {
            manager.processAll([instState.guitar], snapshot, {
              audio,
              sensitivityMultiplier: appState.calibration.sensitivityMultiplier,
              timestamp: now,
              onTrigger: handleInstrumentTrigger,
            });
          }
        } else {
          if (instState.stringDraft) {
            instState.setStringDraft(null);
          }

          if (instState.guitar.strings.length > 0) {
            manager.processAll([instState.guitar], snapshot, {
              audio,
              sensitivityMultiplier: appState.calibration.sensitivityMultiplier,
              timestamp: now,
              onTrigger: handleInstrumentTrigger,
            });
          }
        }

        if (now - lastUiSyncRef.current > 65) {
          lastUiSyncRef.current = now;
          useGestureStore.getState().setSnapshot(snapshot);
          appState.setActiveHandsCount(snapshot.hands.length);
        }
      }
    }

    if (isTrackingRef.current) {
      rafIdRef.current = requestAnimationFrame(processVisionLoop);
    }
  }, [handleInstrumentTrigger]);

  const startStudioSession = useCallback(async () => {
    const appState = useAppStore.getState();
    await initAudio();

    if (handTrackerRef.current && !handTrackerRef.current.isReady()) {
      try {
        await handTrackerRef.current.initialize(appState.preferences.trackingConfidence);
      } catch {
        appState.setCameraStatus(
          'camera-error',
          'Failed to load MediaPipe Hand Landmarker model.',
        );
        return false;
      }
    }

    if (cameraManagerRef.current && videoRef.current) {
      const ok = await cameraManagerRef.current.startCamera(videoRef.current, {
        resolution: '480p',
      });
      if (!ok) return false;
    }

    if (!isTrackingRef.current) {
      isTrackingRef.current = true;
      rafIdRef.current = requestAnimationFrame(processVisionLoop);
    }

    return true;
  }, [initAudio, processVisionLoop]);

  const toggleMute = useCallback(() => {
    const audio = audioEngineRef.current;
    if (!audio) return;
    audio.setMuted(!useAudioStore.getState().status.muted);
  }, []);

  const triggerManualPluck = useCallback(
    async (stringId: string) => {
      await initAudio();
      const audio = audioEngineRef.current;
      const manager = instrumentManagerRef.current;
      const guitar = useInstrumentStore.getState().guitar;
      if (!audio || !manager) return;

      manager.guitarPlugin.triggerManualPluck(guitar, stringId, 0.85, {
        audio,
        sensitivityMultiplier: 1,
        timestamp: performance.now(),
        onTrigger: handleInstrumentTrigger,
      });
    },
    [handleInstrumentTrigger, initAudio],
  );

  // Only auto-start camera on mount if permission is ALREADY granted,
  // avoiding repeated/duplicate browser permission popups.
  useEffect(() => {
    let mounted = true;
    void cameraManagerRef.current?.getPermissionState().then((perm) => {
      if (mounted && perm === 'granted') {
        void startStudioSession();
      }
    });

    const unlockAudioOnGesture = () => {
      if (!audioEngineRef.current?.isAudioRunning()) {
        void initAudio();
      }
    };

    window.addEventListener('pointerdown', unlockAudioOnGesture);
    window.addEventListener('keydown', unlockAudioOnGesture);
    window.addEventListener('touchstart', unlockAudioOnGesture);

    return () => {
      mounted = false;
      window.removeEventListener('pointerdown', unlockAudioOnGesture);
      window.removeEventListener('keydown', unlockAudioOnGesture);
      window.removeEventListener('touchstart', unlockAudioOnGesture);
      isTrackingRef.current = false;
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      cameraManagerRef.current?.dispose();
      handTrackerRef.current?.dispose();
      audioEngineRef.current?.dispose();
    };
  }, [initAudio, startStudioSession]);

  return {
    videoRef,
    liveSnapshotRef,
    instrumentManager: instrumentManagerRef.current,
    startStudioSession,
    initAudio,
    toggleMute,
    triggerManualPluck,
  };
}
