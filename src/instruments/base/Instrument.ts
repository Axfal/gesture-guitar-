import type { AudioEngine } from '../../audio/AudioEngine';
import type {
  AnyInstrumentConfig,
  GestureFrameSnapshot,
  InstrumentCategory,
  InstrumentRuntimeTrigger,
  Vec3,
} from '../../types';

export interface InstrumentInteractionContext {
  audio: AudioEngine;
  sensitivityMultiplier: number;
  timestamp: number;
  onTrigger: (trigger: InstrumentRuntimeTrigger) => void;
}

export interface VirtualInstrumentPlugin<TConfig extends AnyInstrumentConfig = AnyInstrumentConfig> {
  readonly category: InstrumentCategory;
  processGestures(
    config: TConfig,
    snapshot: GestureFrameSnapshot,
    ctx: InstrumentInteractionContext,
  ): void;
  stepPhysics(dtSec: number, config: TConfig): void;
  getActivePulls?(): Record<string, { point: Vec3; displacement: number }>;
  reset(): void;
}
