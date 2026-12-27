# Krikbuzz Live

A real-time cricket match centre with AI commentary, predictions, fan chat and "Ask the match".

## Architecture

```
 React PWA ──HTTP──▶ Node API ──▶ Postgres (users, balls, predictions, chat)
     ▲                  │
     └──── WebSocket ◀── hub ◀── Redis pub/sub ◀── simulator (leader instance only)
                                                      └──▶ LLM (after the ball is sent)
```

## One source of truth

`frontend/src/cricket.ts` (rules) and `frontend/src/iplTeams.ts` (teams) are imported by both the server and
the website. The scoreboard, scorecard, predictions and Ask therefore work from the same balls and rules.
Scores are simulated. This is a fan project, not affiliated with the IPL or any team.

## Run locally (Node 22.9+)

```bash
cd backend && cp .env.example .env && npm install && npm run dev
cd frontend && npm install && npm run dev      # second terminal, open http://localhost:5173
```

With `DATABASE_URL` empty, data stays in memory. With `LLM_API_KEY` empty, templates and a word filter are used.
Two instances: `docker compose up --build`, then open http://localhost:8080.

## Test

```bash
cd backend
npm test                      # unit + contract tests
npm run typecheck
npm run loadtest -- http://localhost:4000 50 30
```

## Deploy (one web service, for example on Render)

- Build: `cd frontend && npm ci --include=dev && npm run build && cd ../backend && npm install`
- Start: `cd backend && npm start`
- Env: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LLM_API_KEY`

Use a host that does not sleep while it is being evaluated.

## Design decisions

- **Scorecard is derived from balls**, never stored, so it cannot drift. Only legal balls count towards overs.
- **seq never resets**, even when the demo match restarts. The last 5 games are kept, so `since=0` returns those.
- **Predictions:** overs are numbered 1-20 and only the next unstarted over is open. One SQL statement checks the
  lock and inserts; a UNIQUE constraint blocks doubles. 10 points exact, 3 for a neighbouring bucket.
  An innings that ends mid-over is scored on the runs made. Overs never bowled stay pending.
- **Chat:** 5 messages per 10 s (429), then a word list and the LLM (422). If the LLM is down, only the word list applies.
- **AI cost:** commentary uses the LLM only while someone is watching and within `COMMENTARY_PER_MINUTE`;
  other balls get a template. Free tiers have daily limits, so a 24/7 match cannot be fully AI-written on one.
- **Admin:** created from env vars at startup. Signup always creates a fan. If the email already exists as a fan,
  it is not promoted.

## Walkthrough questions

**How does a reconnecting fan get missed balls?** The client sends its last `seq`. The hub first buffers live
messages for that socket, replays `seq > since` from the database, flushes the buffer without duplicates, then
goes live. The client reconnects with jittered backoff and also reconnects if it sees a gap.

**How do you stop the AI inventing stats?** For Ask, the model only picks a query from a fixed list; code
computes and words the whole answer. Questions that fit no query are refused. Commentary sees only the ball,
and a line with a number or name not in that ball is replaced by a template. Summaries are checked the same way.
These checks limit numbers and names; wording such as shot type is restricted only by the prompt.

**What breaks first at 100,000 fans?**
1. WebSocket fan-out per node: add instances behind a load balancer (Redis pub/sub already works).
2. Reconnect storms hitting Postgres with replays: cache recent balls in memory.
3. `GET /api/matches/demo` rebuilds the scorecard on every call: cache it per ball.
4. Chat: every message goes to every fan: batch, sample or use slow mode. Moderation calls would hit LLM limits.
5. Leaderboard SUM queries: move totals to a Redis sorted set.

## Not built

Web Push notifications for wickets.
