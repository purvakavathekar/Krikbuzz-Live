export type Role = 'fan' | 'admin';
export interface User { id: string; email: string; name: string; role: Role; passwordHash: string; }

export interface Score {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  target: number | null;
}

export interface Ball {
  type: 'ball';
  matchId: string;
  seq: number;
  game: number;
  innings: 1 | 2;
  over: number; // 1-based
  legalInOver: number; // legal balls in this over after this delivery
  runsBat: number;
  extras: number;
  extraType: 'wide' | 'noball' | null;
  isLegal: boolean;
  wicket: boolean;
  dismissal?: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  overComplete: boolean;
  inningsEnd: boolean;
  score: Score;
  commentary: string | null;
  ts: number;
}

export interface ChatMessage { id: string; matchId: string; userId: string; name: string; text: string; ts: number; }
export interface Summary { matchId: string; game: number; innings: number; highlights: string[]; }
export interface LeaderRow { userId: string; name: string; points: number; }
export interface Prediction { game: number; innings: number; over: number; bucket: number; points: number | null; }
export interface Window { game: number; innings: number; over: number; }
