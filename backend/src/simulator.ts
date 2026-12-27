// Decides the next delivery from the current game's balls, so it can resume after a restart.
import { MATCH_ID, applyDelivery, bowlerFor, buildGame, newInnings, scoreOf } from './cricket.ts';
import type { Ball } from './types.ts';

export type Outcome = 'dot' | 'one' | 'two' | 'three' | 'four' | 'six' | 'wide' | 'noball' | 'wicket';

const WEIGHTS: [Outcome, number][] = [
  ['dot', 32], ['one', 34], ['two', 8], ['three', 1], ['four', 11], ['six', 6], ['wide', 3], ['noball', 1], ['wicket', 4],
];

export function pickOutcome(random = Math.random): Outcome {
  let roll = random() * WEIGHTS.reduce((sum, [, w]) => sum + w, 0);
  for (const [outcome, weight] of WEIGHTS) if ((roll -= weight) < 0) return outcome;
  return 'dot';
}

const DISMISSALS = ['Bowled', 'Caught', 'LBW', 'Stumped'];
const RUNS: Partial<Record<Outcome, number>> = { one: 1, two: 2, three: 3, four: 4, six: 6 };

export function nextBall(gameBalls: Ball[], last: Ball | null, outcome: Outcome = pickOutcome()): Ball {
  let game = last?.game ?? 1;
  let innings: 1 | 2 = last?.innings ?? 1;
  let balls = gameBalls;
  if (last?.inningsEnd) {
    if (innings === 1) innings = 2;
    else { game += 1; innings = 1; balls = []; }
  }
  const cards = buildGame(balls);
  const card = cards[innings - 1] ?? newInnings(innings, innings === 2 ? cards[0].runs + 1 : null);
  const over = Math.floor(card.legalBalls / 6) + 1;
  const extraType = outcome === 'wide' ? 'wide' as const : outcome === 'noball' ? 'noball' as const : null;
  const delivery = {
    over,
    bowler: bowlerFor(innings, over),
    runsBat: RUNS[outcome] ?? 0,
    extras: extraType ? 1 : 0,
    extraType,
    isLegal: !extraType,
    wicket: outcome === 'wicket',
    dismissal: outcome === 'wicket' ? DISMISSALS[Math.floor(Math.random() * DISMISSALS.length)] : undefined,
  };
  const batter = card.batters[card.striker].name;
  const nonStriker = card.batters[card.nonStriker].name;
  applyDelivery(card, delivery);
  const legalInOver = card.legalBalls - (over - 1) * 6;

  return {
    type: 'ball', matchId: MATCH_ID, seq: (last?.seq ?? 0) + 1, game, innings,
    ...delivery, batter, nonStriker, legalInOver,
    overComplete: legalInOver === 6 || card.ended,
    inningsEnd: card.ended,
    score: scoreOf(card),
    commentary: null,
    ts: Date.now(),
  };
}
