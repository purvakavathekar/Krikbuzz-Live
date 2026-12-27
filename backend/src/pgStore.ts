import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { Store } from './store.ts';
import type { Ball, ChatMessage, Role, Summary, User, Window } from './types.ts';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL,
  role text NOT NULL CHECK (role IN ('fan','admin')), password_hash text NOT NULL);
CREATE TABLE IF NOT EXISTS balls (
  match_id text NOT NULL, seq integer NOT NULL, game integer NOT NULL, innings integer NOT NULL,
  over_no integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY (match_id, seq));
CREATE INDEX IF NOT EXISTS balls_over ON balls (match_id, game, innings, over_no);
CREATE TABLE IF NOT EXISTS predictions (
  user_id text NOT NULL REFERENCES users(id), match_id text NOT NULL, game integer NOT NULL,
  innings integer NOT NULL, over_no integer NOT NULL, bucket integer NOT NULL, points integer,
  UNIQUE (user_id, match_id, game, innings, over_no));
CREATE TABLE IF NOT EXISTS chat_messages (
  id text PRIMARY KEY, match_id text NOT NULL, user_id text NOT NULL, name text NOT NULL,
  body text NOT NULL, ts bigint NOT NULL);
CREATE TABLE IF NOT EXISTS summaries (
  match_id text NOT NULL, game integer NOT NULL, innings integer NOT NULL, highlights jsonb NOT NULL,
  PRIMARY KEY (match_id, game, innings));
`;

const toUser = (r: any): User => ({ id: r.id, email: r.email, name: r.name, role: r.role, passwordHash: r.password_hash });

export async function createPgStore(url: string): Promise<Store> {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  pool.on?.('error', (err: Error) => console.error('postgres:', err.message));
  // Advisory lock stops two instances from creating tables at the same moment.
  await pool.query(`BEGIN; SELECT pg_advisory_xact_lock(727274); ${SCHEMA} COMMIT;`);
  const rows = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows as any[];
  const balls = async (sql: string, params: unknown[]) => (await rows(sql, params)).map((r) => r.data as Ball);

  return {
    async createUser(u: { email: string; name: string; role: Role; passwordHash: string }) {
      const [r] = await rows(
        `INSERT INTO users (id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (email) DO NOTHING RETURNING *`,
        [randomUUID(), u.email, u.name, u.role, u.passwordHash]);
      return r ? toUser(r) : null;
    },
    async findUser(email: string) {
      const [r] = await rows('SELECT * FROM users WHERE email = $1', [email]);
      return r ? toUser(r) : null;
    },
    async insertBall(b: Ball) {
      await rows('INSERT INTO balls (match_id, seq, game, innings, over_no, data) VALUES ($1,$2,$3,$4,$5,$6)',
        [b.matchId, b.seq, b.game, b.innings, b.over, JSON.stringify(b)]);
    },
    async setCommentary(matchId: string, seq: number, text: string) {
      await rows(`UPDATE balls SET data = jsonb_set(data, '{commentary}', to_jsonb($3::text)) WHERE match_id = $1 AND seq = $2`,
        [matchId, seq, text]);
    },
    ballsSince: (matchId: string, since: number) =>
      balls('SELECT data FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq', [matchId, since]),
    gameBalls: (matchId: string, game: number) =>
      balls('SELECT data FROM balls WHERE match_id = $1 AND game = $2 ORDER BY seq', [matchId, game]),
    async lastBall(matchId: string) {
      const [b] = await balls('SELECT data FROM balls WHERE match_id = $1 ORDER BY seq DESC LIMIT 1', [matchId]);
      return b ?? null;
    },
    async prune(matchId: string, beforeGame: number) {
      await rows('DELETE FROM balls WHERE match_id = $1 AND game < $2', [matchId, beforeGame]);
    },
    async addPrediction(userId: string, matchId: string, w: Window, bucket: number) {
      // One statement: insert only if the over has no ball yet. The UNIQUE constraint blocks doubles.
      const inserted = await rows(
        `INSERT INTO predictions (user_id, match_id, game, innings, over_no, bucket)
         SELECT $1::text, $2::text, $3::int, $4::int, $5::int, $6::int
         WHERE NOT EXISTS (SELECT 1 FROM balls WHERE match_id = $2::text AND game = $3::int AND innings = $4::int AND over_no = $5::int)
         ON CONFLICT DO NOTHING RETURNING user_id`,
        [userId, matchId, w.game, w.innings, w.over, bucket]);
      if (inserted.length) return 'ok';
      const existing = await rows(
        'SELECT 1 AS x FROM predictions WHERE user_id=$1 AND match_id=$2 AND game=$3 AND innings=$4 AND over_no=$5',
        [userId, matchId, w.game, w.innings, w.over]);
      return existing.length ? 'duplicate' : 'locked';
    },
    async scoreOver(matchId: string, w: Window, actual: number) {
      // "points IS NULL" makes scoring safe to run twice.
      const scored = await rows(
        `UPDATE predictions SET points = CASE abs(bucket - $5::int) WHEN 0 THEN 10 WHEN 1 THEN 3 ELSE 0 END
         WHERE match_id=$1 AND game=$2 AND innings=$3 AND over_no=$4 AND points IS NULL RETURNING user_id`,
        [matchId, w.game, w.innings, w.over, actual]);
      return scored.length;
    },
    async myPredictions(userId: string, matchId: string, game: number) {
      const found = await rows(
        'SELECT game, innings, over_no, bucket, points FROM predictions WHERE user_id=$1 AND match_id=$2 AND game >= $3',
        [userId, matchId, game]);
      return found.map((r) => ({ game: r.game, innings: r.innings, over: r.over_no, bucket: r.bucket, points: r.points }));
    },
    async leaderboard(matchId: string) {
      const found = await rows(
        `SELECT u.id, u.name, COALESCE(SUM(p.points), 0)::int AS points FROM predictions p
         JOIN users u ON u.id = p.user_id WHERE p.match_id = $1
         GROUP BY u.id, u.name ORDER BY points DESC, u.name LIMIT 50`, [matchId]);
      return found.map((r) => ({ userId: r.id, name: r.name, points: r.points }));
    },
    async addChat(m: Omit<ChatMessage, 'id' | 'ts'>) {
      const message = { ...m, id: randomUUID(), ts: Date.now() };
      await rows('INSERT INTO chat_messages (id, match_id, user_id, name, body, ts) VALUES ($1,$2,$3,$4,$5,$6)',
        [message.id, m.matchId, m.userId, m.name, m.text, message.ts]);
      return message;
    },
    async recentChat(matchId: string) {
      const found = await rows('SELECT * FROM chat_messages WHERE match_id=$1 ORDER BY ts DESC LIMIT 50', [matchId]);
      return found.reverse().map((r) => ({ id: r.id, matchId: r.match_id, userId: r.user_id, name: r.name, text: r.body, ts: Number(r.ts) }));
    },
    async addSummary(s: Summary) {
      await rows('INSERT INTO summaries (match_id, game, innings, highlights) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [s.matchId, s.game, s.innings, JSON.stringify(s.highlights)]);
    },
    async summaries(matchId: string, game: number) {
      const found = await rows('SELECT * FROM summaries WHERE match_id=$1 AND game=$2 ORDER BY innings', [matchId, game]);
      return found.map((r) => ({ matchId: r.match_id, game: r.game, innings: r.innings, highlights: r.highlights }));
    },
    close: () => pool.end(),
  };
}
