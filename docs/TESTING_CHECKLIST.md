# Manual Real-World Testing Checklist

Perform these checks in a live browser (`npm run dev` or `npm run preview`) with a webcam:

- [ ] **One Hand**: Verify single Left or Right hand is tracked accurately, 21 landmarks render, and strings/drums respond cleanly.
- [ ] **Two Hands**: Verify simultaneous Left + Right hand tracking (e.g., plucking multiple strings or hitting snare + hi-hat at the same time).
- [ ] **Different Lighting Conditions**: Test in bright daylight, warm indoor lighting, and dim backlight; adjust Detection Confidence (Settings) if needed.
- [ ] **Webcam Resolutions**: Switch between `480p`, `720p`, and `1080p` in Settings and confirm Camera FPS & Tracking FPS remain smooth.
- [ ] **Slow Movements**: Slowly pull a virtual string in `PLAY` mode and confirm gradual displacement before release.
- [ ] **Fast Movements**: Rapidly strum across multiple strings or execute fast drum rolls and confirm cooldown prevents duplicate chatter while preserving responsiveness.
- [ ] **Temporary Tracking Loss**: Move hands out of frame and back in; confirm the application never crashes, resets active pulls gracefully, and snaps cleanly without teleport artifacts.
- [ ] **Multiple Simultaneous Interactions**: Layer Guitar + Drums in Studio, switch to `RECORD`, capture a performance, replay it, and export `.mid` + `.json`.
- [ ] **Error Handling**: Deny camera permission or test without a camera; confirm clear user-facing error banner appears and mouse interaction fallback still plays audio.
