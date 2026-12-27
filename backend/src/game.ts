// Drives the demo match. Only the leader instance bowls.
import { commentate, templateCommentary } from './commentary.ts';
import type { Bus } from './bus.ts';
import type { Config } from './config.ts';
import { MATCH_ID, bucketIndex, buildGame } from './cricket.ts';
import type { Llm } from './llm.ts';
import { nextBall, type Outcome } from './simulator.ts';
import type { Store } from './store.ts';
import { summarise } from './summary.ts';
import type { Ball } from './types.ts';

export function createGame(store: Store, bus: Bus, llm: Llm, config: Config) {
  let queue: Promise<unknown> = Promise.resolve();
  let timer: NodeJS.Timeout | undefined;
  const emit = (message: object) => bus.publish('events', JSON.stringify(message));

  async function scoreOvers(balls: Ball[]) {
    const last = balls.at(-1)!;
    const card = buildGame(balls)[last.innings - 1];
    const scored = await store.scoreOver(MATCH_ID, { game: last.game, innings: last.innings, over: last.over },
      bucketIndex(card.overRuns[last.over - 1]));
    if (scored) await emit({ type: 'leaderboard', matchId: MATCH_ID, leaderboard: await store.leaderboard(MATCH_ID) });
  }

  // AI work runs after the ball is already out and never blocks the next one.
  async function decorate(ball: Ball) {
    const useAi = config.llmApiKey && (await bus.hasViewers()) &&
      (await bus.allow('commentary', config.commentaryPerMinute, 60_000));
    const text = useAi ? await commentate(llm, ball) : templateCommentary(ball);
    await store.setCommentary(MATCH_ID, ball.seq, text);
    await emit({ type: 'commentary', matchId: MATCH_ID, seq: ball.seq, text });
  }

  async function finishInnings(balls: Ball[]) {
    const last = balls.at(-1)!;
    const highlights = await summarise(llm, buildGame(balls)[last.innings - 1]);
    const summary = { matchId: MATCH_ID, game: last.game, innings: last.innings, highlights };
    await store.addSummary(summary);
    await emit({ type: 'summary', ...summary });
  }

  async function step(outcome?: Outcome): Promise<Ball> {
    const last = await store.lastBall(MATCH_ID);
    const balls = last ? await store.gameBalls(MATCH_ID, last.game) : [];
    // If we crashed after storing the last ball of an over, score it now (safe to repeat).
    if (last?.overComplete) await scoreOvers(balls);
    const ball = nextBall(balls, last, outcome);
    await store.insertBall(ball); // stored first, so replay can never miss a broadcast ball
    await emit(ball);
    const current = ball.game === last?.game ? [...balls, ball] : [ball];
    if (ball.overComplete) await scoreOvers(current);
    decorate(ball).catch((e) => console.error('commentary:', e.message));
    if (ball.inningsEnd) finishInnings(current).catch((e) => console.error('summary:', e.message));
    if (ball.game !== last?.game) await store.prune(MATCH_ID, ball.game - 4); // keep 5 games
    return ball;
  }

  /** Runs steps one at a time so two callers never produce the same seq. */
  function bowl(outcome?: Outcome): Promise<Ball> {
    const result = queue.then(() => step(outcome));
    queue = result.catch(() => {});
    return result;
  }

  return {
    bowl,
    start() {
      timer = setInterval(async () => {
        try {
          if (await bus.isLeader()) await bowl();
        } catch (err) {
          console.error('simulator:', (err as Error).message);
        }
      }, config.ballIntervalMs);
    },
    async stop() {
      clearInterval(timer);
      await queue;
    },
  };
}
