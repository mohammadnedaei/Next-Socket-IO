import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Channel, Row } from '@rt/contract';

export type FlashDir = 1 | -1 | 0;

export interface FlashInfo {
  seq: number;
  changed: Record<string, FlashDir>;
  count: number;
  rowDir?: 'up' | 'down';
  isNew?: boolean;
}

export type Live<T> = T & { __rev: number; __flash?: FlashInfo };
export type LiveRow = Live<Row>;

export interface ChannelState {
  rows: LiveRow[];
  version: number;
}

export type ChannelStoreApi = StoreApi<ChannelState>;

export interface ChannelStore {
  api: ChannelStoreApi;
  applySnapshot(rows: Row[]): void;
  applyPatch(upserts: Row[], removed: string[]): void;
  reset(): void;
}

const WATCHED_FIELDS: Record<Channel, readonly string[]> = {
  trades: ['price', 'quantity', 'value', 'side'],
  orders: ['price', 'quantity', 'filled', 'status'],
  prices: ['last', 'change', 'changePercent', 'bid', 'ask', 'high', 'low', 'volume', 'count', 'value'],
};

export function createChannelStore(channel: Channel): ChannelStore {
  const watched = WATCHED_FIELDS[channel];
  const byId = new Map<string, LiveRow>();
  let rev = 0;
  let seq = 0;

  const api = createStore<ChannelState>(() => ({ rows: [], version: 0 }));

  function commit(): void {

    api.setState({ rows: [...byId.values()], version: seq });
  }

  function applySnapshot(rows: Row[]): void {
    byId.clear();
    seq += 1;
    for (const row of rows) {
      rev += 1;
      byId.set(row.id, { ...(row as LiveRow), __rev: rev, __flash: undefined });
    }
    commit();
  }

  function applyPatch(upserts: Row[], removed: string[]): void {
    seq += 1;
    for (const id of removed) byId.delete(id);

    for (const next of upserts) {
      const prev = byId.get(next.id);
      rev += 1;

      if (!prev) {
        byId.set(next.id, {
          ...(next as LiveRow),
          __rev: rev,
          __flash: { seq, changed: {}, count: 0, isNew: true },
        });
        continue;
      }

      const changed: Record<string, FlashDir> = {};
      let count = 0;
      let up = 0;
      let down = 0;
      for (const field of watched) {
        const a = (prev as unknown as Record<string, unknown>)[field];
        const b = (next as unknown as Record<string, unknown>)[field];
        if (a === b) continue;
        count += 1;
        const dir: FlashDir = typeof a === 'number' && typeof b === 'number' ? (b > a ? 1 : -1) : 0;
        changed[field] = dir;
        if (dir === 1) up += 1;
        else if (dir === -1) down += 1;
      }

      const rowDir =
        count > 2 && down === 0 && up > 0
          ? 'up'
          : count > 2 && up === 0 && down > 0
            ? 'down'
            : undefined;

      byId.set(next.id, {
        ...(next as LiveRow),
        __rev: rev,
        __flash: count > 0 ? { seq, changed, count, rowDir } : undefined,
      });
    }

    commit();
  }

  function reset(): void {
    byId.clear();
    rev = 0;
    seq = 0;
    api.setState({ rows: [], version: 0 });
  }

  return { api, applySnapshot, applyPatch, reset };
}
