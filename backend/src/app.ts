import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { askMatch } from './ask.ts';
import { checkPassword, createToken, hashPassword, verifyToken, type Claims } from './auth.ts';
import { localBus, redisBus } from './bus.ts';
import type { Config } from './config.ts';
import { BUCKETS, MATCH_ID, TEAMS, buildGame, predictionWindow, scoreOf } from './cricket.ts';
import { createGame } from './game.ts';
import { createHub } from './hub.ts';
import { createLlm } from './llm.ts';
import { isAbusive } from './moderation.ts';
import { createPgStore } from './pgStore.ts';
import type { Outcome } from './simulator.ts';
import { MemoryStore } from './store.ts';
import type { User } from './types.ts';

const STATIC_DIR = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
const OUTCOMES = ['dot', 'one', 'two', 'three', 'four', 'six', 'wide', 'noball', 'wicket'];

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw new HttpError(413, 'Request body too large');
  }
  try {
    const parsed = body ? JSON.parse(body) : {};
    if (parsed && typeof parsed === 'object') return parsed;
  } catch { /* fall through */ }
  throw new HttpError(400, 'Body must be a JSON object');
}

function text(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new HttpError(400, `${field} must be 1-${max} characters`);
  }
  return value.trim();
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

export async function createApp(config: Config, { simulate = true } = {}) {
  const store = config.databaseUrl ? await createPgStore(config.databaseUrl) : new MemoryStore();
  const bus = config.redisUrl ? await redisBus(config.redisUrl) : localBus();
  const llm = createLlm(config);
  const game = createGame(store, bus, llm, config);

  if (config.adminEmail && config.adminPassword) {
    await store.createUser({
      email: config.adminEmail.toLowerCase(), name: 'Admin', role: 'admin',
      passwordHash: await hashPassword(config.adminPassword),
    });
  }

  const session = (user: User) => ({
    token: createToken({ sub: user.id, name: user.name, role: user.role }, config.jwtSecret),
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });

  const requireUser = (req: IncomingMessage): Claims => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    let claims: Claims | null = null;
    try { claims = token ? verifyToken(token, config.jwtSecret) : null; } catch { /* malformed */ }
    if (!claims) throw new HttpError(401, 'Please log in');
    return claims;
  };

  async function matchState() {
    const last = await store.lastBall(MATCH_ID);
    const balls = last ? await store.gameBalls(MATCH_ID, last.game) : [];
    const cards = buildGame(balls);
    return { last, balls, cards };
  }

  const describeMatch = (last: Awaited<ReturnType<typeof matchState>>['last']) => ({
    id: MATCH_ID, title: `${TEAMS[0].name} v ${TEAMS[1].name}`, teams: TEAMS.map((t) => t.name), status: 'live',
    innings: last?.innings ?? 1, score: last?.score ?? null,
  });

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    const route = `${req.method} ${url.pathname}`;

    if (route === 'GET /api/health') return json(res, 200, { status: 'ok' });

    if (route === 'POST /api/auth/signup') {
      const body = await readJson(req);
      const email = text(body.email, 'email', 200).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid email');
      const password = body.password;
      if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
        throw new HttpError(400, 'password must be 6-100 characters');
      }
      // The role is never read from the request.
      const user = await store.createUser({ email, name: text(body.name, 'name', 40), role: 'fan', passwordHash: await hashPassword(password) });
      if (!user) throw new HttpError(409, 'That email is already registered');
      return json(res, 201, session(user));
    }

    if (route === 'POST /api/auth/login') {
      const body = await readJson(req);
      const email = text(body.email, 'email', 200).toLowerCase();
      const password = text(body.password, 'password', 100) && (body.password as string);
      if (!(await bus.allow(`login:${email}`, 10, 60_000))) throw new HttpError(429, 'Too many attempts, wait a minute');
      const user = await store.findUser(email);
      if (!user || !(await checkPassword(password, user.passwordHash))) throw new HttpError(401, 'Wrong email or password');
      return json(res, 200, session(user));
    }

    if (route === 'GET /api/matches') {
      const last = await store.lastBall(MATCH_ID);
      return json(res, 200, { matches: [describeMatch(last)] });
    }

    const found = url.pathname.match(/^\/api\/matches\/([^/]+)(?:\/([a-z]+))?$/);
    if (!found) throw new HttpError(404, 'Not found');
    const [, matchId, action = ''] = found;
    if (matchId !== MATCH_ID) throw new HttpError(404, 'Match not found');
    const key = `${req.method} ${action}`;

    if (key === 'GET ') {
      const { last, balls, cards } = await matchState();
      return json(res, 200, {
        match: describeMatch(last),
        innings: cards.map((c) => ({ ...c, team: TEAMS[c.innings - 1].name, score: scoreOf(c) })),
        balls,
        lastSeq: last?.seq ?? 0,
        predictionWindow: predictionWindow(last),
        summaries: last ? await store.summaries(MATCH_ID, last.game) : [],
      });
    }

    if (key === 'GET balls') {
      const since = Number(url.searchParams.get('since') ?? 0);
      if (!Number.isFinite(since) || since < 0) throw new HttpError(400, 'since must be a number >= 0');
      return json(res, 200, { balls: await store.ballsSince(MATCH_ID, since) });
    }

    if (key === 'GET leaderboard') return json(res, 200, { leaderboard: await store.leaderboard(MATCH_ID) });
    if (key === 'GET chat') return json(res, 200, { messages: await store.recentChat(MATCH_ID) });

    if (key === 'GET predictions') {
      const user = requireUser(req);
      const last = await store.lastBall(MATCH_ID);
      return json(res, 200, { predictions: await store.myPredictions(user.sub, MATCH_ID, last?.game ?? 1) });
    }

    if (key === 'POST predictions') {
      const user = requireUser(req);
      const body = await readJson(req);
      const bucket = BUCKETS.indexOf(body.bucket as (typeof BUCKETS)[number]);
      const { innings, over } = body;
      if (bucket < 0 || (innings !== 1 && innings !== 2) || !Number.isInteger(over) || (over as number) < 1 || (over as number) > 20) {
        throw new HttpError(400, 'Send innings (1 or 2), over (1-20) and bucket (0-5, 6-10 or 11+)');
      }
      const open = predictionWindow(await store.lastBall(MATCH_ID));
      if (innings !== open.innings || over !== open.over) {
        throw new HttpError(409, `Predictions are open only for innings ${open.innings}, over ${open.over}`);
      }
      const result = await store.addPrediction(user.sub, MATCH_ID, open, bucket);
      if (result === 'duplicate') throw new HttpError(409, 'You already predicted this over');
      if (result === 'locked') throw new HttpError(409, 'That over has started');
      return json(res, 201, { prediction: { ...open, bucket: body.bucket } });
    }

    if (key === 'POST chat') {
      const user = requireUser(req);
      const message = text((await readJson(req)).text, 'text', 300);
      if (!(await bus.allow(`chat:${user.sub}`, 5, 10_000))) throw new HttpError(429, 'Slow down: 5 messages per 10 seconds');
      if (await isAbusive(llm, message)) throw new HttpError(422, 'Message blocked by moderation');
      const saved = await store.addChat({ matchId: MATCH_ID, userId: user.sub, name: user.name, text: message });
      await bus.publish('events', JSON.stringify({ type: 'chat', ...saved }));
      return json(res, 201, { message: saved });
    }

    if (key === 'POST ask') {
      const user = requireUser(req);
      const question = text((await readJson(req)).question, 'question', 200);
      if (!(await bus.allow(`ask:${user.sub}`, 10, 60_000))) throw new HttpError(429, 'Too many questions, wait a minute');
      const { cards } = await matchState();
      return json(res, 200, { answer: await askMatch(llm, question, cards) });
    }

    if (key === 'POST simulate') {
      if (requireUser(req).role !== 'admin') throw new HttpError(403, 'Admins only');
      const { outcome } = await readJson(req);
      if (outcome !== undefined && !OUTCOMES.includes(outcome as string)) throw new HttpError(400, `outcome must be one of ${OUTCOMES.join(', ')}`);
      if (await bus.isLeader()) return json(res, 200, { ball: await game.bowl(outcome as Outcome | undefined) });
      await bus.publish('cmd', JSON.stringify({ outcome }));
      return json(res, 202, { queued: true });
    }

    throw new HttpError(404, 'Not found');
  }

  async function staticFile(res: ServerResponse, pathname: string) {
    let file = normalize(join(STATIC_DIR, pathname));
    if (!file.startsWith(STATIC_DIR + sep) || !extname(file)) file = join(STATIC_DIR, 'index.html');
    try {
      const data = await readFile(file);
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      res.end(data);
    } catch {
      json(res, 404, { error: 'Not found' });
    }
  }

  const server = createServer(async (req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'authorization, content-type');
    res.setHeader('x-content-type-options', 'nosniff');
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    try {
      const url = new URL(req.url ?? '/', 'http://x');
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else await staticFile(res, url.pathname);
    } catch (err) {
      if (err instanceof HttpError) return json(res, err.status, { error: err.message });
      console.error(err);
      json(res, 500, { error: 'Something went wrong' });
    }
  });

  const hub = createHub(server, store, (id) => id === MATCH_ID);
  await bus.subscribe('events', (data) => hub.broadcast(data));
  await bus.subscribe('cmd', async (data) => {
    try {
      if (await bus.isLeader()) await game.bowl(JSON.parse(data).outcome);
    } catch (err) {
      console.error('simulate:', (err as Error).message);
    }
  });
  const viewers = setInterval(() => {
    if (hub.size()) bus.markViewers().catch(() => {});
  }, 5000);
  if (simulate) game.start();

  return {
    server,
    game,
    async close() {
      clearInterval(viewers);
      await game.stop();
      hub.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await bus.close();
      await store.close();
    },
  };
}
