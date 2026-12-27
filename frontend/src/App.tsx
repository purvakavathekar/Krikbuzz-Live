import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, storage } from './api.ts';
import type { Session } from './api.ts';
import { useMatch } from './useMatch.ts';
import { Board } from './Board.tsx';
import { Celebration } from './Celebration.tsx';
import { Ask, Chat, Feed, Leaders, Predict, Scorecard } from './Panels.tsx';
import { IPL_TEAMS, getTeamByInnings } from './iplTeams.ts';
import { buildGame, oversText } from './cricket.ts';

const TABS = ['Feed', 'Scorecard', 'Predict', 'Leaders', 'Chat', 'Ask', 'Squads'] as const;
type Tab = (typeof TABS)[number];

function Login({ onDone }: { onDone: (s: Session) => void }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      onDone(await api<Session>(signup ? '/auth/signup' : '/auth/login', { body }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <h2>{signup ? 'Create your account' : 'Log in to join in'}</h2>
      {signup && (
        <label>
          Name
          <input name="name" required maxLength={40} autoComplete="name" />
        </label>
      )}
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete={signup ? 'new-password' : 'current-password'}
        />
      </label>
      <p role="alert" className="error">
        {error}
      </p>
      <button disabled={busy}>{signup ? 'Sign up' : 'Log in'}</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setSignup(!signup);
          setError('');
        }}
      >
        {signup ? 'I already have an account' : 'New here? Sign up'}
      </button>
    </form>
  );
}

function SquadsPanel() {
  const [selected, setSelected] = useState(IPL_TEAMS[1].id);
  const team = IPL_TEAMS.find((t) => t.id === selected) ?? IPL_TEAMS[0];

  return (
    <div className="squads-panel">
      <div className="squad-tabs">
        {IPL_TEAMS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`squad-pill ${selected === t.id ? 'active' : ''}`}
            onClick={() => setSelected(t.id)}
          >
            {t.shortName}
          </button>
        ))}
      </div>

      <div className="squad-header" style={{ borderColor: team.primaryColor }}>
        <h2>{team.name}</h2>
        <p className="muted">
          Captain: <strong>{team.captain}</strong>
          {team.viceCaptain ? ` · Vice-Captain: ${team.viceCaptain}` : ''}
        </p>
        <p className="muted">Home Venue: {team.venue}</p>
      </div>

      <div className="squad-grid">
        {(Object.entries(team.players) as [string, string[]][]).map(([role, list]) => (
          <div key={role} className="squad-card">
            <h3>{role}</h3>
            <ul>
              {list.map((player) => (
                <li key={player}>{player}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const match = useMatch();
  const [tab, setTab] = useState<Tab>('Feed');
  const [session, setSession] = useState<Session | null>(() => storage.get('session'));
  const last = match.balls.at(-1);

  const cards = useMemo(() => buildGame(match.balls), [match.balls]);
  const card = last ? cards[last.innings - 1] : undefined;

  useEffect(() => {
    const signOut = () => setSession(null);
    window.addEventListener('session-expired', signOut);
    return () => window.removeEventListener('session-expired', signOut);
  }, []);

  function updateSession(next: Session | null) {
    storage.set('session', next);
    setSession(next);
  }

  const needsLogin = tab === 'Predict' || tab === 'Chat' || tab === 'Ask';

  return (
    <div className="app">
      <div className="topbar">
        <h1>
          <span className="live">● LIVE</span> Krikbuzz Scoreboard
        </h1>
        <span className={`pill ${match.status}`} role="status">
          {match.status === 'live' ? 'Connected' : `${match.status}…`}
        </span>
        {session && (
          <button className="link" onClick={() => updateSession(null)}>
            Log out
          </button>
        )}
      </div>

      <div className="subtitle">IPL 2026 · Real-time match centre</div>

      <Board balls={match.balls} cards={cards} loaded={match.loaded} />

      {match.error && (
        <p className="banner" role="alert">
          {match.error}
        </p>
      )}

      <nav aria-label="Match sections">
        {card && (
          <p className="mini">
            {getTeamByInnings(card.innings).shortName} <b>{card.runs}/{card.wickets}</b> ({oversText(card.legalBalls)} ov)
          </p>
        )}
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'Feed' && (
          <Feed balls={match.balls} summaries={match.summaries.filter((s) => s.game === last?.game)} />
        )}
        {tab === 'Scorecard' && <Scorecard cards={cards} />}
        {tab === 'Leaders' && <Leaders rows={match.leaders} me={session?.user.id} />}
        {needsLogin && !session && <Login onDone={updateSession} />}
        {tab === 'Predict' && session && (
          <Predict last={last} session={session} scored={match.leaders} />
        )}
        {tab === 'Chat' && session && <Chat messages={match.chat} session={session} />}
        {tab === 'Ask' && session && (
          <Ask session={session} />
        )}
        {tab === 'Squads' && <SquadsPanel />}
      </main>
      {session && <Celebration key={session.user.id} session={session} scored={match.leaders} />}
    </div>
  );
}