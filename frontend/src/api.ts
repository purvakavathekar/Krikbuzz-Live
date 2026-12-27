// Types come from the server, so the two sides cannot drift apart.
import type { Ball, LeaderRow, Prediction, Summary, ChatMessage } from '../../backend/src/types.ts';
export type { Ball, LeaderRow, Prediction, Summary, ChatMessage };

export interface Snapshot { balls: Ball[]; lastSeq: number; summaries: Summary[]; }
export interface Session { token: string; user: { id: string; name: string; role: string }; }

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const storage = {
  get<T>(key: string): T | null {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
  },
  set(key: string, value: unknown) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* storage can be blocked */ }
  },
};

export async function api<T>(path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.body ? 'POST' : 'GET',
    headers: {
      'content-type': 'application/json',
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // An expired or old login: sign the user out so they can log in again.
    if (res.status === 401 && options.token) {
      storage.set('session', null);
      window.dispatchEvent(new Event('session-expired'));
    }
    throw new ApiError(res.status, data.error ?? 'Cannot reach the server');
  }
  return data as T;
}
