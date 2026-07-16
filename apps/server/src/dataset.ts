import { randomUUID } from 'node:crypto';
import {
  type Channel,
  type Order,
  type OrderStatus,
  type PriceQuote,
  type Side,
  type Trade,
  type AddRecordInput,
  type Row,
  MAX_ROWS,
  MIN_ROWS,
} from '@rt/contract';
import { SYMBOLS, symbolBase, symbolName } from './symbols';
import { jitter, pick, randInt, randFloat, roundTo, sample } from './random';

const SIDES: readonly Side[] = ['buy', 'sell'];

const round2 = (n: number) => Math.round(n * 100) / 100;
const positive = (n: number) => Math.max(1, n);

function tickSize(price: number): number {
  if (price >= 50_000) return 100;
  if (price >= 10_000) return 50;
  if (price >= 1_000) return 10;
  return 5;
}

function seedPrice(symbol: string, name: string, base: number): PriceQuote {
  const step = tickSize(base);
  const close = positive(roundTo(base * (1 + jitter(0.04)), step));
  const last = positive(roundTo(close * (1 + jitter(0.025)), step));
  const open = positive(roundTo(close * (1 + jitter(0.015)), step));
  const high = Math.max(open, last, close);
  const low = Math.min(open, last, close);
  const change = last - close;
  const volume = randInt(200_000, 60_000_000);
  const spread = Math.max(step, roundTo(last * 0.002, step));
  return {
    id: symbol,
    symbol,
    name,
    last,
    close,
    open,
    change,
    changePercent: round2(close ? (change / close) * 100 : 0),
    bid: positive(last - spread),
    ask: last + spread,
    high,
    low,
    volume,
    count: randInt(50, 6_000),
    value: last * volume,
    time: Date.now(),
  };
}

function newTrade(): Trade {
  const meta = pick(SYMBOLS);
  const step = tickSize(meta.base);
  const price = positive(roundTo(meta.base * (1 + jitter(0.03)), step));
  const quantity = randInt(100, 500_000);
  return {
    id: randomUUID(),
    symbol: meta.symbol,
    name: meta.name,
    side: pick(SIDES),
    price,
    quantity,
    value: price * quantity,
    time: Date.now(),
  };
}

function newOrder(): Order {
  const meta = pick(SYMBOLS);
  const step = tickSize(meta.base);
  const price = positive(roundTo(meta.base * (1 + jitter(0.03)), step));
  const quantity = randInt(100, 300_000);
  const filled = Math.random() < 0.3 ? randInt(0, quantity) : 0;
  return {
    id: randomUUID(),
    symbol: meta.symbol,
    name: meta.name,
    side: pick(SIDES),
    price,
    quantity,
    filled,
    status: orderStatus(filled, quantity),
    time: Date.now(),
  };
}

function orderStatus(filled: number, quantity: number): OrderStatus {
  if (filled <= 0) return 'open';
  if (filled >= quantity) return 'filled';
  return 'partial';
}

function bumpPrice(q: PriceQuote): PriceQuote {
  const step = tickSize(q.close || q.last);
  const last = positive(roundTo(q.last * (1 + jitter(0.012)), step));
  const change = last - q.close;
  const addVol = randInt(1_000, 250_000);
  const spread = Math.max(step, roundTo(last * 0.002, step));
  return {
    ...q,
    last,
    change,
    changePercent: round2(q.close ? (change / q.close) * 100 : 0),
    high: Math.max(q.high, last),
    low: Math.min(q.low, last),
    bid: positive(last - spread),
    ask: last + spread,
    volume: q.volume + addVol,
    count: q.count + randInt(1, 50),
    value: q.value + last * addVol,
    time: Date.now(),
  };
}

function bumpTrade(t: Trade): Trade {
  const step = tickSize(t.price);
  const price = positive(roundTo(t.price * (1 + jitter(0.006)), step));
  const quantity = positive(Math.round(t.quantity * (1 + jitter(0.05))));
  return { ...t, price, quantity, value: price * quantity, time: Date.now() };
}

function bumpOrder(o: Order): Order {
  if (o.status === 'filled' || o.status === 'canceled') {
    if (Math.random() < 0.12) {
      return { ...newOrder(), id: o.id, filled: 0, status: 'open', time: Date.now() };
    }
    return o;
  }
  if (Math.random() < 0.06) {
    return { ...o, status: 'canceled', time: Date.now() };
  }
  const remaining = o.quantity - o.filled;
  const step = Math.max(1, Math.round(remaining * randFloat(0.15, 0.7)));
  const filled = Math.min(o.quantity, o.filled + step);
  return { ...o, filled, status: orderStatus(filled, o.quantity), time: Date.now() };
}

interface Maps {
  trades: Map<string, Trade>;
  orders: Map<string, Order>;
  prices: Map<string, PriceQuote>;
}

export interface Delta {
  upserts: Row[];
  removed: string[];
}

