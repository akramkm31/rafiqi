import { byTime, type Session } from "./planning";

/** What helps inside a session, without any AI: notions in order of priority, own flashcards, a timer. */
export type Priority = 1 | 2 | 3;
/** 1 essential, 2 important, 3 secondary. */
export interface Notion { id: string; moduleId: string; name: string; priority: Priority }
export interface Card { id: string; moduleId: string; front: string; back: string; /** Last try; undefined before the first one. */ known?: boolean }

/**
 * Gives each coming session of a module one notion, the essential ones first. Notions that find no session are
 * returned, so that the student sees what is left out. Sessions beyond the last notion start again from the top:
 * a second look later on.
 */
export function assignNotions(sessions: Session[], notions: Notion[]) {
  const bySession = new Map<string, string>(), leftOut: Notion[] = [];
  for (const moduleId of new Set(notions.map((n) => n.moduleId))) {
    const list = notions.filter((n) => n.moduleId === moduleId).sort((a, b) => a.priority - b.priority);
    const places = sessions.filter((s) => s.moduleId === moduleId).sort(byTime);
    places.forEach((s, i) => bySession.set(s.id, list[i % list.length].name));
    leftOut.push(...list.slice(places.length));
  }
  return { bySession, leftOut };
}

/** Cards not known come first, then those never tried, then the known ones. */
export const reviewOrder = (cards: Card[]) => [...cards].sort((a, b) => rank(a) - rank(b));
const rank = (c: Card) => (c.known === false ? 0 : c.known === undefined ? 1 : 2);

export const PRESETS = [[25, 5], [15, 5], [45, 10]] as const;
/**
 * The timer keeps the moment it ends, not a count: it stays right after sleep, a hidden tab or a reload.
 * `endsAt` is set while it runs, `left` while it is paused (milliseconds).
 */
export interface Timer { preset: number; rest: boolean; endsAt?: number; left?: number }
export const newTimer = (preset = 0, rest = false): Timer => ({ preset, rest });
export const duration = (t: Timer) => PRESETS[t.preset][t.rest ? 1 : 0] * 60_000;
export const remaining = (t: Timer, now: number) => Math.max(0, Math.min(duration(t), t.endsAt ? t.endsAt - now : t.left ?? duration(t)));
export const start = (t: Timer, now: number): Timer => ({ preset: t.preset, rest: t.rest, endsAt: now + remaining(t, now) });
export const pause = (t: Timer, now: number): Timer => ({ preset: t.preset, rest: t.rest, left: remaining(t, now) });
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
