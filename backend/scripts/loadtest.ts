// Usage: npm run loadtest -- https://your-app.example.com 50 30
import { WebSocket } from 'ws';

const [base = 'http://localhost:4000', count = '50', seconds = '30'] = process.argv.slice(2);
const url = `${base.replace(/^http/, 'ws')}/ws?matchId=demo`;
const arrivals = new Map<number, number[]>();
const lags: number[] = [];
let ready = 0;

const sockets = Array.from({ length: Number(count) }, () => {
  const ws = new WebSocket(url);
  ws.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    if (m.type === 'ready') ready++;
    if (m.type !== 'ball') return;
    const now = Date.now();
    arrivals.set(m.seq, [...(arrivals.get(m.seq) ?? []), now]);
    lags.push(now - m.ts); // accurate only if this machine's clock matches the server's
  });
  ws.on('error', (e) => console.error(e.message));
  return ws;
});

setTimeout(() => {
  const full = [...arrivals.entries()].sort((a, b) => a[0] - b[0]).slice(1, -1);
  const missed = full.reduce((n, [, t]) => n + (sockets.length - t.length), 0);
  const spread = Math.max(0, ...full.map(([, t]) => Math.max(...t) - Math.min(...t)));
  lags.sort((a, b) => a - b);
  console.log({
    connected: ready, balls: full.length, missedDeliveries: missed,
    maxSpreadBetweenClientsMs: spread,
    p95SinceBallCreatedMs: lags[Math.floor(lags.length * 0.95)],
  });
  sockets.forEach((s) => s.close());
  process.exit(ready === sockets.length && full.length > 0 && missed === 0 ? 0 : 1);
}, Number(seconds) * 1000);
