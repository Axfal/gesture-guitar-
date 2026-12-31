import type {
  GestureFrameSnapshot,
  GuitarSoundPreset,
  StringInstrumentConfig,
  Vec3,
  VirtualString,
} from '../../types';
import { lerpVec3 } from '../../utils/math3d';
import {
  GUITAR_TUNINGS,
  buildParallelStrings,
  noteToFrequency,
  shiftFrequency,
} from '../../utils/musicTheory';
import { PluckDetector } from '../../vision/gestures/PluckDetector';
import type { InstrumentInteractionContext, VirtualInstrumentPlugin } from '../base/Instrument';
import { StringPhysicsEngine } from './StringPhysics';

export function createDefaultGuitarInstrument(id = 'inst-guitar-1'): StringInstrumentConfig {
  const position: Vec3 = { x: 0, y: 0.05, z: 0 };
  const tuning = GUITAR_TUNINGS.standard;
  return {
    id,
    name: 'Air Acoustic Guitar',
    category: 'guitar',
    soundPreset: 'acoustic',
    tuningPreset: tuning.id,
    stringSpacing: 0.16,
    volume: 0.85,
    pluckSensitivity: 0.8,
    pitchShiftSemitones: 0,
    position,
    strings: buildParallelStrings({
      count: 6,
      tuning,
      spacing: 0.16,
      soundPreset: 'acoustic',
      center: position,
    }),
  };
}

export function createCustomVirtualString(options: {
  startAnchor: Vec3;
  endAnchor: Vec3;
  note?: string;
  octave?: number;
  soundPreset?: GuitarSoundPreset;
  color?: string;
}): VirtualString {
  const note = options.note ?? 'E';
  const octave = options.octave ?? 3;
  const freq = noteToFrequency(note, octave);
  return {
    id: `str-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: `${note}${octave}`,
    startAnchor: { ...options.startAnchor },
    endAnchor: { ...options.endAnchor },
    note: `${note}${octave}`,
    frequency: freq,
    octave,
    tuningCents: 0,
    volume: 0.85,
    soundPreset: options.soundPreset ?? 'acoustic',
    pluckSensitivity: 0.8,
    thickness: 0.018,
    color: options.color ?? '#0f172a',
  };
}

export class StringInstrumentPlugin implements VirtualInstrumentPlugin<StringInstrumentConfig> {
  public readonly category: 'guitar' | 'bass';
  private pluckDetector = new PluckDetector();
  public readonly physics = new StringPhysicsEngine();
  private activePulls: Record<string, { point: Vec3; displacement: number }> = {};

  constructor(category: 'guitar' | 'bass' = 'guitar') {
    this.category = category;
  }

  public processGestures(
    config: StringInstrumentConfig,
    snapshot: GestureFrameSnapshot,
    ctx: InstrumentInteractionContext,
  ): void {
    const effectiveSens = config.pluckSensitivity * ctx.sensitivityMultiplier;
    const { events, activePulls } = this.pluckDetector.evaluate(
      snapshot.hands,
      config.id,
      config.strings,
      effectiveSens,
      ctx.timestamp,
    );

    this.activePulls = activePulls;
    const pulledIds = new Set(Object.keys(activePulls));
    for (const [strId, pull] of Object.entries(activePulls)) {
      this.physics.setLivePull(strId, pull.displacement);
    }
    this.physics.clearLivePulls(pulledIds);

    for (const event of events) {
      const target = config.strings.find((s) => s.id === event.stringId);
      if (!target) continue;

      const pitchedFreq = shiftFrequency(
        target.frequency,
        config.pitchShiftSemitones,
        target.tuningCents,
      );
      const velocity = Math.min(1, event.intensity * target.pluckSensitivity);
      const mid = lerpVec3(target.startAnchor, target.endAnchor, 0.5);
      const pan = Math.max(-0.85, Math.min(0.85, mid.x / 2));
      const span = Math.hypot(
        target.endAnchor.x - target.startAnchor.x,
        target.endAnchor.y - target.startAnchor.y,
      );
      const pluckT =
        span > 0.01
          ? Math.hypot(
              event.contactPoint.x - target.startAnchor.x,
              event.contactPoint.y - target.startAnchor.y,
            ) / span
          : 0.5;

      this.physics.triggerPluck(target.id, velocity, pitchedFreq, ctx.timestamp, pluckT);

      ctx.audio.playStringNote({
        instrumentId: config.id,
        note: target.note,
        frequency: pitchedFreq,
        velocity,
        preset: target.soundPreset ?? config.soundPreset,
        pan,
        volume: config.volume * target.volume,
      });

      ctx.onTrigger({
        instrumentId: config.id,
        targetId: target.id,
        note: target.note,
        frequency: pitchedFreq,
        velocity,
        timestamp: ctx.timestamp,
      });
    }
  }

  public triggerManualPluck(
    config: StringInstrumentConfig,
    stringId: string,
    velocity: number,
    ctx: InstrumentInteractionContext,
  ): void {
    const target = config.strings.find((s) => s.id === stringId);
    if (!target) return;

    const pitchedFreq = shiftFrequency(
      target.frequency,
      config.pitchShiftSemitones,
      target.tuningCents,
    );
    this.physics.triggerPluck(target.id, velocity, pitchedFreq, ctx.timestamp);

    ctx.audio.playStringNote({
      instrumentId: config.id,
      note: target.note,
      frequency: pitchedFreq,
      velocity,
      preset: target.soundPreset ?? config.soundPreset,
      volume: config.volume * target.volume,
    });

    ctx.onTrigger({
      instrumentId: config.id,
      targetId: target.id,
      note: target.note,
      frequency: pitchedFreq,
      velocity,
      timestamp: ctx.timestamp,
    });
  }

  public stepPhysics(dtSec: number, config: StringInstrumentConfig): void {
    this.physics.step(dtSec, config.strings);
  }

  public getActivePulls(): Record<string, { point: Vec3; displacement: number }> {
    return this.activePulls;
  }

  public reset(): void {
    this.pluckDetector.reset();
    this.physics.reset();
    this.activePulls = {};
  }
}
