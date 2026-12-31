import { type MutableRefObject, type RefObject, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronUp,
  Music,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GUITAR_PRESETS } from '../../audio/synthesizers/GuitarSynth';
import type { InstrumentManager } from '../../instruments/base/InstrumentManager';
import { SceneManager } from '../../scene/SceneManager';
import { useAppStore } from '../../state/useAppStore';
import { useAudioStore } from '../../state/useAudioStore';
import { useInstrumentStore } from '../../state/useInstrumentStore';
import type { GestureFrameSnapshot } from '../../types';

interface StudioWorkspaceProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  liveSnapshotRef: MutableRefObject<GestureFrameSnapshot | null>;
  instrumentManager: InstrumentManager;
  onStartCamera: () => void;
  onEnableAudio: () => void;
  onToggleMute: () => void;
  onManualPluck: (stringId: string) => void;
}

export function StudioWorkspace({
  videoRef,
  liveSnapshotRef,
  instrumentManager,
  onStartCamera,
  onEnableAudio,
  onToggleMute,
  onManualPluck,
}: StudioWorkspaceProps) {
  const [toneMenuOpen, setToneMenuOpen] = useState(false);
  const toneDropdownRef = useRef<HTMLDivElement | null>(null);

  const interactionMode = useAppStore((s) => s.interactionMode);
  const setInteractionMode = useAppStore((s) => s.setInteractionMode);
  const cameraStatus = useAppStore((s) => s.cameraStatus);
  const cameraError = useAppStore((s) => s.cameraError);
  const activeHandsCount = useAppStore((s) => s.activeHandsCount);
  const lastTriggerSummary = useAppStore((s) => s.lastTriggerSummary);

  const guitar = useInstrumentStore((s) => s.guitar);
  const undoLastString = useInstrumentStore((s) => s.undoLastString);
  const clearStrings = useInstrumentStore((s) => s.clearStrings);
  const setSoundPreset = useInstrumentStore((s) => s.setSoundPreset);

  const audioStatus = useAudioStore((s) => s.status);

  const isCameraReady = cameraStatus === 'ready';
  const isRequesting =
    cameraStatus === 'requesting-permission' || cameraStatus === 'initializing';
  const isError = cameraStatus === 'camera-error';
  const stringCount = guitar.strings.length;
  const needsAudioUnlock = isCameraReady && !audioStatus.initialized;

  const activePreset =
    GUITAR_PRESETS.find((p) => p.id === guitar.soundPreset) ?? GUITAR_PRESETS[0];

  useEffect(() => {
    if (!toneMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (toneDropdownRef.current && !toneDropdownRef.current.contains(e.target as Node)) {
        setToneMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToneMenuOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [toneMenuOpen]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-slate-100 text-slate-900">
      <video
        ref={videoRef}
        playsInline
        muted
        className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
      />

      {isCameraReady && (
        <div className="pointer-events-auto absolute inset-0 z-10">
          <SceneManager
            liveSnapshotRef={liveSnapshotRef}
            instrumentManager={instrumentManager}
            onManualPluck={onManualPluck}
          />
        </div>
      )}

      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onEnableAudio}
          className="absolute top-[max(4rem,calc(env(safe-area-inset-top)+3.25rem))] left-1/2 z-30 -translate-x-1/2 animate-pulse whitespace-nowrap rounded-full border border-amber-300 bg-amber-100/95 px-4 py-1.5 text-[11px] font-semibold text-amber-900 shadow-lg backdrop-blur-md transition hover:bg-amber-200 sm:text-xs"
        >
          Tap here to unlock Guitar Sound
        </button>
      )}

      {/* Responsive Top Status Pill */}
      {isCameraReady && (
        <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-20 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-1.5 text-[11px] text-slate-800 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:rounded-full sm:px-4 sm:text-xs">
          <span
            className={`h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5 ${
              activeHandsCount > 0 ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="truncate font-medium">
            {interactionMode === 'CREATE'
              ? stringCount === 0
                ? 'Pinch thumb & index, drag, release to create string'
                : `${stringCount} string${stringCount > 1 ? 's' : ''} • Swing to play or pinch to add`
              : lastTriggerSummary}
          </span>
        </div>
      )}

      {/* Mobile Left-Side Vertical Quick-Action Rail (Undo, Clear, Mute) */}
      {isCameraReady && (
        <div className="absolute top-1/2 left-[max(0.625rem,env(safe-area-inset-left))] z-20 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/92 p-1.5 text-slate-700 shadow-xl shadow-slate-900/12 backdrop-blur-xl sm:hidden">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={audioStatus.muted ? 'Unmute' : 'Mute'}
            title={audioStatus.muted ? 'Unmute' : 'Mute'}
            className={`rounded-xl p-2 transition ${
              audioStatus.muted
                ? 'bg-rose-50 text-rose-600'
                : 'bg-slate-50 text-indigo-600 hover:bg-slate-100'
            }`}
          >
            {audioStatus.muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {stringCount > 0 && (
            <>
              <div className="h-px w-5 bg-slate-200" />
              <button
                type="button"
                onClick={undoLastString}
                title="Undo last string"
                aria-label="Undo last string"
                className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStrings();
                  setInteractionMode('CREATE');
                }}
                title="Clear all strings"
                aria-label="Clear all strings"
                className="rounded-xl p-2 text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Responsive Bottom Dock: Ultra-compact on Mobile, Full Single-Row on Tablet/Desktop */}
      {isCameraReady && (
        <div className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-20 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-nowrap items-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-200/90 bg-white/92 p-1.5 text-[11px] text-slate-800 shadow-2xl shadow-slate-900/12 backdrop-blur-xl sm:gap-2 sm:px-2.5 sm:py-2 sm:text-xs">
          <div className="flex flex-nowrap items-center gap-1 rounded-xl bg-slate-100 p-0.5 sm:p-1">
            <button
              type="button"
              onClick={() => setInteractionMode('CREATE')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold transition sm:px-3.5 ${
                interactionMode === 'CREATE'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Create</span>
              <span className="hidden sm:inline">Create Strings</span>
            </button>

            <button
              type="button"
              disabled={stringCount === 0}
              onClick={() => setInteractionMode('PLAY')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 font-semibold transition sm:px-4 ${
                interactionMode === 'PLAY'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/80 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40'
              }`}
            >
              <Play className="h-3.5 w-3.5 shrink-0" />
              <span>Play</span>
            </button>
          </div>

          {/* Desktop/Tablet Undo & Clear (hidden on mobile; moved to left vertical rail) */}
          {stringCount > 0 && (
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <div className="mr-1 h-5 w-px shrink-0 bg-slate-200" />
              <button
                type="button"
                onClick={undoLastString}
                title="Undo last string"
                aria-label="Undo last string"
                className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStrings();
                  setInteractionMode('CREATE');
                }}
                title="Clear all strings"
                aria-label="Clear all strings"
                className="rounded-lg p-2 text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="h-5 w-px shrink-0 bg-slate-200" />

          {/* Custom Upward Guitar Tone Dropdown */}
          <div ref={toneDropdownRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Guitar Tone"
              aria-expanded={toneMenuOpen}
              onClick={() => setToneMenuOpen((open) => !open)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-white sm:gap-2 sm:px-3"
            >
              <Music className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: activePreset.dotColor }}
              />
              <span className="hidden max-w-[78px] truncate min-[400px]:inline sm:max-w-none">
                {activePreset.label}
              </span>
              <ChevronUp
                className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
                  toneMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {toneMenuOpen && (
              <div
                role="listbox"
                aria-label="Guitar Presets"
                className="absolute right-0 bottom-full z-40 mb-2.5 max-h-[55dvh] w-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:w-64"
              >
                <div className="px-2.5 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Select Guitar Tone
                </div>
                <div className="mt-0.5 space-y-0.5">
                  {GUITAR_PRESETS.map((preset) => {
                    const selected = preset.id === guitar.soundPreset;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setSoundPreset(preset.id);
                          setToneMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                          selected
                            ? 'bg-indigo-50 text-indigo-950'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: preset.dotColor }}
                          />
                          <div>
                            <div className="text-xs font-semibold leading-tight">
                              {preset.label}
                            </div>
                            <div className="text-[10px] text-slate-500">{preset.subtitle}</div>
                          </div>
                        </div>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Desktop/Tablet Mute Button (hidden on mobile; moved to left vertical rail) */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={audioStatus.muted ? 'Unmute' : 'Mute'}
            title={audioStatus.muted ? 'Unmute' : 'Mute'}
            className={`hidden shrink-0 rounded-xl border p-2 transition sm:block ${
              audioStatus.muted
                ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                : 'border-slate-200 bg-slate-50 text-indigo-600 hover:bg-slate-100'
            }`}
          >
            {audioStatus.muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        </div>
      )}

      {/* Responsive Light-Theme Camera Permission Alert Dialog */}
      {!isCameraReady && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="camera-dialog-title"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-md sm:p-6"
        >
          <div className="w-full max-w-[calc(100vw-2rem)] rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-2xl shadow-slate-900/15 sm:max-w-md sm:p-7">
            <div
              className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14 ${
                isError
                  ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200'
                  : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200'
              }`}
            >
              {isError ? (
                <AlertCircle className="h-6 w-6 sm:h-7 sm:w-7" />
              ) : (
                <Camera className="h-6 w-6 sm:h-7 sm:w-7" />
              )}
            </div>

            <span
              className={`inline-block rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                isError
                  ? 'bg-rose-100 text-rose-700'
                  : isRequesting
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {isError
                ? 'Permission Required'
                : isRequesting
                  ? 'Connecting Camera...'
                  : 'Camera & Audio Setup'}
            </span>

            <h1
              id="camera-dialog-title"
              className="mt-3 text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
            >
              AIRSTRINGS — Camera Required
            </h1>

            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {cameraError
                ? cameraError
                : isRequesting
                  ? 'Starting your webcam and loading AI hand tracking locally. Please approve the browser prompt if shown.'
                  : 'AIRSTRINGS uses your webcam to track your hands in real time so you can create virtual guitar strings and play music in the air.'}
            </p>

            <button
              type="button"
              disabled={isRequesting}
              onClick={onStartCamera}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-semibold text-white shadow-md transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:mt-6"
            >
              <Camera className="h-4 w-4" />
              <span>
                {isRequesting
                  ? 'Waiting for Camera...'
                  : isError
                    ? 'Retry Camera & Audio'
                    : 'Allow Camera & Start'}
              </span>
            </button>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>100% local in-browser processing — video never leaves your device.</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
