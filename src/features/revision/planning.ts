import { addDays, dayDiff, iso, parseISO } from "@/lib/demo";

/**
 * Works out a revision plan with fixed rules, no AI: same input, same plan. Times are minutes after midnight, dates
 * are "YYYY-MM-DD", both on the student's own clock.
 */
export type Level = 1 | 2 | 3;
export type Status = "planned" | "done" | "hard" | "missed";
/** Free time that comes back every week. `day`: 0 is Sunday. */
export interface Slot { id: string; day: number; from: number; to: number }
export interface Session {
  id: string; moduleId: string; date: string; start: number; length: number; status: Status;
  /** Placed or moved by the student: a new plan never touches it. */
  fixed?: boolean;
}
export interface ExamTime { date: string; time?: string; end?: string }
/**
 * `date`, `time` and `end` are those of the exam, or of the last one when there are several: `exams` then holds them all.
 * Without a time, the whole day is left free. `waiting`: the date is not announced, so the module is left out of the plan.
 */
export interface PlanModule { id: string; coef: number; level: Level; date?: string; time?: string; end?: string; exams?: ExamTime[]; waiting?: boolean }
export const examTimes = (m: PlanModule): ExamTime[] => m.exams ?? (m.date ? [{ date: m.date, time: m.time, end: m.end }] : []);
/** The next exam from today on, or the last one when all are over. */
export const nextExam = (m: PlanModule, today: string) => examTimes(m).find((e) => e.date >= today)?.date ?? m.date;
/** `days`: the free time of one date, in place of that weekday's: an empty list is a day off. */
export interface Rules { slots: Slot[]; days?: Record<string, [number, number][]>; length: number; perDay: number }

/** No revision at night, whatever the free time says. */
export const DAY_START = 6 * 60;
export const DAY_END = 23 * 60;
export const BREAK = 15;
/** One place in seven stays empty, to absorb what goes wrong. */
const MARGIN = 7;
/** The way to the exam, the exam and the way back; from its end when it is known. */
const EXAM_BEFORE = 120, EXAM_AFTER = 240, WAY_BACK = 120;
const SAME_MODULE_PER_DAY = 2;
/** The other module takes the next place when it needs at least this share of the time the first one needs. */
const TURN = 0.8;
/** A module is seen again at least this often, even while a closer exam takes most of the time. */
const MAX_GAP_DAYS = 4;
const HORIZON_DAYS = 180;
const LEVEL_WEIGHT: Record<Level, number> = { 1: 1, 2: 1.5, 3: 2 };

export const toMinutes = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
/** Without an hour, an exam is taken to be during the day: the night before it is when the assistant is needed most. */
const EXAM_FROM = 8 * 60, EXAM_TO = 17 * 60;
/** An exam under way: no help then. Until its end, or four hours when that is not given. */
export function duringOwnExam(modules: PlanModule[], now: Date): boolean {
  const at = minutesOf(now);
  return modules.some((m) => examTimes(m).some((e) => {
    if (e.date !== iso(now)) return false;
    const from = e.time ? toMinutes(e.time) : EXAM_FROM;
    return at >= from && at < (!e.time ? EXAM_TO : e.end ? toMinutes(e.end) : from + 240);
  }));
}
export const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export const byTime = (a: Session, b: Session) => a.date.localeCompare(b.date) || a.start - b.start;
export const isOver = (s: Session, now: Date) => s.date < iso(now) || (s.date === iso(now) && s.start + s.length <= minutesOf(now));
const hasStarted = (s: Pick<Session, "date" | "start">, now: Date) => s.date < iso(now) || (s.date === iso(now) && s.start < minutesOf(now));

/** Still to come: the only sessions a new plan may replace. */
export const isComing = (s: Session, now: Date) => s.status === "planned" && !hasStarted(s, now);

/** Sessions of a module stop the day before its exam. */
const beforeExam = (m: PlanModule, date: string) => !!m.date && date < m.date;

function duringExam(modules: PlanModule[], date: string, start: number, end: number) {
  return modules.some((m) => examTimes(m).some((e) => {
    if (e.date !== date) return false;
    if (!e.time) return true;
    const at = toMinutes(e.time);
    return start < (e.end ? toMinutes(e.end) + WAY_BACK : at + EXAM_AFTER) && end > at - EXAM_BEFORE;
  }));
}

