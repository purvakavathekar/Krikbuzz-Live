// Pops up when one of your predictions is scored: poppers for a win, a kind message for a miss.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { api } from './api.ts';
import type { LeaderRow, Prediction, Session } from './api.ts';

const COLORS = ['#ffcf33', '#2f7bff', '#3fbf4a', '#e0202c', '#ec4899', '#ffffff'];
const CHEER_UP = ['Better luck next over!', 'So near the fun. Try again!', 'Keep going, the next one could be yours!'];

function message(p: Prediction) {
  if (p.points === 10) return { icon: '🎉', title: 'Spot on!', text: `You called over ${p.over} perfectly. +10 points`, pieces: 90 };
  if (p.points === 3) return { icon: '👏', title: 'So close!', text: `Just one bucket away in over ${p.over}. +3 points`, pieces: 30 };
  return { icon: '💪', title: 'Not this time', text: CHEER_UP[p.over % CHEER_UP.length], pieces: 0 };
}

function Poppers({ count }: { count: number }) {
  return (
    <div className="poppers" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const left = i % 2 === 0; // alternate between the two bottom corners
        const style = {
          left: left ? '0' : '100%',
          background: COLORS[i % COLORS.length],
          '--x': `${(left ? 1 : -1) * (5 + ((i * 37) % 70))}vw`,
          '--y': `${-(30 + ((i * 53) % 65))}vh`,
          '--spin': `${360 + ((i * 97) % 720)}deg`,
          animationDelay: `${(i % 10) * 40}ms`,
        } as CSSProperties;
        return <span key={i} style={style} />;
      })}
    </div>
  );
}

/** `scored` changes whenever the server has scored an over. */
export function Celebration({ session, scored }: { session: Session; scored: LeaderRow[] }) {
  const [result, setResult] = useState<Prediction | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    let current = true;
    api<{ predictions: Prediction[] }>('/matches/demo/predictions', { token: session.token })
      .then(({ predictions }) => {
        if (!current) return;
        const done = predictions.filter((p) => p.points !== null);
        const key = (p: Prediction) => `${p.game}-${p.innings}-${p.over}`;
        // The first load only remembers old results, so a refresh does not celebrate them again.
        if (seen.current) {
          const fresh = done.find((p) => !seen.current!.has(key(p)));
          if (fresh) setResult(fresh);
        }
        seen.current = new Set(done.map(key));
      })
      .catch(() => {});
    return () => { current = false; };
  }, [session.token, scored]);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 5000);
    return () => clearTimeout(timer);
  }, [result]);

  if (!result) return <div role="status" />;
  const m = message(result);
  return (
    <div role="status">
      {m.pieces > 0 && <Poppers count={m.pieces} />}
      <div className="result-card">
        <span className="result-icon">{m.icon}</span>
        <strong>{m.title}</strong>
        <p>{m.text}</p>
        <button type="button" onClick={() => setResult(null)}>OK</button>
      </div>
    </div>
  );
}