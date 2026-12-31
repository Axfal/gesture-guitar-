import type { VirtualString } from '../../types';
import { clamp } from '../../utils/math3d';

export interface StringVibrationState {
  /** Fundamental mode amplitude */
  amplitude: number;
  /** Second harmonic amplitude (decays faster for realistic guitar shimmer) */
  harmonic2Amp: number;
  /** Third harmonic amplitude */
  harmonic3Amp: number;
  phase: number;
  frequency: number;
  /** Normalized pluck position along the string [0..1] */
  pluckT: number;
  pullDisplacement: number;
  lastPluckAt: number;
}

/**
 * Realistic multi-harmonic damped string waveguide & spring simulation.
 * Models fundamental + 2nd/3rd harmonics with pluck-position weighting,
 * natural differential decay, and smooth pull-to-release continuity.
 */
export class StringPhysicsEngine {
  private states = new Map<string, StringVibrationState>();

  public triggerPluck(
    stringId: string,
    intensity: number,
    frequency: number,
    timestamp: number,
    pluckT = 0.5,
  ): void {
    const prev = this.states.get(stringId);
    const pullBoost = prev ? Math.abs(prev.pullDisplacement) * 0.65 : 0;
    const baseAmp = clamp(intensity * 0.24 + pullBoost, 0.07, 0.32);
    const clampedT = clamp(pluckT, 0.1, 0.9);

    // Real guitar acoustics: plucking away from center excites stronger 2nd & 3rd harmonics
    const offCenter = Math.abs(clampedT - 0.5) * 2;
    this.states.set(stringId, {
      amplitude: baseAmp,
      harmonic2Amp: baseAmp * (0.22 + offCenter * 0.25),
      harmonic3Amp: baseAmp * (0.09 + offCenter * 0.14),
      phase: prev ? prev.phase : Math.PI * 0.5,
      // Lower notes swing visibly slower & wider; higher notes shimmer faster
      frequency: clamp(18 + Math.log2(Math.max(60, frequency) / 60) * 10, 18, 46),
      pluckT: clampedT,
      pullDisplacement: 0,
      lastPluckAt: timestamp,
    });
  }

  public setLivePull(stringId: string, displacement: number): void {
    const current = this.states.get(stringId) ?? {
      amplitude: 0,
      harmonic2Amp: 0,
      harmonic3Amp: 0,
      phase: 0,
      frequency: 26,
      pluckT: 0.5,
      pullDisplacement: 0,
      lastPluckAt: 0,
    };
    // Smoothly blend live finger pull to avoid frame-step jitter
    const target = clamp(displacement, -0.26, 0.26);
    const smoothedPull = current.pullDisplacement + (target - current.pullDisplacement) * 0.45;
    this.states.set(stringId, {
      ...current,
      pullDisplacement: smoothedPull,
    });
  }

  public clearLivePulls(activeIds: Set<string>): void {
    for (const [id, state] of this.states.entries()) {
      if (!activeIds.has(id) && state.pullDisplacement !== 0) {
        this.states.set(id, { ...state, pullDisplacement: 0 });
      }
    }
  }

  public step(dtSec: number, strings: VirtualString[]): void {
    const fundDamping = Math.exp(-2.15 * dtSec);
    const h2Damping = Math.exp(-4.8 * dtSec);
    const h3Damping = Math.exp(-7.2 * dtSec);

    for (const str of strings) {
      const state = this.states.get(str.id);
      if (!state) continue;

      const nextAmp = state.amplitude * fundDamping;
      const nextH2 = state.harmonic2Amp * h2Damping;
      const nextH3 = state.harmonic3Amp * h3Damping;
      const nextPhase = state.phase + state.frequency * dtSec;

      if (nextAmp < 0.001 && Math.abs(state.pullDisplacement) < 0.001) {
        this.states.delete(str.id);
      } else {
        this.states.set(str.id, {
          ...state,
          amplitude: nextAmp < 0.001 ? 0 : nextAmp,
          harmonic2Amp: nextH2 < 0.0005 ? 0 : nextH2,
          harmonic3Amp: nextH3 < 0.0005 ? 0 : nextH3,
          phase: nextPhase,
        });
      }
    }
  }

  public getState(stringId: string): StringVibrationState | undefined {
    return this.states.get(stringId);
  }

  public sampleDisplacementAt(stringId: string, t: number): number {
    const state = this.states.get(stringId);
    if (!state) return 0;

    const m1 = Math.sin(t * Math.PI) * state.amplitude * Math.sin(state.phase);
    const m2 = Math.sin(2 * t * Math.PI) * state.harmonic2Amp * Math.sin(state.phase * 2.0);
    const m3 = Math.sin(3 * t * Math.PI) * state.harmonic3Amp * Math.sin(state.phase * 3.0);

    // Triangular-smoothed finger pull profile centered near pluckT
    const pullShape = Math.sin(t * Math.PI);
    const pull = state.pullDisplacement * pullShape;

    return m1 + m2 + m3 + pull;
  }

  public reset(): void {
    this.states.clear();
  }
}
