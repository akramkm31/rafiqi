/**
 * One switch per map server: after some failures in a row the server is left alone for a while, then a single request
 * tries it again. Spares a server in trouble, and spares students the wait for it.
 */
export function createBreaker(failures = 3, restMs = 60_000) {
  const state = new Map<string, { failed: number; until: number; trying: boolean }>();
  return {
    /** Whether the server may be asked now. After the rest, only one caller gets a yes until it reports back. */
    allows(url: string, now = Date.now()): boolean {
      const s = state.get(url);
      if (!s || s.failed < failures) return true;
      if (now < s.until || s.trying) return false;
      s.trying = true;
      return true;
    },
    ok(url: string) { state.delete(url); },
    fail(url: string, now = Date.now()) {
      const failed = (state.get(url)?.failed ?? 0) + 1;
      state.set(url, { failed, until: now + restMs, trying: false });
    },
    /** The request was given up for another reason: says nothing about the server. */
    skip(url: string) { const s = state.get(url); if (s) s.trying = false; },
  };
}
