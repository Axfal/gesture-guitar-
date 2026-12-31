# Camera & Gesture Calibration Guide

## Camera Setup

1. Open **Settings** in the top navigation bar.
2. Select your webcam device and preferred resolution:
   - `640 x 480 (Low Latency)` — Recommended for older laptops or highest tracking FPS.
   - `1280 x 720 (Balanced HD)` — Recommended default.
   - `1920 x 1080 (High Detail)` — Best when playing far from the camera.
3. Keep **Mirror Webcam & Coordinates** enabled when facing the camera so left/right hand movements match the screen naturally.
4. Click **Start Camera** in the top bar and allow browser webcam permission when prompted. All video is processed locally on your device.

## Spatial Reach Calibration

1. Click **Calibrate** in the top navigation bar (or **Run Calibration** in Settings).
2. Click **Start 4s Calibration**.
3. Hold both hands comfortably in front of your webcam and sweep across the left, right, top, and bottom boundaries where you want your strings and drums to sit.
4. AIRSTRINGS automatically computes your comfortable bounding box, center offset, spatial scale, and sensitivity multiplier, and saves the profile to `localStorage`.
5. Use **Reset Default** at any time to restore factory studio bounds.

## Gesture Reference

| Gesture | Mode | Action |
| --- | --- | --- |
| **Pinch & Drag + Release** (Thumb + Index) | `CREATE` | Captures start anchor, previews string in 3D, spawns custom string on release |
| **Touch String, Pull & Release / Cross** | `PLAY` / `RECORD` | Displaces string visually and triggers velocity-sensitive guitar/bass audio |
| **Downward / Inward Strike** (Index or Palm) | `PLAY` / `RECORD` | Strikes drum pad or piano key with impact animation and dynamic volume |
| **Index Point into Orb** | `PLAY` / `RECORD` | Triggers harmonic synth notes |
| **Mouse Drag / Click** | `CREATE` / `PLAY` | Accessible fallback to create strings, pluck, hit drums, or press keys |
