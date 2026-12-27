import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

// Runs against memory by default. Set TEST_DATABASE_URL to an EMPTY database to test Postgres.
const config = {
  ...loadConfig(),
  databaseUrl: process.env.TEST_DATABASE_URL ?? '', redisUrl: '', llmApiKey: '',
  jwtSecret: 'test-secret', adminEmail: 'admin@test.dev', adminPassword: 'admin-pass',
};
let app: Awaited<ReturnType<typeof createApp>>;
let base = '';
let fan = '';
let admin = '';

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as any };
}
const simulate = (outcome: string) => call('POST', '/api/matches/demo/simulate', { outcome }, admin);

before(async () => {
  app = await createApp(config, { simulate: false });
  await new Promise<void>((r) => app.server.listen(0, r));
  base = `http://localhost:${(app.server.address() as { port: number }).port}`;
});
after(() => app.close());

test('health', async () => {
  assert.deepEqual((await call('GET', '/api/health')).body, { status: 'ok' });
});

test('signup, login and roles', async () => {
  const user = { email: 'fan@test.dev', password: 'secret123', name: 'Fan' };
  const signup = await call('POST', '/api/auth/signup', { ...user, role: 'admin' });
  assert.equal(signup.status, 201);
  assert.equal(signup.body.user.role, 'fan');
  assert.equal((await call('POST', '/api/auth/signup', user)).status, 409);
  assert.equal((await call('POST', '/api/auth/login', { email: user.email, password: 'wrong-one' })).status, 401);
  fan = (await call('POST', '/api/auth/login', user)).body.token;
  admin = (await call('POST', '/api/auth/login', { email: 'admin@test.dev', password: 'admin-pass' })).body.token;
  assert.equal((await call('POST', '/api/matches/demo/simulate', {})).status, 401);
  assert.equal((await call('POST', '/api/matches/demo/simulate', {}, fan)).status, 403);
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'hi' }, `${fan}x`)).status, 401);
});

test('predictions lock and score', async () => {
  const pick = { innings: 1, over: 1, bucket: '11+' };
  assert.equal((await call('POST', '/api/matches/demo/predictions', pick, fan)).status, 201);
  assert.equal((await call('POST', '/api/matches/demo/predictions', pick, fan)).status, 409);
  await simulate('six');
  assert.equal((await call('POST', '/api/matches/demo/predictions', pick, admin)).status, 409);
  for (const o of ['six', 'dot', 'dot', 'dot', 'dot']) await simulate(o);
  const board = (await call('GET', '/api/matches/demo/leaderboard')).body.leaderboard;
  assert.deepEqual(board.map((r: any) => [r.name, r.points]), [['Fan', 10]]);
});

test('balls since seq', async () => {
  const { balls } = (await call('GET', '/api/matches/demo/balls?since=3')).body;
  assert.deepEqual(balls.map((b: any) => b.seq), [4, 5, 6]);
  assert.equal((await call('GET', '/api/matches')).body.matches[0].id, 'demo');
  assert.equal((await call('GET', '/api/matches/nope/balls')).status, 404);
});

test('websocket replays missed balls in order, then goes live', async () => {
  const seqs: number[] = [];
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?matchId=demo&since=2`);
  const done = new Promise<void>((resolve) => {
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'ready') void simulate('one');
      if (m.type === 'ball') seqs.push(m.seq);
      if (seqs.at(-1) === 7) resolve();
    });
  });
  await done;
  ws.close();
  assert.deepEqual(seqs, [3, 4, 5, 6, 7]);
});

test('chat: moderation then rate limit', async () => {
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'you idiot' }, fan)).status, 422);
  for (let i = 0; i < 4; i++) assert.equal((await call('POST', '/api/matches/demo/chat', { text: `go ${i}` }, fan)).status, 201);
  assert.equal((await call('POST', '/api/matches/demo/chat', { text: 'again' }, fan)).status, 429);
});

test('ask', async () => {
  const res = await call('POST', '/api/matches/demo/ask', { question: 'who is the top scorer?' }, fan);
  assert.equal(res.status, 200);
  assert.match(res.body.answer, /Rohit Sharma/);
});
