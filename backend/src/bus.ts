// Everything that must be shared between instances. In-process by default, Redis when REDIS_URL is set.
import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import { slidingWindow } from './ratelimit.ts';

export interface Bus {
  publish(channel: 'events' | 'cmd', payload: string): Promise<void>;
  subscribe(channel: 'events' | 'cmd', fn: (payload: string) => void): Promise<void>;
  isLeader(): Promise<boolean>;
  allow(key: string, limit: number, windowMs: number): Promise<boolean>;
  markViewers(): Promise<void>;
  hasViewers(): Promise<boolean>;
  close(): Promise<void>;
}

export function localBus(): Bus {
  const handlers = new Map<string, ((p: string) => void)[]>();
  const allow = slidingWindow();
  let seenAt = 0;
  return {
    async publish(channel, payload) { handlers.get(channel)?.forEach((fn) => fn(payload)); },
    async subscribe(channel, fn) { handlers.set(channel, [...(handlers.get(channel) ?? []), fn]); },
    async isLeader() { return true; },
    async allow(key, limit, windowMs) { return allow(key, limit, windowMs); },
    async markViewers() { seenAt = Date.now(); },
    async hasViewers() { return Date.now() - seenAt < 30_000; },
    async close() {},
  };
}

const RENEW = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end`;
const RELEASE = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;
const SLIDING = `
redis.call('zremrangebyscore', KEYS[1], 0, ARGV[1] - ARGV[2])
if redis.call('zcard', KEYS[1]) >= tonumber(ARGV[3]) then return 0 end
redis.call('zadd', KEYS[1], ARGV[1], ARGV[4])
redis.call('pexpire', KEYS[1], ARGV[2])
return 1`;

export async function redisBus(url: string): Promise<Bus> {
  const main = createClient({ url });
  const sub = main.duplicate();
  main.on('error', (e) => console.error('redis:', e.message));
  sub.on('error', (e) => console.error('redis:', e.message));
  await Promise.all([main.connect(), sub.connect()]);
  const id = randomUUID();
  return {
    async publish(channel, payload) { await main.publish(`krik:${channel}`, payload); },
    async subscribe(channel, fn) { await sub.subscribe(`krik:${channel}`, fn); },
    async isLeader() {
      if (await main.set('krik:leader', id, { NX: true, PX: 4000 })) return true;
      return (await main.eval(RENEW, { keys: ['krik:leader'], arguments: [id, '4000'] })) === 1;
    },
    async allow(key, limit, windowMs) {
      const result = await main.eval(SLIDING, {
        keys: [`krik:rate:${key}`],
        arguments: [String(Date.now()), String(windowMs), String(limit), randomUUID()],
      });
      return result === 1;
    },
    async markViewers() { await main.set('krik:viewers', '1', { PX: 30_000 }); },
    async hasViewers() { return (await main.get('krik:viewers')) !== null; },
    async close() {
      // Hand over leadership at once on a clean shutdown.
      await main.eval(RELEASE, { keys: ['krik:leader'], arguments: [id] }).catch(() => {});
      await Promise.all([main.quit(), sub.quit()]);
    },
  };
}
