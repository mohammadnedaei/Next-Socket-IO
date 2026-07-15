import type { Channel } from './channels';

export type SimAction = 'update' | 'add' | 'remove';

export const SIM_ACTIONS: readonly SimAction[] = ['update', 'add', 'remove'] as const;

export const SIM_ACTION_LABELS: Record<SimAction, string> = {
  update: 'به‌روزرسانی',
  add: 'افزودن',
  remove: 'حذف',
};

export interface ActionConfig {

  enabled: boolean;

  intervalMs: number;

  batchSize: number;
}

export type ChannelConfig = Record<SimAction, ActionConfig>;
export type SimConfig = Record<Channel, ChannelConfig>;

export interface ControlPatch {
  channel: Channel;
  action: SimAction;
  config: Partial<ActionConfig>;
}

export interface SimStats {
  connections: number;
  controlConnections: number;
  rows: Record<Channel, number>;
  emittedPatches: number;
  emittedRows: number;
}

const action = (overrides: Partial<ActionConfig> = {}): ActionConfig => ({
  enabled: false,
  intervalMs: 1000,
  batchSize: 5,
  ...overrides,
});

export function defaultChannelConfig(): ChannelConfig {
  return {
    update: action({ intervalMs: 600, batchSize: 8 }),
    add: action({ intervalMs: 1200, batchSize: 1 }),
    remove: action({ intervalMs: 3500, batchSize: 1 }),
  };
}

export function defaultSimConfig(): SimConfig {
  return {
    trades: defaultChannelConfig(),
    orders: defaultChannelConfig(),
    prices: defaultChannelConfig(),
  };
}

export const SIM_LIMITS = {
  intervalMs: { min: 50, max: 10_000 },
  batchSize: { min: 1, max: 500 },
  maxRowsPerChannel: 5_000,
} as const;

export const MIN_ROWS: Record<Channel, number> = {
  trades: 6,
  orders: 6,
  prices: 8,
};

export const MAX_ROWS: Record<Channel, number> = {
  trades: 2000,
  orders: 2000,
  prices: 200,
};

export function clampActionConfig(config: ActionConfig): ActionConfig {
  const { intervalMs, batchSize } = SIM_LIMITS;
  return {
    enabled: Boolean(config.enabled),
    intervalMs: Math.min(intervalMs.max, Math.max(intervalMs.min, Math.round(config.intervalMs))),
    batchSize: Math.min(batchSize.max, Math.max(batchSize.min, Math.round(config.batchSize))),
  };
}