/** The free time of a date, inside the allowed hours, overlaps merged. */
export function freeRanges({ slots, days }: Pick<Rules, "slots" | "days">, date: string): [number, number][] {
  const out: [number, number][] = [];
  const day = parseISO(date).getDay();
  const ranges = (days?.[date] ?? slots.filter((s) => s.day === day).map((s): [number, number] => [s.from, s.to])).map(([from, to]): [number, number] => [Math.max(from, DAY_START), Math.min(to, DAY_END)]);
  for (const [from, to] of ranges.filter(([a, b]) => a < b).sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/** Every place where a session could go, in order of time. */
function places(modules: PlanModule[], rules: Rules, taken: Session[], now: Date) {
  const out: { date: string; start: number }[] = [];
  const { length, perDay } = rules;
  const last = modules.reduce((d, m) => (m.date && m.date > d ? m.date : d), "");
  if (length <= 0) return out;
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const date = iso(addDays(now, i));
    if (date >= last) break;
    const today = taken.filter((s) => s.date === date).sort(byTime);
    let used = today.reduce((n, s) => n + s.length, 0);
    for (const [from, to] of freeRanges(rules, date)) {
      let start = from;
      while (start + length <= to && used + length <= perDay) {
        const at = start;
        const clash = today.find((s) => at < s.start + s.length + BREAK && at + length + BREAK > s.start);
        if (clash) { start = clash.start + clash.length + BREAK; continue; }
        if (!hasStarted({ date, start }, now) && !duringExam(modules, date, start, start + length)) {
          out.push({ date, start });
          used += length;
          start += length + BREAK;
        } else start += 15;
      }
    }
  }
  return out;
}

export interface Plan {
  sessions: Session[];
  /** Modules with an exam to come and not one session: the free time is not enough. */
  without: string[];
}

/**
 * `known` are the sessions the student already has. Those behind us, answered or placed by hand stay as they are; the
 * others are dropped and worked out again. A session done counts for its module, a hard one for half, a missed one
 * for nothing: the module gets the time back.
 */
export function makePlan(modules: PlanModule[], rules: Rules, known: Session[], now: Date, newId: () => string): Plan {
  const active = modules.filter((m) => m.date && m.date > iso(now));
  const kept = known.filter((s) => !isComing(s, now) || s.fixed);
  const count = new Map(active.map((m) => [m.id, 0]));
  const add = (id: string, n: number) => { if (count.has(id)) count.set(id, count.get(id)! + n); };
  for (const s of kept) {
    if (s.status === "done" || (s.status === "planned" && !isOver(s, now))) add(s.moduleId, s.length / rules.length);
    else if (s.status === "hard") add(s.moduleId, s.length / rules.length / 2);
  }

  // The day before an exam is never given up to the margin: it is the session that counts most.
  const eves = new Set(active.flatMap((m) => examTimes(m).map((e) => iso(addDays(parseISO(e.date), -1)))));
  let counted = 0;
  const free = places(modules, rules, kept, now).filter((p) => eves.has(p.date) || counted++ % MARGIN !== MARGIN - 1);
  const sameDay = new Map<string, number>();
  for (const s of kept) sameDay.set(`${s.date} ${s.moduleId}`, (sameDay.get(`${s.date} ${s.moduleId}`) ?? 0) + 1);

  // From the last place to the first: late places can only serve late exams, so the early ones are left to the exams
  // that come first and each module still gets its share.
  const need = (m: PlanModule) => (Math.max(m.coef, 0.5) * LEVEL_WEIGHT[m.level]) / (2 * count.get(m.id)! + 1);
  const sessions: Session[] = [];
  const next = new Map(active.map((m) => [m.id, m.date!]));
  const gap = (m: PlanModule, date: string) => dayDiff(parseISO(next.get(m.id)!), parseISO(date));
  /** The session placed just before, in this backwards walk: the one that follows in time. */
  let after: { date: string; moduleId: string } | undefined;
  for (const { date, start } of free.reverse()) {
    const open = active.filter((m) => beforeExam(m, date));
    const fresh = open.filter((m) => (sameDay.get(`${date} ${m.id}`) ?? 0) < SAME_MODULE_PER_DAY);
    const list = fresh.length ? fresh : open;
    if (!list.length) continue;
    const tomorrow = iso(addDays(parseISO(date), 1));
    // The day before its exam, a module gets the latest place of the day if it has none yet.
    const eve = list.find((m) => examTimes(m).some((e) => e.date === tomorrow) && !sameDay.get(`${date} ${m.id}`));
    const forgotten = list.filter((m) => gap(m, date) >= MAX_GAP_DAYS);
    const pool = forgotten.length ? forgotten : list;
    const best = pool.reduce((a, b) => (need(b) > need(a) ? b : a));
    // Two modules in turn rather than the same one twice in a row, unless the other one needs much less time.
    const others = pool.filter((m) => m.id !== best.id);
    const second = others.length ? others.reduce((a, b) => (need(b) > need(a) ? b : a)) : undefined;
    const turn = after?.date === date && after.moduleId === best.id && second && need(second) >= TURN * need(best);
    const m = eve ?? (turn ? second : best);
    after = { date, moduleId: m.id };
    add(m.id, 1);
    next.set(m.id, date);
    sameDay.set(`${date} ${m.id}`, (sameDay.get(`${date} ${m.id}`) ?? 0) + 1);
    sessions.push({ id: newId(), moduleId: m.id, date, start, length: rules.length, status: "planned" });
  }
  const all = [...kept, ...sessions].sort(byTime);
  const coming = new Set(all.filter((s) => s.status === "planned" && !isOver(s, now)).map((s) => s.moduleId));
  return { sessions: all, without: active.filter((m) => !coming.has(m.id)).map((m) => m.id) };
}

export type Problem = "night" | "past" | "exam" | "overlap";

/** Why a session cannot go where the student puts it. */
export function problem(s: Session, others: Session[], modules: PlanModule[], now: Date): Problem | undefined {
  const end = s.start + s.length;
  if (s.start < DAY_START || end > DAY_END) return "night";
  if (hasStarted(s, now)) return "past";
  const m = modules.find((x) => x.id === s.moduleId);
  if ((m?.date && !beforeExam(m, s.date)) || duringExam(modules, s.date, s.start, end)) return "exam";
  if (others.some((o) => o.id !== s.id && o.date === s.date && s.start < o.start + o.length && end > o.start)) return "overlap";
}

/** Minutes worked and still to come, for one module. */
export function progress(sessions: Session[], moduleId: string) {
  let done = 0, left = 0;
  for (const s of sessions) if (s.moduleId === moduleId) {
    if (s.status === "done" || s.status === "hard") done += s.length;
    else if (s.status === "planned") left += s.length;
  }
  return { done, left };
}
