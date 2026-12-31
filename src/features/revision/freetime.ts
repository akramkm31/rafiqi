import { DAY_END, DAY_START, type Slot } from "./planning";

/**
 * The student's free time: parts of the day tapped on a week, then changed on one date when that day is different (an
 * exam, a family event). Times are minutes after midnight, `day` 0 is Sunday. Fixed rules, no AI.
 */
export type Range = [from: number, to: number];
export const PARTS = { early: [6 * 60, 8 * 60], morning: [8 * 60, 12 * 60], afternoon: [14 * 60, 18 * 60], evening: [19 * 60, DAY_END] } satisfies Record<string, Range>;
export type Part = keyof typeof PARTS;
export const PART_NAMES = Object.keys(PARTS) as Part[];

/** In order, without overlaps. */
export function merged(ranges: Range[]): Range[] {
  const out: Range[] = [];
  for (const [from, to] of [...ranges].filter(([a, b]) => a < b).sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}
export const cut = (ranges: Range[], [from, to]: Range): Range[] =>
  merged(ranges.flatMap(([a, b]): Range[] => (b <= from || a >= to ? [[a, b]] : [[a, Math.min(b, from)], [Math.max(a, to), b]])));

export const hasPart = (ranges: Range[], part: Part) => merged(ranges).some(([a, b]) => a <= PARTS[part][0] && b >= PARTS[part][1]);
export const togglePart = (ranges: Range[], part: Part) => (hasPart(ranges, part) ? cut(ranges, PARTS[part]) : merged([...ranges, PARTS[part]]));

export const weekRanges = (slots: Slot[], day: number): Range[] => merged(slots.filter((s) => s.day === day).map((s): Range => [s.from, s.to]));
/** The week with this day's free time in place of the earlier one. */
export const withDay = (slots: Slot[], day: number, ranges: Range[]): Slot[] =>
  [...slots.filter((s) => s.day !== day), ...merged(ranges).map(([from, to]) => ({ id: `w-${day}-${from}`, day, from, to }))];

/**
 * The week a plan is made from until the student gives their own: evenings, more on Friday and Saturday. Never asked for
 * first, always open to change.
 */
export const USUAL: Slot[] = [
  ...[0, 1, 2, 3, 4].flatMap((d) => withDay([], d, [PARTS.evening])),
  ...withDay([], 5, [PARTS.afternoon, PARTS.evening]), ...withDay([], 6, [PARTS.morning, PARTS.afternoon]),
];
/** `ownWeek`: the student changed the week, even to empty it. */
export const weekOf = (r: { slots: Slot[]; ownWeek?: boolean }) => (r.slots.length || r.ownWeek ? r.slots : USUAL);

export const minutesIn = (ranges: Range[]) => merged(ranges).reduce((n, [a, b]) => n + b - a, 0);

export type MomentError = "end" | "night" | "short";
/** Why a moment cannot be used. Midnight is 24:00: from 17:00 to midnight is a good evening, revised until 23:00. */
export function momentError([from, to]: Range, length: number): MomentError | undefined {
  if (to <= from) return "end";
  const usable = Math.min(to, DAY_END) - Math.max(from, DAY_START);
  if (usable >= length) return undefined;
  return to - from >= length ? "night" : "short";
}
