import { TEAMS, oversText, type Innings } from './cricket.ts';
import { numbersIn } from './commentary.ts';
import type { Llm } from './llm.ts';

export function inningsFacts(c: Innings): string[] {
  const bat = [...c.batters].sort((a, b) => b.runs - a.runs)[0];
  const bowl = [...c.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const best = c.overRuns.indexOf(Math.max(...c.overRuns));
  return [
    `${bat.name} top-scored for ${TEAMS[c.innings - 1].name} with ${bat.runs} off ${bat.balls}; the total was ${c.runs}/${c.wickets} in ${oversText(c.legalBalls)} overs.`,
    `${bowl.name} was the pick of the bowlers with ${bowl.wickets}/${bowl.runs}.`,
    `Over ${best + 1} was the most expensive, going for ${c.overRuns[best]}.`,
  ];
}

export async function summarise(llm: Llm, card: Innings): Promise<string[]> {
  const facts = inningsFacts(card);
  const reply = await llm(
    'Rewrite each fact as a lively one-line highlight. Keep every name and number exactly. Add no new facts. Reply with 3 lines only.',
    facts.join('\n'), 8000);
  const lines = reply?.split('\n').map((l) => l.replace(/^[-*•\d.)\s]+(?=[A-Z])/, '').trim()).filter(Boolean) ?? [];
  const grounded = lines.length === 3 && lines.every((line, i) => {
    const allowed = new Set(numbersIn(facts[i]));
    return numbersIn(line).every((n) => allowed.has(n));
  });
  return grounded ? lines : facts;
}
