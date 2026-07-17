import { io, type Socket } from 'socket.io-client';
import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  type Ack,
  type AddRecordInput,
  type Channel,
  type ChannelPatch,
  type ClientToServerEvents,
  type Row,
  type ServerToClientEvents,
  type Snapshot,
  type SymbolMeta,
  EVENTS,
} from '@rt/contract';
import { SOCKET_URL } from '@/lib/env';
import { createChannelStore, type ChannelStore, type ChannelStoreApi } from '@/stores/channel-store';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface ConnectionState {
  status: ConnectionStatus;
  attempts: number;
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

interface ChannelRuntime {
  store: ChannelStore;
  ready: Deferred<void>;
  resolved: boolean;
  subscribed: boolean;
  bufferUpserts: Map<string, Row>;
  bufferRemoved: Set<string>;
  raf: number | null;
}

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

class FeedManager {
  readonly socket: TypedSocket;
  readonly connection: StoreApi<ConnectionState>;
  private readonly runtimes = new Map<Channel, ChannelRuntime>();
  private activeChannel: Channel | null = null;
  private connectStarted = false;
  private symbolsCache: SymbolMeta[] | null = null;

  constructor() {
    this.connection = createStore<ConnectionState>(() => ({ status: 'connecting', attempts: 0 }));
    this.socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      timeout: 12_000,
    });
    this.wire();
  }

  private setStatus(status: ConnectionStatus, attempts?: number): void {
    this.connection.setState((s) => ({ status, attempts: attempts ?? s.attempts }));
  }

  private wire(): void {
    this.socket.on('connect', () => {
      this.setStatus('connected', 0);
      if (this.activeChannel) {
        const runtime = this.runtimes.get(this.activeChannel);
        if (runtime) runtime.subscribed = false;
        this.subscribe(this.activeChannel);
      }
    });
    this.socket.on('disconnect', () => {
      this.setStatus(this.socket.active ? 'reconnecting' : 'disconnected');
      if (this.activeChannel) {
        const runtime = this.runtimes.get(this.activeChannel);
        if (runtime) runtime.subscribed = false;
      }
    });
    this.socket.on('connect_error', () => {
      this.setStatus(this.socket.active ? 'reconnecting' : 'disconnected');
    });

    this.socket.io.on('reconnect_attempt', (n) => this.setStatus('reconnecting', n));
    this.socket.io.on('reconnect', () => this.setStatus('connected', 0));
    this.socket.io.on('reconnect_failed', () => this.setStatus('disconnected'));

    this.socket.on(EVENTS.patch, (patch: ChannelPatch) => this.onPatch(patch));
  }

  connect(): void {
    if (this.connectStarted) return;
    this.connectStarted = true;
    if (!this.socket.connected) {
      this.setStatus('connecting');
      this.socket.connect();
    }
  }

  acquire(channel: Channel): Promise<void> {
    if (this.activeChannel && this.activeChannel !== channel) {
      this.release(this.activeChannel);
    }

    let runtime = this.runtimes.get(channel);
    if (!runtime) {
      runtime = {
        store: createChannelStore(channel),
        ready: deferred<void>(),
        resolved: false,
        subscribed: false,
        bufferUpserts: new Map(),
        bufferRemoved: new Set(),
        raf: null,
      };
      this.runtimes.set(channel, runtime);
    }
    this.activeChannel = channel;
    this.subscribe(channel);
    return runtime.ready.promise;
  }

  release(channel: Channel): void {
    const runtime = this.runtimes.get(channel);
    if (!runtime) return;
    if (runtime.raf != null) {
      cancelAnimationFrame(runtime.raf);
      runtime.raf = null;
    }
    runtime.bufferUpserts.clear();
    runtime.bufferRemoved.clear();
    runtime.subscribed = false;
    if (this.socket.connected) this.socket.emit(EVENTS.unsubscribe, channel);
    if (this.activeChannel === channel) this.activeChannel = null;
  }

  getChannelStore(channel: Channel): ChannelStoreApi {
    const runtime = this.runtimes.get(channel);
    if (!runtime) throw new Error(`کانال «${channel}» فعال نیست`);
    return runtime.store.api;
  }

  private subscribe(channel: Channel): void {
    const runtime = this.runtimes.get(channel);
    if (!runtime || runtime.subscribed || !this.socket.connected) return;
    runtime.subscribed = true;
    this.socket.emit(EVENTS.subscribe, channel, (res: Ack<Snapshot>) => {
      const current = this.runtimes.get(channel);
      if (!current || !res.ok) return;
      if (current.raf != null) {
        cancelAnimationFrame(current.raf);
        current.raf = null;
      }
      current.bufferUpserts.clear();
      current.bufferRemoved.clear();
      current.store.applySnapshot(res.data.rows);
      if (!current.resolved) {
        current.resolved = true;
        current.ready.resolve();
      }
    });
  }

  private onPatch(patch: ChannelPatch): void {
    const runtime = this.runtimes.get(patch.channel);
    if (!runtime) return;

    for (const row of patch.upserts) {
      runtime.bufferUpserts.set(row.id, row);
      runtime.bufferRemoved.delete(row.id);
    }
    for (const id of patch.removed) {
      runtime.bufferRemoved.add(id);
      runtime.bufferUpserts.delete(id);
    }

    if (runtime.raf == null) {
      runtime.raf = requestAnimationFrame(() => this.flush(patch.channel));
    }
  }

  private flush(channel: Channel): void {
    const runtime = this.runtimes.get(channel);
    if (!runtime) return;
    runtime.raf = null;

    const upserts = [...runtime.bufferUpserts.values()];
    const removed = [...runtime.bufferRemoved];
    runtime.bufferUpserts.clear();
    runtime.bufferRemoved.clear();

    if (upserts.length > 0 || removed.length > 0) {
      runtime.store.applyPatch(upserts, removed);
    }
  }

  addRecord(input: AddRecordInput): Promise<Row> {
    return new Promise((resolve, reject) => {
      if (!this.socket.connected) {
        reject(new Error('اتصال برقرار نیست'));
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('پاسخی از سرور دریافت نشد'));
      }, 6_000);

      this.socket.emit(EVENTS.addRecord, input, (res: Ack<Row>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (res.ok) resolve(res.data);
        else reject(new Error(res.error));
      });
    });
  }

  symbols(): Promise<SymbolMeta[]> {
    if (this.symbolsCache) return Promise.resolve(this.symbolsCache);
    return new Promise((resolve) => {
      if (!this.socket.connected) {
        resolve([]);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve([]);
      }, 6_000);
      this.socket.emit(EVENTS.symbols, (list) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (list.length > 0) this.symbolsCache = list;
        resolve(list);
      });
    });
  }
}

const GLOBAL_KEY = '__rtFeed';

export function getFeed(): FeedManager {
  if (typeof window === 'undefined') {
    throw new Error('FeedManager فقط در سمت مرورگر در دسترس است');
  }
  const scope = globalThis as typeof globalThis & { [GLOBAL_KEY]?: FeedManager };
  if (!scope[GLOBAL_KEY]) {
    scope[GLOBAL_KEY] = new FeedManager();
  }
  return scope[GLOBAL_KEY];
}
