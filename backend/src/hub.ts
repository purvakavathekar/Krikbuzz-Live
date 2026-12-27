// WebSocket fan-out for this instance, with gap-free replay for reconnecting clients.
import type { Server } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { Store } from './store.ts';

interface Client { ws: WebSocket; matchId: string; buffer: { seq: number | null; data: string }[] | null; alive: boolean; }
const MAX_BUFFERED_BYTES = 8 * 1024 * 1024;

export function createHub(server: Server, store: Store, matchExists: (id: string) => boolean) {
  const clients = new Set<Client>();
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });

  const send = (c: Client, data: string) => {
    if (c.ws.readyState !== WebSocket.OPEN) return;
    // A client that cannot keep up is dropped; it will reconnect and replay.
    if (c.ws.bufferedAmount > MAX_BUFFERED_BYTES) return c.ws.terminate();
    c.ws.send(data);
  };

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const matchId = url.searchParams.get('matchId') ?? '';
    if (!matchExists(matchId)) return ws.close(4404, 'unknown match');
    const sinceParam = url.searchParams.get('since');
    const client: Client = { ws, matchId, buffer: [], alive: true };
    clients.add(client); // 1. start buffering live messages
    ws.on('close', () => clients.delete(client));
    ws.on('error', () => ws.terminate());
    ws.on('pong', () => (client.alive = true));
    try {
      let lastSent = 0;
      if (sinceParam !== null) {
        const since = Math.max(0, Number(sinceParam) || 0);
        lastSent = since;
        for (const ball of await store.ballsSince(matchId, since)) { // 2. replay from storage
          send(client, JSON.stringify(ball));
          lastSent = ball.seq;
        }
      }
      for (const m of client.buffer!) if (m.seq === null || m.seq > lastSent) send(client, m.data); // 3. flush, no duplicates
      client.buffer = null; // 4. live
      send(client, JSON.stringify({ type: 'ready' }));
    } catch (err) {
      console.error('replay failed:', (err as Error).message);
      ws.close(1011, 'replay failed');
    }
  });

  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.alive) { c.ws.terminate(); continue; }
      c.alive = false;
      c.ws.ping();
    }
  }, 15_000);

  return {
    /** `data` is already serialised, so it is encoded once for all clients. */
    broadcast(data: string) {
      const message = JSON.parse(data);
      const seq: number | null = message.type === 'ball' ? message.seq : null;
      for (const c of clients) {
        if (c.matchId !== message.matchId) continue;
        if (c.buffer) c.buffer.push({ seq, data });
        else send(c, data);
      }
    },
    size: () => clients.size,
    close() {
      clearInterval(heartbeat);
      for (const c of clients) c.ws.terminate();
      wss.close();
    },
  };
}