export class Dataset {
  private readonly data: Maps = { trades: new Map(), orders: new Map(), prices: new Map() };
  private readonly seq: Record<Channel, number> = { trades: 0, orders: 0, prices: 0 };
  private synthCounter = 0;

  constructor() {
    this.seed();
  }

  private seed(): void {
    for (const meta of SYMBOLS) {
      const q = seedPrice(meta.symbol, meta.name, meta.base);
      this.data.prices.set(q.id, q);
    }
    for (let i = 0; i < 60; i += 1) {
      const t = newTrade();
      this.data.trades.set(t.id, t);
    }
    for (let i = 0; i < 60; i += 1) {
      const o = newOrder();
      this.data.orders.set(o.id, o);
    }
  }

  nextSeq(channel: Channel): number {
    this.seq[channel] += 1;
    return this.seq[channel];
  }

  currentSeq(channel: Channel): number {
    return this.seq[channel];
  }

  rows(channel: Channel): Row[] {
    return [...this.data[channel].values()];
  }

  counts(): Record<Channel, number> {
    return {
      trades: this.data.trades.size,
      orders: this.data.orders.size,
      prices: this.data.prices.size,
    };
  }

  update(channel: Channel, n: number): Row[] {
    const map = this.data[channel] as Map<string, Row>;
    if (map.size === 0) return [];
    const ids = sample([...map.keys()], Math.min(n, map.size));
    const upserts: Row[] = [];
    for (const id of ids) {
      const current = map.get(id);
      if (!current) continue;
      const next = this.bump(channel, current);
      if (next === current) continue;
      map.set(id, next);
      upserts.push(next);
    }
    return upserts;
  }

  add(channel: Channel, n: number): Delta {
    const map = this.data[channel] as Map<string, Row>;
    const max = MAX_ROWS[channel];

    const count = Math.min(n, max);
    const upserts: Row[] = [];
    for (let i = 0; i < count; i += 1) {
      const row = this.create(channel);
      map.set(row.id, row);
      upserts.push(row);
    }
    return { upserts, removed: this.trim(channel) };
  }

  remove(channel: Channel, n: number): string[] {
    const map = this.data[channel];
    const removable = map.size - MIN_ROWS[channel];
    const count = Math.max(0, Math.min(n, removable));
    if (count === 0) return [];
    const ids = sample([...map.keys()], count);
    for (const id of ids) map.delete(id);
    return ids;
  }

  addFromClient(input: AddRecordInput): Delta {
    if (input.channel === 'trades') {
      const { symbol, side, price, quantity } = input.draft;
      const row: Trade = {
        id: randomUUID(),
        symbol,
        name: symbolName(symbol),
        side,
        price,
        quantity,
        value: price * quantity,
        time: Date.now(),
      };
      this.data.trades.set(row.id, row);
      return { upserts: [row], removed: this.trim('trades') };
    }
    if (input.channel === 'orders') {
      const { symbol, side, price, quantity } = input.draft;
      const row: Order = {
        id: randomUUID(),
        symbol,
        name: symbolName(symbol),
        side,
        price,
        quantity,
        filled: 0,
        status: 'open',
        time: Date.now(),
      };
      this.data.orders.set(row.id, row);
      return { upserts: [row], removed: this.trim('orders') };
    }
    const { symbol, last } = input.draft;
    const existing = this.data.prices.get(symbol);
    if (existing) {
      const change = last - existing.close;
      const row: PriceQuote = {
        ...existing,
        last,
        change,
        changePercent: round2(existing.close ? (change / existing.close) * 100 : 0),
        time: Date.now(),
      };
      this.data.prices.set(symbol, row);
      return { upserts: [row], removed: [] };
    }
    const row = seedPrice(symbol, symbolName(symbol), last);
    row.last = last;
    row.close = last;
    row.change = 0;
    row.changePercent = 0;
    this.data.prices.set(symbol, row);
    return { upserts: [row], removed: this.trim('prices') };
  }

  private trim(channel: Channel): string[] {
    const map = this.data[channel] as Map<string, Row>;
    const max = MAX_ROWS[channel];
    const removed: string[] = [];
    while (map.size > max) {
      const oldest = map.keys().next().value as string;
      map.delete(oldest);
      removed.push(oldest);
    }
    return removed;
  }

  private bump(channel: Channel, row: Row): Row {
    if (channel === 'prices') return bumpPrice(row as PriceQuote);
    if (channel === 'orders') return bumpOrder(row as Order);
    return bumpTrade(row as Trade);
  }

  private create(channel: Channel): Row {
    if (channel === 'trades') return newTrade();
    if (channel === 'orders') return newOrder();
    return this.createSyntheticPrice();
  }

  private createSyntheticPrice(): PriceQuote {
    this.synthCounter += 1;
    const code = `نماد‑${this.synthCounter}`;
    const base = randInt(1_000, 50_000);
    return seedPrice(code, `نماد شبیه‌سازی ${this.synthCounter}`, base);
  }
}
