// Pure cricket rules, used by BOTH the server and the website, so they cannot disagree.
// The scorecard is always derived from balls, never stored.
// The team list lives in one file, shared with the website.
import { MATCH_TEAMS } from './iplTeams.ts';
import type { Ball, Score, Window } from '../../backend/src/types.ts';

export const MATCH_ID = 'demo';
export const OVERS = 20;
export const BUCKETS = ['0-5', '6-10', '11+'] as const;

export const TEAMS = MATCH_TEAMS;

export interface Batter { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean; dismissal: string; }
export interface Bowler { name: string; balls: number; runs: number; wickets: number; maidens: number; }
export interface Innings {
  innings: 1 | 2;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: number;
  batters: Batter[];
  bowlers: Bowler[];
  overRuns: number[];
  target: number | null;
  striker: number;
  nonStriker: number;
  ended: boolean;
}

export const battingTeam = (innings: number) => TEAMS[innings - 1];
export const bowlingTeam = (innings: number) => TEAMS[2 - innings];
export const bowlerFor = (innings: number, over: number) => bowlingTeam(innings).players[6 + ((over - 1) % 5)];
export const oversText = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
export const runRate = (runs: number, legalBalls: number) =>
  legalBalls ? Math.round((runs * 6 * 100) / legalBalls) / 100 : 0;

export function newInnings(innings: 1 | 2, target: number | null = null): Innings {
  return {
    innings, target, runs: 0, wickets: 0, legalBalls: 0, extras: 0, overRuns: [], bowlers: [], ended: false,
    striker: 0, nonStriker: 1,
    batters: battingTeam(innings).players.map((name) => ({ name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: '' })),
  };
}

export type Delivery = Pick<Ball, 'runsBat' | 'extras' | 'extraType' | 'isLegal' | 'wicket' | 'dismissal' | 'over' | 'bowler'>;

export function applyDelivery(card: Innings, d: Delivery): Innings {
  const total = d.runsBat + d.extras;
  const batter = card.batters[card.striker];
  let bowler = card.bowlers.find((b) => b.name === d.bowler);
  if (!bowler) card.bowlers.push((bowler = { name: d.bowler, balls: 0, runs: 0, wickets: 0, maidens: 0 }));

  card.runs += total;
  card.extras += d.extras;
  card.overRuns[d.over - 1] = (card.overRuns[d.over - 1] ?? 0) + total;
  bowler.runs += total;
  if (d.extraType !== 'wide') batter.balls += 1;
  batter.runs += d.runsBat;
  if (d.runsBat === 4) batter.fours += 1;
  if (d.runsBat === 6) batter.sixes += 1;
  if (d.isLegal) {
    card.legalBalls += 1;
    bowler.balls += 1;
  }

  // Runs physically run decide the strike (the 1-run wide/no-ball penalty does not count).
  const ran = d.runsBat + (d.extraType ? d.extras - 1 : 0);
  if (d.wicket) {
    batter.out = true;
    batter.dismissal = `${d.dismissal ?? 'Bowled'}, bowler ${d.bowler}`;
    bowler.wickets += 1;
    card.wickets += 1;
    if (card.wickets < 10) card.striker = card.wickets + 1;
  } else if (ran % 2 === 1) {
    [card.striker, card.nonStriker] = [card.nonStriker, card.striker];
  }
  if (d.isLegal && card.legalBalls % 6 === 0) {
    [card.striker, card.nonStriker] = [card.nonStriker, card.striker];
  }
  if (d.isLegal && card.legalBalls % 6 === 0 && card.overRuns[d.over - 1] === 0) bowler.maidens += 1;
  card.ended =
    card.wickets >= 10 ||
    card.legalBalls >= OVERS * 6 ||
    (card.target !== null && card.runs >= card.target);
  return card;
}

/** Rebuild both innings of one game from its balls. */
export function buildGame(balls: Ball[]): Innings[] {
  const cards: Innings[] = [];
  for (const ball of balls) {
    if (!cards[ball.innings - 1]) {
      cards[ball.innings - 1] = newInnings(ball.innings, ball.innings === 2 ? cards[0].runs + 1 : null);
    }
    applyDelivery(cards[ball.innings - 1], ball);
  }
  return cards;
}

export const scoreOf = (c: Innings): Score => ({
  runs: c.runs,
  wickets: c.wickets,
  overs: oversText(c.legalBalls),
  runRate: runRate(c.runs, c.legalBalls),
  target: c.target,
});

/** The single over a fan may predict right now: the next one that has not started. */
export function predictionWindow(last: Ball | null): Window {
  if (!last) return { game: 1, innings: 1, over: 1 };
  const inningsDone = last.inningsEnd || last.over >= OVERS;
  if (!inningsDone) return { game: last.game, innings: last.innings, over: last.over + 1 };
  return last.innings === 1
    ? { game: last.game, innings: 2, over: 1 }
    : { game: last.game + 1, innings: 1, over: 1 };
}

export const bucketIndex = (runs: number) => (runs <= 5 ? 0 : runs <= 10 ? 1 : 2);
/** 10 for the right bucket, 3 for a neighbouring bucket. */
export const pointsFor = (predicted: number, actual: number) =>
  [10, 3, 0][Math.abs(predicted - actual)];
