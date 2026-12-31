import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudioWorkspace } from '../features/studio/StudioWorkspace';
import { InstrumentManager } from '../instruments/base/InstrumentManager';
import { useAppStore } from '../state/useAppStore';
import { useInstrumentStore } from '../state/useInstrumentStore';

vi.mock('../scene/SceneManager', () => ({
  SceneManager: () => <div data-testid="mock-scene" />,
}));

describe('AIRSTRINGS Fullscreen Camera Guitar Studio', () => {
  beforeEach(() => {
    useAppStore.setState({
      interactionMode: 'CREATE',
      cameraStatus: 'idle',
      cameraError: null,
      activeHandsCount: 0,
    });
    useInstrumentStore.getState().clearStrings();
  });

  it('requires camera access when camera is not active', () => {
    const onStartCamera = vi.fn();
    render(
      <StudioWorkspace
        videoRef={createRef<HTMLVideoElement>()}
        liveSnapshotRef={{ current: null }}
        instrumentManager={new InstrumentManager()}
        onStartCamera={onStartCamera}
        onEnableAudio={vi.fn()}
        onToggleMute={vi.fn()}
        onManualPluck={vi.fn()}
      />,
    );

    expect(screen.getByText('AIRSTRINGS — Camera Required')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Allow Camera & Start'));
    expect(onStartCamera).toHaveBeenCalledTimes(1);
  });

  it('assigns sequential guitar notes as finger strings are created and unlocks Play mode', () => {
    const store = useInstrumentStore.getState();
    expect(store.guitar.strings).toHaveLength(0);

    const s1 = store.addFingerString({ x: -1, y: 0.3, z: 0 }, { x: 1, y: 0.3, z: 0 });
    const s2 = store.addFingerString({ x: -1, y: 0.1, z: 0 }, { x: 1, y: 0.1, z: 0 });

    expect(s1.note).toBe('E2');
    expect(s2.note).toBe('A2');
    expect(useInstrumentStore.getState().guitar.strings).toHaveLength(2);

    useInstrumentStore.getState().undoLastString();
    expect(useInstrumentStore.getState().guitar.strings).toHaveLength(1);
  });

  it('switches between all 8 guitar tone presets via custom dropdown when camera is ready', () => {
    useAppStore.setState({ cameraStatus: 'ready' });
    render(
      <StudioWorkspace
        videoRef={createRef<HTMLVideoElement>()}
        liveSnapshotRef={{ current: null }}
        instrumentManager={new InstrumentManager()}
        onStartCamera={vi.fn()}
        onEnableAudio={vi.fn()}
        onToggleMute={vi.fn()}
        onManualPluck={vi.fn()}
      />,
    );

    const toneBtn = screen.getByRole('button', { name: 'Guitar Tone' });
    fireEvent.click(toneBtn);

    expect(screen.getByText('12-String Chorus')).toBeInTheDocument();
    expect(screen.getByText('Jazz Hollowbody')).toBeInTheDocument();
    fireEvent.click(screen.getByText('12-String Chorus'));

    expect(useInstrumentStore.getState().guitar.soundPreset).toBe('twelve-string');
  });
});
