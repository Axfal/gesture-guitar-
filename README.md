# AirPen Studio — AI Hand-Tracked Multilingual Writing & Calligraphy

AirPen Studio is a real-time, camera-powered air-writing and handwriting-to-text application built with React 19, TypeScript, Tailwind CSS, and MediaPipe Hand Landmarker.

## Features

- **Air Gestures**:
  - **Two-Finger Pinch (Thumb + Index)**: Write smoothly on the active page (or sweep to erase with Eraser).
  - **Index Finger Pointing**: Hover over any sidebar tool, width button, pagination control, language button, or word suggestion to select it hands-free.
- **Pure Smooth Ink & Calligraphic Qalam**:
  - **Pen**: Quadratic Bezier spline smoothing with velocity-adaptive jitter filtering.
  - **Sharp Pen (Qalam)**: 45° angled calligraphic nib designed for **Urdu, Arabic, and Persian** writing.
  - **Marker** & **Eraser**.
  - **Width Slider** (`2px–36px`) and ink color swatches.
- **Multi-Page Pagination & Scroller**:
  - **New Page**, **Prev Page**, **Next Page**, clickable page number pills, and smooth **Page Scroller**.
- **Supported Languages (Strictly)**:
  - **English**, **Urdu (اردو)**, **Arabic (العربية)**, **Persian (فارسی)**, **Hindi (हिन्दी)**.
- **Word Suggestions & Text Conversion**:
  - Live language-aware word suggestions below the writing canvas, **Convert to Text**, and an editable RTL/LTR text editor.

## Commands

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
```
