// Broadcast-style scoreboard. Every number comes from the same balls and rules as the server.
import type { CSSProperties } from 'react';
import type { Ball } from './api.ts';
import { OVERS, bowlerFor, oversText, runRate, scoreOf } from './cricket.ts';
import type { Innings } from './cricket.ts';
import { getTeamByInnings } from './iplTeams.ts';

export const label = (b: Ball) =>
  b.wicket ? 'W' : b.extraType ? `${b.extraType === 'wide' ? 'Wd' : 'Nb'}${b.runsBat ? `+${b.runsBat}` : ''}` : String(b.runsBat);
export const tone = (b: Ball) => (b.wicket ? 'wicket' : b.runsBat === 6 ? 'boundary six' : b.runsBat === 4 ? 'boundary' : '');

/** Dark text on light team colours (such as CSK yellow), white text on dark ones. */
const inkFor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 299 + g * 587 + b * 114 > 128_000 ? '#111827' : '#fff';
};
export const teamStyle = (innings: number) => {
  const t = getTeamByInnings(innings);
  return { '--team': t.primaryColor, '--deep': t.secondaryColor, '--ink': inkFor(t.primaryColor) } as CSSProperties;
};

/** Runs and legal balls since the last wicket of this innings. */
function partnership(balls: Ball[]) {
  const pair = balls.slice(balls.map((b) => b.wicket).lastIndexOf(true) + 1);
  return {
    runs: pair.reduce((sum, b) => sum + b.runsBat + b.extras, 0),
    balls: pair.filter((b) => b.isLegal).length,
  };
}

function Side({ innings, card, live }: { innings: number; card: Innings | undefined; live: boolean }) {
  return (
    <div className={`side ${live ? 'batting' : ''}`} style={teamStyle(innings)}>
      <span className="tab">{getTeamByInnings(innings).shortName}</span>
      {card ? (
        <>
          <div className="big">{card.runs}/{card.wickets}</div>
          <div className="overs">OVERS <b>{oversText(card.legalBalls)}</b></div>
        </>
      ) : (
        <div className="big waiting">YET TO BAT</div>
      )}
    </div>
  );
}

export function Board({ balls, cards, loaded }: { balls: Ball[]; cards: Innings[]; loaded: boolean }) {
  if (!loaded) return <div className="skeleton" aria-label="Loading score" />;

  const last = balls.at(-1);
  const innings = last?.innings ?? 1;
  const card = cards[innings - 1];
  const batting = getTeamByInnings(innings);
  const inningsBalls = balls.filter((b) => b.innings === innings);
  const over = card ? Math.min(Math.floor(card.legalBalls / 6) + 1, OVERS) : 1;
  const bowlerName = card?.ended ? last?.bowler : bowlerFor(innings, over);
  const bowler = card?.bowlers.find((b) => b.name === bowlerName);
  const stand = partnership(inningsBalls);
  const need = card && card.target !== null ? Math.max(0, card.target - card.runs) : 0;
  const ballsLeft = card ? OVERS * 6 - card.legalBalls : OVERS * 6;
  // Only the latest over. Wides and no-balls are bowled again, so it can hold more than six.
  const recent = inningsBalls.filter((b) => b.over === last?.over);

  return (
    <>
      <div className="versus">
        {[1, 2].map((n) => (
          <div key={n} className="name" style={{ ...teamStyle(n), order: n === 1 ? 0 : 2 }}>
            <span className="crest">{getTeamByInnings(n).shortName}</span>
            {getTeamByInnings(n).name}
          </div>
        ))}
        <div className="vs" aria-hidden="true">VS</div>
      </div>

      <p className="venue">
        📍 {getTeamByInnings(1).venue}
        {card && !card.ended && over <= 6 && <span className="pp-badge"> ⚡ POWERPLAY</span>}
      </p>

      <div className="scores" aria-live="polite" aria-atomic="true">
        <Side innings={1} card={cards[0]} live={innings === 1} />
        <div className="centre">
          <span className="live">LIVE</span>
          <p className="small">{last?.inningsEnd ? 'INNINGS OVER' : `INNINGS ${innings}`}</p>
          <p className="small">CURRENT RUN RATE</p>
          <div className="rate">{(card ? scoreOf(card).runRate : 0).toFixed(2)}</div>
          {card && card.target !== null && need > 0 && !card.ended && (
            <p className="small target-line">
              Target {card.target} · Need <b>{need}</b> in {ballsLeft} balls (RRR {runRate(need, ballsLeft).toFixed(2)})
            </p>
          )}
          {card && card.target !== null && card.ended && (
            <p className="small target-line">
              {need === 0 ? `${batting.shortName} won by ${10 - card.wickets} wickets`
                : need === 1 ? 'Match tied'
                : `${getTeamByInnings(1).shortName} won by ${need - 1} runs`}
            </p>
          )}
        </div>
        <Side innings={2} card={cards[1]} live={innings === 2} />
      </div>

      <div className="strip">
        <section>
          <strong>{last ? `OVER ${last.over}` : 'THIS OVER'}</strong>
          <div className="this-over">
            {recent.length ? recent.map((b) => <span key={b.seq} className={`dot ${tone(b)}`}>{label(b)}</span>)
              : <span className="muted">—</span>}
          </div>
        </section>
        <section>
          <strong>AT THE CREASE</strong>
          {card && !card.ended ? (
            <>
              {[card.striker, card.nonStriker].map((i, n) => {
                const b = card.batters[i];
                return <p key={b.name} className={n === 0 ? 'gold' : ''}>🏏 {b.name}{n === 0 ? ' *' : ''} {b.runs} ({b.balls})</p>;
              })}
              <p className="muted">
                🎯 {bowlerName} {oversText(bowler?.balls ?? 0)}-{bowler?.maidens ?? 0}-{bowler?.runs ?? 0}-{bowler?.wickets ?? 0}
              </p>
            </>
          ) : <p className="muted">Innings break</p>}
        </section>
        <section>
          <strong>PARTNERSHIP</strong>
          <p><b className="gold">{card && !card.ended ? stand.runs : 0} runs</b> ({card && !card.ended ? stand.balls : 0} balls)</p>
          <p className="muted">{getTeamByInnings(1).shortName} vs {getTeamByInnings(2).shortName} · T20 · simulated</p>
        </section>
      </div>
    </>
  );
}