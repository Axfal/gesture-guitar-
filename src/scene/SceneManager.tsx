import { Canvas } from '@react-three/fiber';
import { type MutableRefObject } from 'react';
import type { InstrumentManager } from '../instruments/base/InstrumentManager';
import { StringRenderer } from '../instruments/strings/StringRenderer';
import { useInstrumentStore } from '../state/useInstrumentStore';
import type { GestureFrameSnapshot } from '../types';
import { AR_CAMERA_FOV_DEG, AR_CAMERA_Z } from '../utils/math3d';
import { HandVisualizer3D } from './HandVisualizer3D';
import { InteractionSpace } from './InteractionSpace';
import { Lighting } from './Lighting';

interface SceneManagerProps {
  liveSnapshotRef: MutableRefObject<GestureFrameSnapshot | null>;
  instrumentManager: InstrumentManager;
  onManualPluck: (stringId: string) => void;
}

export function SceneManager({
  liveSnapshotRef,
  instrumentManager,
  onManualPluck,
}: SceneManagerProps) {
  const guitar = useInstrumentStore((s) => s.guitar);

  return (
    <Canvas
      camera={{ position: [0, 0, AR_CAMERA_Z], fov: AR_CAMERA_FOV_DEG }}
      gl={{ alpha: true, antialias: true }}
      className="h-full w-full"
    >
      <Lighting />
      <InteractionSpace />
      <StringRenderer
        config={guitar}
        physics={instrumentManager.guitarPlugin.physics}
        onPluckString={onManualPluck}
      />
      <HandVisualizer3D snapshotRef={liveSnapshotRef} />
    </Canvas>
  );
}
