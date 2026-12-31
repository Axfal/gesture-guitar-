# Performance Optimization Guide

## Independent Execution Loops

AIRSTRINGS separates its four real-time loops to avoid frame drops and audio glitches:

1. **Camera Frame Deduplication**: `HandTracker.detect()` checks `videoElement.currentTime === lastVideoTime` and returns `null` when the webcam has not produced a new frame, avoiding redundant MediaPipe inference on 60Hz/120Hz displays when a webcam runs at 30 FPS.
2. **Throttled UI Synchronization**: Landmark processing, gesture recognition, and audio synthesis run immediately per new video frame, while React Zustand store updates (`useGestureStore`, `useAppStore.metrics`) are throttled to ~65ms intervals (~15 Hz).
3. **Direct WebGL Buffer Updates**:
   - `HandVisualizer3D` mutates `InstancedMesh` matrices and a pre-allocated `Float32Array` bone buffer inside R3F's `useFrame`.
   - `StringRenderer` updates a pre-allocated 33-vertex `Float32Array` curve buffer per string in `useFrame` with zero per-frame object allocations.
4. **Low-Latency Audio Path**:
   - `AudioEngine` initializes all Tone.js synthesizers and the master `EffectsChain` once on user gesture (`Tone.start()`).
   - `AudioVoiceManager` caps simultaneous voices at 24 and gracefully steals the oldest voice to prevent CPU overload or clipping.
   - Zero `async/await` calls sit between gesture detection and `synth.triggerAttackRelease`.

## Telemetry Verification

The **Telemetry** overlay in the Studio canvas reports live measured values:
- **Camera FPS** & **Tracking FPS**: Computed from actual new-frame inference ticks per 1000ms window.
- **3D Render FPS**: Computed inside `RenderFpsProbe` via `useFrame`.
- **CV Latency (ms)**: Measured wall-clock time of `HandTracker.detect` + `GestureRecognizer.processFrame` + `InstrumentManager.processAll`.
- **Audio Voices**: Active voices tracked in `AudioVoiceManager` vs. `maxPolyphony`.
