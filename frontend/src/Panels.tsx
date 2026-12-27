import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api.ts';
import type { Ball, ChatMessage, LeaderRow, Prediction, Session, Summary } from './api.ts';
import { oversText, predictionWindow } from './cricket.ts';
import type { Innings } from './cricket.ts';
import { getTeamByInnings } from './iplTeams.ts';
import { label, teamStyle, tone } from './Board.tsx';

export function Feed({ balls, summaries }: { balls: Ball[]; summaries: Summary[] }) {
  if (!balls.length) return <p className="empty">Waiting for the first ball…</p>;
  return (
    <>
      {summaries.map((s) => (
        <section className="summary" key={`${s.game}-${s.innings}`}>
          <h2>Innings {s.innings} highlights</h2>
          <ul>{s.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        </section>
      ))}
      <ol className="feed">
        {balls.slice(-60).reverse().map((b) => (
          <li key={b.seq}>
            <span className="muted">{b.over - 1}.{b.legalInOver}</span>
            <span className={`dot ${tone(b)}`}>{label(b)}</span>
            <span>
              <strong>{b.bowler} to {b.batter}</strong>
              <span className="muted">{b.commentary ?? 'Commentary coming…'}</span>
              {b.wicket && <span className="out-line">OUT · {b.batter} ({b.dismissal ?? 'Bowled'})</span>}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function Scorecard({ cards }: { cards: Innings[] }) {
  if (!cards.length) return <p className="empty">No play yet.</p>;
  return (
    <>
      {cards.map((c) => (
        <section key={c.innings} style={teamStyle(c.innings)}>
          <h2>{getTeamByInnings(c.innings).name} {c.runs}/{c.wickets} ({oversText(c.legalBalls)} ov)</h2>
          <div className="table-wrap">
            <table className="panel">
              <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
              <tbody>
                {c.batters.map((b, i) => {
                  const atCrease = !c.ended && (i === c.striker || i === c.nonStriker);
                  const batted = b.balls > 0 || b.out || atCrease;
                  return (
                    <tr key={b.name} className={batted ? '' : 'dim'}>
                      <td>
                        {b.name}{!c.ended && i === c.striker ? ' *' : ''}
                        <small>{b.out ? b.dismissal : batted ? 'not out' : 'yet to bat'}</small>
                      </td>
                      <td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td>
                      <td>{b.balls ? ((b.runs * 100) / b.balls).toFixed(1) : '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted">Extras: {c.extras}</p>
          <div className="table-wrap" style={teamStyle(c.innings === 1 ? 2 : 1)}>
            <table className="panel">
              <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
              <tbody>
                {c.bowlers.map((b) => (
                  <tr key={b.name}>
                    <td>{b.name}</td><td>{oversText(b.balls)}</td><td>{b.maidens}</td><td>{b.runs}</td><td>{b.wickets}</td>
                    <td>{b.balls ? ((b.runs * 6) / b.balls).toFixed(2) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

const BUCKETS = ['0-5', '6-10', '11+'];

export function Predict({ last, session, scored }: { last: Ball | undefined; session: Session; scored: LeaderRow[] }) {
  const open = predictionWindow(last ?? null);
  const [picks, setPicks] = useState<Prediction[]>([]);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(0);

  useEffect(() => {
    api<{ predictions: Prediction[] }>('/matches/demo/predictions', { token: session.token })
      .then((r) => setPicks(r.predictions))
      .catch(() => {});
  }, [session.token, open.over, open.innings, last?.overComplete, sent, scored]);

  const mine = picks.find((p) => p.game === open.game && p.innings === open.innings && p.over === open.over);

  async function predict(bucket: string) {
    try {
      await api('/matches/demo/predictions', { token: session.token, body: { innings: open.innings, over: open.over, bucket } });
      setMessage(`Locked in: ${bucket} runs in over ${open.over}.`);
      setSent((n) => n + 1);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <section>
      <h2>Runs in innings {open.innings}, over {open.over}?</h2>
      <div className="buckets">
        {BUCKETS.map((b, i) => (
          <button key={b} disabled={!!mine} aria-pressed={mine?.bucket === i} onClick={() => predict(b)}>{b} runs</button>
        ))}
      </div>
      <p role="status">{message}</p>
      <p className="muted">Right bucket 10 points, neighbouring bucket 3. Picks lock when the over starts.</p>
      <ul className="list">
        {[...picks].reverse().slice(0, 10).map((p) => (
          <li key={`${p.game}-${p.innings}-${p.over}`}>
            <span>Innings {p.innings}, over {p.over}: {BUCKETS[p.bucket]}</span>
            <strong>{p.points === null ? '⏳ pending' : p.points === 10 ? '🎉 +10' : p.points === 3 ? '👏 +3' : '💪 Try again'}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Leaders({ rows, me }: { rows: LeaderRow[]; me?: string }) {
  if (!rows.length) return <p className="empty">No points yet. Make the first prediction.</p>;
  return (
    <ol className="list">
      {rows.map((r, i) => (
        <li key={r.userId} className={r.userId === me ? 'me' : ''}>
          <span>{['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`} {r.name}</span><strong>{r.points} pts</strong>
        </li>
      ))}
    </ol>
  );
}

const EMOJIS = ['🏏', '🔥', '👏', '🎉', '😍', '😂', '😮', '😢', '💪', '🙌', '💛', '💙', '6️⃣', '4️⃣', '☝️', '🏆'];

export function Chat({ messages, session }: { messages: ChatMessage[]; session: Session }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const box = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [messages]);

  async function send(message: string) {
    if (!message.trim() || busy) return;
    setBusy(true);
    try {
      await api('/matches/demo/chat', { token: session.token, body: { text: message } });
      setText((current) => (current === message ? '' : current));
      setPicker(false);
      setError('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <ul className="chat" ref={box} aria-live="polite">
        {!messages.length && <li className="empty">No messages yet. Say hello 👋</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.userId === session.user.id ? 'bubble mine' : 'bubble'}>
            <strong>{m.userId === session.user.id ? 'You' : m.name}</strong>
            <span>{m.text}</span>
            <time>{new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
          </li>
        ))}
      </ul>
      <p role="alert" className="error">{error}</p>
      <div className="chips" aria-label="Quick reactions">
        {['🔥 What a shot!', '👏 Brilliant!', '☝️ Big wicket!', '💪 Come on!'].map((q) => (
          <button type="button" key={q} disabled={busy} onClick={() => send(q)}>{q}</button>
        ))}
      </div>
      {picker && (
        <div className="emoji-grid">
          {EMOJIS.map((e) => (
            <button type="button" key={e} aria-label={`Add ${e}`}
              onClick={() => { setText((t) => (t + e).slice(0, 300)); input.current?.focus(); }}>{e}</button>
          ))}
        </div>
      )}
      <form className="chat-form" onSubmit={(e: FormEvent) => { e.preventDefault(); send(text); }}>
        <button type="button" aria-label="Emoji picker" aria-expanded={picker} onClick={() => setPicker(!picker)}>😊</button>
        <input ref={input} aria-label="Chat message" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Cheer for your team…" />
        <button disabled={busy}>Send</button>
      </form>
    </section>
  );
}

const SUGGESTIONS = ['What is the score?', 'Who is the top scorer?', 'Which player is out?', 'Who is the best bowler?', 'How many sixes?'];

const VOICE_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone is blocked. Allow it from the icon in the address bar, then try again.',
  'service-not-allowed': 'This browser does not allow voice input. Try Chrome or Edge.',
  'no-speech': "I didn't hear anything. Tap the mic and speak right away.",
  'audio-capture': 'No microphone found.',
  network: 'Voice input needs internet and works best in Chrome or Edge.',
  'language-not-supported': 'Voice input is not available for English (India) here.',
};

export function Ask({ session }: { session: Session }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{ id: number; q: string; a: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const recognizer = useRef<any>(null);
  const asked = useRef(0);
  const Speech = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

  // Turn the microphone off when the fan leaves this tab.
  useEffect(() => () => recognizer.current?.abort(), []);

  async function ask(q: string) {
    if (!q.trim()) return;
    setBusy(true);
    let a: string;
    try {
      a = (await api<{ answer: string }>('/matches/demo/ask', { token: session.token, body: { question: q.slice(0, 200) } })).answer;
      setQuestion('');
    } catch (e) {
      a = (e as Error).message;
    }
    const id = ++asked.current;
    setHistory((h) => [{ id, q, a }, ...h].slice(0, 10));
    setBusy(false);
  }

  function toggleVoice() {
    if (listening) {
      recognizer.current?.stop(); // finishes and sends what was heard
      return;
    }
    const recognition = new Speech();
    recognizer.current = recognition;
    recognition.lang = 'en-IN';
    recognition.interimResults = true; // show words while the fan is speaking
    recognition.continuous = false;
    let heard = '';
    let failed = false;
    recognition.onresult = (e: any) => {
      heard = Array.from(e.results as ArrayLike<any>, (r) => r[0].transcript).join(' ').trim();
      setQuestion(heard);
    };
    recognition.onerror = (e: any) => {
      failed = true;
      if (e.error !== 'aborted') setVoiceNote(VOICE_ERRORS[e.error] ?? `Voice input failed (${e.error}).`);
    };
    recognition.onend = () => {
      setListening(false);
      if (failed) return;
      setVoiceNote(heard ? '' : VOICE_ERRORS['no-speech']);
      if (heard) ask(heard);
    };
    setQuestion('');
    setVoiceNote('Listening… speak your question.');
    setListening(true);
    recognition.start();
  }

  return (
    <section>
      <form onSubmit={(e) => { e.preventDefault(); ask(question); }}>
        <input aria-label="Your question" value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} placeholder="Who is the top scorer?" />
        {Speech && (
          <button type="button" onClick={toggleVoice} disabled={busy} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Ask by voice'}>
            {listening ? '⏹' : '🎤'}
          </button>
        )}
        <button disabled={busy || listening}>{busy ? '…' : 'Ask'}</button>
      </form>
      <p role="status" className="muted">{Speech ? voiceNote : 'Voice input is not supported in this browser. Use Chrome or Edge.'}</p>
      <div className="chips">
        {SUGGESTIONS.map((q) => <button type="button" key={q} disabled={busy || listening} onClick={() => ask(q)}>{q}</button>)}
      </div>
      <div aria-live="polite">
        {!history.length && <p className="empty">Ask about the score, players, wickets, run rate or any over.</p>}
        {history.map((h) => <div className="qa" key={h.id}><strong>{h.q}</strong><p>{h.a}</p></div>)}
      </div>
    </section>
  );
}