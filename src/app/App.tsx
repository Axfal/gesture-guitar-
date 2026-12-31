import { StudioWorkspace } from '../features/studio/StudioWorkspace';
import { useAirStringsEngine } from '../hooks/useAirStringsEngine';

export function App() {
  const engine = useAirStringsEngine();

  return (
    <StudioWorkspace
      videoRef={engine.videoRef}
      liveSnapshotRef={engine.liveSnapshotRef}
      instrumentManager={engine.instrumentManager!}
      onStartCamera={() => void engine.startStudioSession()}
      onEnableAudio={() => void engine.initAudio()}
      onToggleMute={engine.toggleMute}
      onManualPluck={(stringId) => void engine.triggerManualPluck(stringId)}
    />
  );
}

export default App;
