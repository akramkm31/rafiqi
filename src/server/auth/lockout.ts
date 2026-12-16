/** 5 tries per IP + matricule, 20 per IP, then a 15 minute lock. */
export const LOCK_MS = 15 * 60_000;
export const PAIR_LIMIT = 5;
export const IP_LIMIT = 20;

export interface Attempts { count: number; firstAt: Date; lockedUntil: Date | null }

/** Counts a try BEFORE the credentials are checked, so parallel requests cannot slip past the limit. */
export function countAttempt(prev: Attempts | undefined, now: Date, limit: number): { allowed: boolean; state: Attempts } {
  if (prev?.lockedUntil && prev.lockedUntil > now) return { allowed: false, state: prev };
  const stale = !prev || prev.lockedUntil !== null || now.getTime() - prev.firstAt.getTime() > LOCK_MS;
  const count = stale ? 1 : prev.count + 1;
  return {
    allowed: true,
    state: { count, firstAt: stale ? now : prev.firstAt, lockedUntil: count >= limit ? new Date(now.getTime() + LOCK_MS) : null },
  };
}

/** Gives one try back after a successful login, so a shared campus IP is not locked by success. */
export function releaseAttempt(prev: Attempts, limit: number): Attempts {
  const count = Math.max(0, prev.count - 1);
  return { ...prev, count, lockedUntil: count >= limit ? prev.lockedUntil : null };
}
