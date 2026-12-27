/** Sliding window: at most `limit` allowed events per key in any `windowMs`. */
export function slidingWindow(now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return (key: string, limit: number, windowMs: number): boolean => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
    const ok = recent.length < limit;
    if (ok) recent.push(t);
    hits.set(key, recent);
    return ok;
  };
}
