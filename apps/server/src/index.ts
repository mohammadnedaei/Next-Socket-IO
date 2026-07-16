import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import {
  type AddRecordInput,
  type ChannelPatch,
  type ClientToServerEvents,
  type ControlClientToServerEvents,
  type ControlServerToClientEvents,
  type InterServerEvents,
  type ServerToClientEvents,
  type Channel,
  type SimStats,
  type SocketActivity,
  type SocketData,
  CONTROL_EVENTS,
  CONTROL_NAMESPACE,
  EVENTS,
  isChannel,
} from '@rt/contract';
import { PORT, WEB_ORIGINS } from './config';
import { Dataset, type Delta } from './dataset';
import { Simulator } from './simulator';
import { SYMBOLS } from './symbols';

const here = dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.static(join(here, '..', 'public')));
app.get('/health', (_req, res) => res.json({ ok: true }));

const httpServer = createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
  cors: { origin: WEB_ORIGINS, methods: ['GET', 'POST'] },
  pingInterval: 25_000,
  pingTimeout: 20_000,
});

const dataset = new Dataset();
let emittedPatches = 0;
let emittedRows = 0;

const sim = new Simulator(dataset, (channel, delta) => {
  const seq = dataset.nextSeq(channel);
  emittedPatches += 1;
  emittedRows += delta.upserts.length + delta.removed.length;
  const patch: ChannelPatch = { channel, seq, upserts: delta.upserts, removed: delta.removed };
  io.to(channel).emit(EVENTS.patch, patch);
});

function logActivity(type: SocketActivity['type'], id: string, channel?: Channel): void {
  const clients = io.of('/').sockets.size;
  console.log(`[socket] ${type} ${id}${channel ? ` → ${channel}` : ''} (${clients} clients)`);
  control.emit(CONTROL_EVENTS.activity, { type, id, channel, clients, at: Date.now() });
}

io.on('connection', (socket) => {
  socket.data.channels = new Set();
  logActivity('connect', socket.id);

  socket.on('disconnect', () => logActivity('disconnect', socket.id));

  socket.on(EVENTS.subscribe, (channel, ack) => {
    if (!isChannel(channel)) {
      ack({ ok: false, error: 'کانال نامعتبر است' });
      return;
    }
    socket.join(channel);
    socket.data.channels.add(channel);
    logActivity('subscribe', socket.id, channel);
    ack({ ok: true, data: { channel, seq: dataset.currentSeq(channel), rows: dataset.rows(channel) } });
  });

  socket.on(EVENTS.unsubscribe, (channel) => {
    if (!isChannel(channel)) return;
    socket.leave(channel);
    socket.data.channels.delete(channel);
    logActivity('unsubscribe', socket.id, channel);
  });

  socket.on(EVENTS.addRecord, (input, ack) => {
    try {
      const delta = addRecord(input);
      const row = delta.upserts[0]!;
      const seq = dataset.nextSeq(input.channel);
      emittedPatches += 1;
      emittedRows += delta.upserts.length + delta.removed.length;
      const patch: ChannelPatch = {
        channel: input.channel,
        seq,
        upserts: delta.upserts,
        removed: delta.removed,
      };
      io.to(input.channel).emit(EVENTS.patch, patch);
      ack({ ok: true, data: row });
    } catch (error) {
      ack({ ok: false, error: error instanceof Error ? error.message : 'خطای نامشخص' });
    }
  });

  socket.on(EVENTS.symbols, (ack) => ack(SYMBOLS));
});

function addRecord(input: AddRecordInput): Delta {
  if (!input || !isChannel(input.channel)) throw new Error('کانال نامعتبر است');
  const draft = input.draft as unknown as Record<string, unknown>;
  const symbol = String(draft.symbol ?? '').trim();
  if (!symbol) throw new Error('نماد الزامی است');

  if (input.channel === 'prices') {
    const last = Number(draft.last);
    if (!Number.isFinite(last) || last <= 0) throw new Error('قیمت باید عددی مثبت باشد');
    return dataset.addFromClient({ channel: 'prices', draft: { symbol, last } });
  }

  const side = draft.side === 'buy' || draft.side === 'sell' ? draft.side : null;
  const price = Number(draft.price);
  const quantity = Number(draft.quantity);
  if (!side) throw new Error('سمت سفارش نامعتبر است');
  if (!Number.isFinite(price) || price <= 0) throw new Error('قیمت باید عددی مثبت باشد');
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('حجم باید عددی مثبت باشد');

  return dataset.addFromClient({
    channel: input.channel,
    draft: { symbol, side, price: Math.round(price), quantity: Math.round(quantity) },
  });
}

const control = io.of(CONTROL_NAMESPACE) as unknown as import('socket.io').Namespace<
  ControlClientToServerEvents,
  ControlServerToClientEvents
>;

function buildStats(): SimStats {
  return {
    connections: io.of('/').sockets.size,
    controlConnections: control.sockets.size,
    rows: dataset.counts(),
    emittedPatches,
    emittedRows,
  };
}

sim.onChange((config) => control.emit(CONTROL_EVENTS.config, config));
sim.start();

control.on('connection', (socket) => {
  socket.emit(CONTROL_EVENTS.config, sim.getConfig());
  socket.emit(CONTROL_EVENTS.stats, buildStats());

  socket.on(CONTROL_EVENTS.get, (ack) => ack(sim.getConfig()));
  socket.on(CONTROL_EVENTS.set, (patch, ack) => ack(sim.applyPatch(patch)));
  socket.on(CONTROL_EVENTS.reset, (ack) => ack(sim.reset()));
});

setInterval(() => control.emit(CONTROL_EVENTS.stats, buildStats()), 1_000);

httpServer.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `[server] port ${PORT} is already in use. Stop the other process or set SOCKET_PORT to a free port.`,
    );
    process.exit(1);
  }
  throw err;
});

httpServer.listen(PORT, () => {
  console.log(`[server] socket.io listening on http://localhost:${PORT}`);
  console.log(`[server] allowed CORS origins: ${WEB_ORIGINS.join(', ')}`);
  console.log(`[server] simulator control panel: http://localhost:${PORT}/`);
});

function shutdown(): void {
  sim.stopAll();
  io.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 400).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
