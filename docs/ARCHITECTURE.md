# AIRSTRINGS Architecture

## Overview

AIRSTRINGS decouples **computer vision**, **gesture recognition**, **instrument physics**, **3D visualization**, **audio synthesis**, and **React UI state** into independent layers so that real-time 30–60 FPS tracking and low-latency audio remain isolated from React component re-renders.

```
Webcam (WebRTC)
   │
   ▼
HandTracker (MediaPipe HandLandmarker, local /wasm & /models)
   │  21 normalized landmarks per hand
   ▼
LandmarkProcessor + LandmarkSmoother (EMA + jump rejection)
   │  worldLandmarks, fingertipVelocities, orientation, palmWidth
   ▼
GestureRecognizer (PinchDetector + GestureStateMachine)
   │  GestureFrameSnapshot (written to liveSnapshotRef at 60Hz, throttled to Zustand at ~15Hz)
   ▼
InstrumentManager (VirtualInstrumentPlugin registry)
   ├── StringInstrumentPlugin (PluckDetector + StringPhysicsEngine)
   ├── DrumInstrumentPlugin   (StrikeDetector + DrumPhysicsEngine)
   ├── KeyboardInstrumentPlugin
   └── SynthInstrumentPlugin
   │
   ├──────────────────────────┐
   ▼                          ▼
AudioEngine (Tone.js)      RecordingEngine (Musical Events)
   │  EffectsChain + Synths   │  JSON / SMF Type-0 MIDI export
   ▼                          ▼
Speakers / Headphones      IndexedDB & LocalStorage
```

## Directory Structure

- `src/vision/` — Webcam lifecycle (`CameraManager`), MediaPipe inference (`HandTracker`), coordinate normalization & EMA smoothing (`LandmarkProcessor`, `LandmarkSmoother`), gesture detectors (`PinchDetector`, `PluckDetector`, `StrikeDetector`, `GestureStateMachine`, `GestureRecognizer`), and spatial calibration (`HandCalibrationSession`).
- `src/instruments/` — Extensible `VirtualInstrumentPlugin` contract (`base/Instrument.ts`, `base/InstrumentManager.ts`) and concrete implementations for `strings/`, `drums/`, `keyboard/`, and `synth/`. Adding a Violin, Harp, Tabla, Flute, or MIDI instrument only requires implementing `VirtualInstrumentPlugin` and registering it in `InstrumentManager`.
- `src/audio/` — Centralized `AudioEngine`, `AudioVoiceManager`, `AudioScheduler` (metronome + performance playback), `EffectsChain`, and instrument synthesizers (`GuitarSynth`, `DrumSynth`, `PianoSynth`, `PadSynth`).
- `src/scene/` — Three.js / React Three Fiber studio canvas (`SceneManager`, `Lighting`, `CameraController`, `InteractionSpace`, `HandVisualizer3D`).
- `src/state/` — Separate Zustand stores for application UI (`useAppStore`), instruments (`useInstrumentStore`), gestures (`useGestureStore`), audio (`useAudioStore`), and recordings (`useRecordingStore`).
- `src/persistence/` — Local-first persistence using IndexedDB (`indexedDb.ts`), LocalStorage (`preferencesStorage.ts`), and validated JSON + Standard MIDI serialization (`projectSerializer.ts`).
- `src/features/` — Studio workspace, instrument editor, saved instruments manager, recording timeline, settings, and onboarding views.

## Key Architectural Decisions

1. **Zero-Re-Render Real-Time Ref Pipeline**: `useAirStringsEngine` writes high-frequency `GestureFrameSnapshot` frames into `liveSnapshotRef` which `HandVisualizer3D` reads inside `useFrame`. Zustand UI telemetry updates are throttled to ~15 Hz so 60 FPS WebGL rendering and audio triggering never wait on React reconciliation.
2. **Local MediaPipe Asset Bundling**: WASM binaries (`/wasm/*`) and `hand_landmarker.task` (`/models/hand_landmarker.task`) are served directly from `public/` with CDN fallbacks, eliminating network startup failures.
3. **Event-Based Recording Separation**: Performances store structured musical events (`RecordedMusicalEvent`) rather than raw audio blobs, enabling interactive replay on the 3D instruments and clean Standard MIDI (`.mid`) export.
