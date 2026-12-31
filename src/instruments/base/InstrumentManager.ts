import type {
  AnyInstrumentConfig,
  GestureFrameSnapshot,
  InstrumentCategory,
} from '../../types';
import type { InstrumentInteractionContext, VirtualInstrumentPlugin } from './Instrument';
import { StringInstrumentPlugin } from '../strings/StringInstrument';

export class InstrumentManager {
  public readonly guitarPlugin = new StringInstrumentPlugin('guitar');
  private registry = new Map<InstrumentCategory, VirtualInstrumentPlugin<never>>();

  constructor() {
    this.register(this.guitarPlugin);
  }

  public register<T extends AnyInstrumentConfig>(plugin: VirtualInstrumentPlugin<T>): void {
    this.registry.set(plugin.category, plugin as VirtualInstrumentPlugin<never>);
  }

  public getPlugin(category: InstrumentCategory): VirtualInstrumentPlugin | undefined {
    return this.registry.get(category) as VirtualInstrumentPlugin | undefined;
  }

  public processAll(
    instruments: AnyInstrumentConfig[],
    snapshot: GestureFrameSnapshot,
    ctx: InstrumentInteractionContext,
  ): void {
    for (const inst of instruments) {
      const plugin = this.getPlugin(inst.category);
      plugin?.processGestures(inst, snapshot, ctx);
    }
  }

  public stepAllPhysics(dtSec: number, instruments: AnyInstrumentConfig[]): void {
    for (const inst of instruments) {
      const plugin = this.getPlugin(inst.category);
      plugin?.stepPhysics(dtSec, inst);
    }
  }

  public resetAll(): void {
    for (const plugin of this.registry.values()) {
      plugin.reset();
    }
  }
}
