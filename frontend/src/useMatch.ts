// Live match state: snapshot over HTTP, then WebSocket from the last seq, with replay on reconnect.
import { useEffect, useState } from 'react';
import { api, storage } from './api.ts';
import type { Ball, ChatMessage, LeaderRow, Snapshot, Summary } from './api.ts';

export type Status = 'connecting' | 'live' | 'reconnecting';

export function useMatch() {
  const [balls, setBalls] = useState<Ball[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [status, setStatus] = useState<Status>('connecting');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let lastSeq = 0;
    let attempts = 0;

    const addBalls = (incoming: Ball[]) => {
      const fresh = incoming.filter((b) => b.seq > lastSeq);
      if (!fresh.length) return;
      lastSeq = fresh[fresh.length - 1].seq;
      const game = fresh[fresh.length - 1].game;
      setBalls((old) => [...old, ...fresh].filter((b) => b.game === game));
    };

    const applySnapshot = (s: Snapshot) => {
      lastSeq = s.lastSeq;
      setBalls(s.balls);
      setSummaries(s.summaries);
      setLoaded(true);
    };

    async function loadExtras() {
      const [c, l] = await Promise.all([
        api<{ messages: ChatMessage[] }>('/matches/demo/chat'),
        api<{ leaderboard: LeaderRow[] }>('/matches/demo/leaderboard'),
      ]);
      setChat(c.messages);
      setLeaders(l.leaderboard);
    }

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${protocol}://${location.host}/ws?matchId=demo&since=${lastSeq}`);
      ws.onmessage = (event) => {
        const m = JSON.parse(event.data);
        if (m.type === 'ready') {
          attempts = 0;
          setStatus('live');
          loadExtras().catch(() => {});
        } else if (m.type === 'ball') {
          // A skipped seq means something was lost: reconnect and replay.
          if (lastSeq && m.seq > lastSeq + 1) ws?.close();
          else addBalls([m]);
        } else if (m.type === 'commentary') {
          setBalls((old) => old.map((b) => (b.seq === m.seq ? { ...b, commentary: m.text } : b)));
        } else if (m.type === 'chat') {
          setChat((old) => [...old.filter((x) => x.id !== m.id), m].slice(-50));
        } else if (m.type === 'leaderboard') {
          setLeaders(m.leaderboard);
        } else if (m.type === 'summary') {
          setSummaries((old) => [...old.filter((s) => s.innings !== m.innings || s.game !== m.game), m]);
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        setStatus('reconnecting');
        // Exponential backoff with jitter, so thousands of fans do not return at the same instant.
        const delay = Math.min(10_000, 500 * 2 ** attempts++) * (0.5 + Math.random());
        timer = setTimeout(async () => {
          try {
            const s = await api<Snapshot>('/matches/demo');
            if (s.lastSeq < lastSeq) applySnapshot(s); // the server's data was reset
          } catch { /* still offline */ }
          if (!stopped) connect();
        }, delay);
      };
    }

    api<Snapshot>('/matches/demo')
      .then((s) => {
        applySnapshot(s);
        storage.set('snapshot', s);
      })
      .catch(() => {
        const saved = storage.get<Snapshot>('snapshot');
        if (saved) applySnapshot(saved);
        else setError('Could not reach the match. Retrying…');
        setLoaded(true);
      })
      .finally(() => {
        if (!stopped) connect();
      });

    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []);

  return { balls, chat, leaders, summaries, status, loaded, error: status === 'live' ? '' : error };
}
