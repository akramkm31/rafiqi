/** In-memory sliding-window counter, for a single Node process. The try is counted before any slow work. */
export function createLimiter(limit: number, windowMs: number, maxKeys = 50_000) {
  const hits = new Map<string, number[]>();
  const live = (key: string, now: number) => (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  const makeRoom = (now: number) => {
    if (hits.size < maxKeys) return;
    for (const [k, times] of hits) if (now - times[times.length - 1] >= windowMs) hits.delete(k);
    // Still full: drop the oldest keys only. Clearing everything would reset every lock at once.
    for (const k of hits.keys()) { if (hits.size < maxKeys) break; hits.delete(k); }
  };

  return {
    /** Counts one try. False when the key has used all of them. */
    take(key: string, now = Date.now()): boolean {
      const recent = live(key, now);
      if (recent.length >= limit) return false;
      makeRoom(now);
      hits.delete(key); // re-inserted last, so the oldest keys come first
      hits.set(key, [...recent, now]);
      return true;
    },
    /** Gives the latest try back, after a success. */
    release(key: string) {
      const times = hits.get(key);
      if (!times) return;
      if (times.length <= 1) hits.delete(key);
      else hits.set(key, times.slice(0, -1));
    },
  };
}
