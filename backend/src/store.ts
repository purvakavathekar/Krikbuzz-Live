import { randomUUID } from 'node:crypto';
import { pointsFor } from './cricket.ts';
import type { Ball, ChatMessage, LeaderRow, Prediction, Role, Summary, User, Window } from './types.ts';

export interface Store {
  createUser(u: { email: string; name: string; role: Role; passwordHash: string }): Promise<User | null>;
  findUser(email: string): Promise<User | null>;
  insertBall(ball: Ball): Promise<void>;
  setCommentary(matchId: string, seq: number, text: string): Promise<void>;
  ballsSince(matchId: string, since: number): Promise<Ball[]>;
  gameBalls(matchId: string, game: number): Promise<Ball[]>;
  lastBall(matchId: string): Promise<Ball | null>;
  prune(matchId: string, beforeGame: number): Promise<void>;
  addPrediction(userId: string, matchId: string, w: Window, bucket: number): Promise<'ok' | 'duplicate' | 'locked'>;
  scoreOver(matchId: string, w: Window, actualBucket: number): Promise<number>;
  myPredictions(userId: string, matchId: string, game: number): Promise<Prediction[]>;
  leaderboard(matchId: string): Promise<LeaderRow[]>;
  addChat(m: Omit<ChatMessage, 'id' | 'ts'>): Promise<ChatMessage>;
  recentChat(matchId: string): Promise<ChatMessage[]>;
  addSummary(s: Summary): Promise<void>;
  summaries(matchId: string, game: number): Promise<Summary[]>;
  close(): Promise<void>;
}

export class MemoryStore implements Store {
  private users: User[] = [];
  private balls: Ball[] = [];
  private predictions: (Prediction & { userId: string; matchId: string })[] = [];
  private chat: ChatMessage[] = [];
  private summaryList: Summary[] = [];

  async createUser(u: { email: string; name: string; role: Role; passwordHash: string }) {
    if (this.users.some((x) => x.email === u.email)) return null;
    const user = { id: randomUUID(), ...u };
    this.users.push(user);
    return user;
  }
  async findUser(email: string) { return this.users.find((u) => u.email === email) ?? null; }
  async insertBall(ball: Ball) {
    if (this.balls.some((b) => b.matchId === ball.matchId && b.seq === ball.seq)) throw new Error('duplicate seq');
    this.balls.push(structuredClone(ball));
  }
  async setCommentary(matchId: string, seq: number, text: string) {
    const ball = this.balls.find((b) => b.matchId === matchId && b.seq === seq);
    if (ball) ball.commentary = text;
  }
  async ballsSince(matchId: string, since: number) {
    return this.balls.filter((b) => b.matchId === matchId && b.seq > since);
  }
  async gameBalls(matchId: string, game: number) {
    return this.balls.filter((b) => b.matchId === matchId && b.game === game);
  }
  async lastBall(matchId: string) { return this.balls.filter((b) => b.matchId === matchId).at(-1) ?? null; }
  async prune(matchId: string, beforeGame: number) {
    this.balls = this.balls.filter((b) => b.matchId !== matchId || b.game >= beforeGame);
  }
  async addPrediction(userId: string, matchId: string, w: Window, bucket: number) {
    if (this.balls.some((b) => b.matchId === matchId && b.game === w.game && b.innings === w.innings && b.over === w.over)) return 'locked';
    if (this.predictions.some((p) => p.userId === userId && p.matchId === matchId && same(p, w))) return 'duplicate';
    this.predictions.push({ userId, matchId, game: w.game, innings: w.innings, over: w.over, bucket, points: null });
    return 'ok';
  }
  async scoreOver(matchId: string, w: Window, actual: number) {
    const open = this.predictions.filter((p) => p.matchId === matchId && same(p, w) && p.points === null);
    for (const p of open) p.points = pointsFor(p.bucket, actual);
    return open.length;
  }
  async myPredictions(userId: string, matchId: string, game: number) {
    return this.predictions.filter((p) => p.userId === userId && p.matchId === matchId && p.game >= game);
  }
  async leaderboard(matchId: string) {
    const totals = new Map<string, number>();
    for (const p of this.predictions) {
      if (p.matchId === matchId) totals.set(p.userId, (totals.get(p.userId) ?? 0) + (p.points ?? 0));
    }
    return [...totals]
      .map(([userId, points]) => ({ userId, points, name: this.users.find((u) => u.id === userId)!.name }))
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
      .slice(0, 50);
  }
  async addChat(m: Omit<ChatMessage, 'id' | 'ts'>) {
    const message = { ...m, id: randomUUID(), ts: Date.now() };
    this.chat.push(message);
    if (this.chat.length > 500) this.chat.shift();
    return message;
  }
  async recentChat(matchId: string) { return this.chat.filter((m) => m.matchId === matchId).slice(-50); }
  async addSummary(s: Summary) { this.summaryList.push(s); }
  async summaries(matchId: string, game: number) {
    return this.summaryList.filter((s) => s.matchId === matchId && s.game === game);
  }
  async close() {}
}

const same = (a: Window, b: Window) => a.game === b.game && a.innings === b.innings && a.over === b.over;
