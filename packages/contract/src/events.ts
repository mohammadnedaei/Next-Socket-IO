import type { Channel } from './channels';
import type { ChannelRow, Row, Side, SymbolMeta } from './models';
import type { SimConfig, SimStats, ControlPatch } from './sim';

export type Ack<T> = { ok: true; data: T } | { ok: false; error: string };

export interface Snapshot<C extends Channel = Channel> {
  channel: C;
  seq: number;
  rows: ChannelRow[C][];
}

export interface ChannelPatch<C extends Channel = Channel> {
  channel: C;
  seq: number;
  upserts: ChannelRow[C][];
  removed: string[];
}

export interface NewTradeDraft {
  symbol: string;
  side: Side;
  price: number;
  quantity: number;
}

export interface NewOrderDraft {
  symbol: string;
  side: Side;
  price: number;
  quantity: number;
}

export interface NewPriceDraft {
  symbol: string;
  last: number;
}

export type AddRecordInput =
  | { channel: 'trades'; draft: NewTradeDraft }
  | { channel: 'orders'; draft: NewOrderDraft }
  | { channel: 'prices'; draft: NewPriceDraft };

export const EVENTS = {
  subscribe: 'channel:subscribe',
  unsubscribe: 'channel:unsubscribe',
  snapshot: 'channel:snapshot',
  patch: 'channel:patch',
  addRecord: 'record:add',
  symbols: 'symbols:list',
} as const;

export interface ServerToClientEvents {
  'channel:snapshot': (payload: Snapshot) => void;
  'channel:patch': (payload: ChannelPatch) => void;
}

export interface ClientToServerEvents {
  'channel:subscribe': (channel: Channel, ack: (res: Ack<Snapshot>) => void) => void;
  'channel:unsubscribe': (channel: Channel) => void;
  'record:add': (input: AddRecordInput, ack: (res: Ack<Row>) => void) => void;
  'symbols:list': (ack: (symbols: SymbolMeta[]) => void) => void;
}

export interface InterServerEvents {
  ping: () => void;
}

export interface SocketData {
  channels: Set<Channel>;
}

export const CONTROL_NAMESPACE = '/control';

export const CONTROL_EVENTS = {
  get: 'control:get',
  set: 'control:set',
  reset: 'control:reset',
  config: 'control:config',
  stats: 'control:stats',
  activity: 'control:activity',
} as const;

export interface SocketActivity {
  type: 'connect' | 'disconnect' | 'subscribe' | 'unsubscribe';
  id: string;
  channel?: Channel;
  clients: number;
  at: number;
}

export interface ControlServerToClientEvents {
  'control:config': (config: SimConfig) => void;
  'control:stats': (stats: SimStats) => void;
  'control:activity': (event: SocketActivity) => void;
}

export interface ControlClientToServerEvents {
  'control:get': (ack: (config: SimConfig) => void) => void;
  'control:set': (patch: ControlPatch, ack: (config: SimConfig) => void) => void;
  'control:reset': (ack: (config: SimConfig) => void) => void;
}
