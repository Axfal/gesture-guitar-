import { create } from 'zustand';
import type { GestureFrameSnapshot, HandPose, PinchState } from '../types';

const idlePinch = (handedness: 'Left' | 'Right'): PinchState => ({
  handedness,
  phase: 'idle',
  isPinching: false,
  distance: 1,
  normalizedDistance: 2,
  strength: 0,
  durationMs: 0,
  position: { x: 0, y: 0, z: 0 },
  startPosition: null,
});

const EMPTY_SNAPSHOT: GestureFrameSnapshot = {
  hands: [],
  pinches: {
    Left: idlePinch('Left'),
    Right: idlePinch('Right'),
  },
  poses: {
    Left: 'unknown',
    Right: 'unknown',
  },
  activeGestures: [],
  timestamp: 0,
};

interface GestureStoreState {
  snapshot: GestureFrameSnapshot;
  lastUpdatedAt: number;
  setSnapshot: (snapshot: GestureFrameSnapshot) => void;
  resetGestures: () => void;
}

export const useGestureStore = create<GestureStoreState>((set) => ({
  snapshot: EMPTY_SNAPSHOT,
  lastUpdatedAt: 0,
  setSnapshot: (snapshot) => set({ snapshot, lastUpdatedAt: snapshot.timestamp }),
  resetGestures: () => set({ snapshot: EMPTY_SNAPSHOT, lastUpdatedAt: 0 }),
}));

export type { HandPose };
