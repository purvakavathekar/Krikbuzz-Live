import { TEAMS } from './cricket.ts';
import type { Llm } from './llm.ts';
import type { Ball } from './types.ts';

const WORDS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ALL_PLAYERS = TEAMS.flatMap((t) => t.players);

export function numbersIn(text: string): number[] {
  const found = text.toLowerCase().match(/\d+(\.\d+)?|\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)s?\b/g) ?? [];
  return found.map((t) => WORDS[t.replace(/s$/, '')] ?? Number(t));
}

export function outcomeOf(b: Ball): string {
  if (b.wicket) return 'WICKET';
  if (b.extraType === 'wide') return 'wide';
  if (b.extraType === 'noball') return b.runsBat ? `no-ball plus ${b.runsBat}` : 'no-ball';
  if (b.runsBat === 4) return 'FOUR';
  if (b.runsBat === 6) return 'SIX';
  return b.runsBat === 0 ? 'no run' : `${b.runsBat} run${b.runsBat > 1 ? 's' : ''}`;
}

export function templateCommentary(b: Ball): string {
  if (b.wicket) return `OUT! ${b.bowler} gets rid of ${b.batter}.`;
  if (b.extraType === 'wide') return `Wide from ${b.bowler}, an extra for the batting side.`;
  if (b.extraType === 'noball') return `No-ball from ${b.bowler}${b.runsBat ? `, and ${b.batter} adds ${b.runsBat}` : ''}.`;
  if (b.runsBat === 6) return `SIX! ${b.batter} sends it all the way.`;
  if (b.runsBat === 4) return `FOUR! ${b.batter} finds the boundary.`;
  if (b.runsBat === 0) return `Dot ball. ${b.bowler} keeps ${b.batter} quiet.`;
  return `${b.batter} picks up ${b.runsBat}.`;
}

/** Reject any line that states something the ball data does not contain. */
export function isGrounded(line: string, b: Ball): boolean {
  if (line.length > 180 || line.includes('\n')) return false;
  const allowed = new Set([b.runsBat, b.extras, b.runsBat + b.extras]);
  if (numbersIn(line).some((n) => !allowed.has(n))) return false;
  // Any first name or surname of a player who is not part of this ball.
  const involved = `${b.batter} ${b.bowler}`.split(' ');
  const others = ALL_PLAYERS.filter((p) => p !== b.batter && p !== b.bowler)
    .flatMap((p) => p.split(' ')).filter((part) => part.length >= 4 && part !== 'Will' && !involved.includes(part));
  if (others.some((part) => new RegExp(`\\b${part}\\b`).test(line))) return false;
  if (!b.wicket && /\b(wicket|bowled|caught|lbw|dismissed|departs)\b/i.test(line)) return false;
  if (/\b(century|fifty|hat-?trick|record|milestone)\b/i.test(line)) return false;
  return true;
}

export async function commentate(llm: Llm, b: Ball): Promise<string> {
  const line = await llm(
    'You are a cricket commentator. Write ONE short lively line about this delivery. Use only the fields given. ' +
    'Do not mention scores, totals, records, fielders or shot types. Plain text only.',
    JSON.stringify({ bowler: b.bowler, batter: b.batter, outcome: outcomeOf(b) }),
  );
  return line && isGrounded(line, b) ? line : templateCommentary(b);
}
