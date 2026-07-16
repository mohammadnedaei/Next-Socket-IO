import {
  type Channel,
  type SimAction,
  type SimConfig,
  type ControlPatch,
  CHANNELS,
  SIM_ACTIONS,
  clampActionConfig,
  defaultSimConfig,
} from '@rt/contract';
import { Dataset, type Delta } from './dataset';

type EmitPatch = (channel: Channel, delta: Delta) => void;
type ConfigListener = (config: SimConfig) => void;

export class Simulator {
  private config: SimConfig = defaultSimConfig();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private listener?: ConfigListener;

  constructor(
    private readonly dataset: Dataset,
    private readonly emit: EmitPatch,
  ) {}

  onChange(listener: ConfigListener): void {
    this.listener = listener;
  }

  getConfig(): SimConfig {
    return structuredClone(this.config);
  }

  start(): void {
    for (const channel of CHANNELS) {
      for (const action of SIM_ACTIONS) this.schedule(channel, action);
    }
  }

  applyPatch(patch: ControlPatch): SimConfig {
    const current = this.config[patch.channel][patch.action];
    this.config[patch.channel][patch.action] = clampActionConfig({ ...current, ...patch.config });
    this.schedule(patch.channel, patch.action);
    this.listener?.(this.getConfig());
    return this.getConfig();
  }

  reset(): SimConfig {
    this.config = defaultSimConfig();
    for (const channel of CHANNELS) {
      for (const action of SIM_ACTIONS) this.schedule(channel, action);
    }
    this.listener?.(this.getConfig());
    return this.getConfig();
  }

  stopAll(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private key(channel: Channel, action: SimAction): string {
    return `${channel}:${action}`;
  }

  private clear(channel: Channel, action: SimAction): void {
    const key = this.key(channel, action);
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }

  private schedule(channel: Channel, action: SimAction): void {
    this.clear(channel, action);
    const config = this.config[channel][action];
    if (!config.enabled) return;

    const key = this.key(channel, action);
    const loop = () => {
      this.run(channel, action);
      const latest = this.config[channel][action];
      if (latest.enabled) {
        this.timers.set(key, setTimeout(loop, latest.intervalMs));
      } else {
        this.timers.delete(key);
      }
    };
    this.timers.set(key, setTimeout(loop, config.intervalMs));
  }

  private run(channel: Channel, action: SimAction): void {
    const config = this.config[channel][action];
    if (!config.enabled) return;

    let delta: Delta;
    if (action === 'update') {
      delta = { upserts: this.dataset.update(channel, config.batchSize), removed: [] };
    } else if (action === 'add') {
      delta = this.dataset.add(channel, config.batchSize);
    } else {
      delta = { upserts: [], removed: this.dataset.remove(channel, config.batchSize) };
    }

    if (delta.upserts.length > 0 || delta.removed.length > 0) {
      this.emit(channel, delta);
    }
  }
}
