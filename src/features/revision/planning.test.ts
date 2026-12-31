import { describe, expect, it } from "vitest";
import { addDays, iso, parseISO } from "@/lib/demo";
import { BREAK, DAY_END, DAY_START, duringOwnExam, makePlan, problem, progress, toMinutes, toTime, type PlanModule, type Rules, type Session, type Slot } from "./planning";

/** Friday 1 January 2027, 10:00. */
const now = new Date(2027, 0, 1, 10, 0);
const day = (n: number) => iso(addDays(now, n));
const ids = () => { let n = 0; return () => `s${n++}`; };
const everyDay = (from: string, to: string) => Array.from({ length: 7 }, (_, d) => ({ id: `d${d}`, day: d, from: toMinutes(from), to: toMinutes(to) }));
const rules = (p: Partial<Rules> = {}): Rules => ({ slots: everyDay("17:00", "20:00"), length: 45, perDay: 120, ...p });
const mod = (id: string, p: Partial<PlanModule> = {}): PlanModule => ({ id, coef: 1, level: 1, date: day(14), ...p });
const plan = (modules: PlanModule[], r = rules(), known: Session[] = [], at = now) => makePlan(modules, r, known, at, ids());
const count = (list: Session[], id: string) => list.filter((s) => s.moduleId === id).length;
const session = (p: Partial<Session> = {}): Session => ({ id: "x", moduleId: "a", date: day(1), start: 1020, length: 45, status: "planned", ...p });

describe("the student's own exam", () => {
  const during = (p: Partial<PlanModule>, h: number, m = 0) => duringOwnExam([mod("a", { date: day(0), ...p })], new Date(2027, 0, 1, h, m));
  it("without an hour, leaves the assistant open the night before and in the evening", () => {
    expect([0, 3, 7, 8, 12, 16, 17, 21].map((h) => during({}, h))).toEqual([false, false, false, true, true, true, false, false]);
  });
  it("closes it from the start to the end, or for four hours", () => {
    expect([during({ time: "09:00" }, 8, 59), during({ time: "09:00" }, 9), during({ time: "09:00" }, 12, 59), during({ time: "09:00" }, 13)]).toEqual([false, true, true, false]);
    expect([during({ time: "09:00", end: "10:30" }, 10, 29), during({ time: "09:00", end: "10:30" }, 10, 30)]).toEqual([true, false]);
    expect(during({ date: day(1) }, 12)).toBe(false);
  });
});

describe("revision planning", () => {
  it("stays in the free time, with breaks, under the daily limit", () => {
    const { sessions } = plan([mod("a"), mod("b")]);
    expect(sessions.length).toBeGreaterThan(10);
    const days = sessions.reduce((m, s) => m.set(s.date, [...(m.get(s.date) ?? []), s]), new Map<string, Session[]>());
    for (const list of days.values()) {
      expect(list.reduce((n, s) => n + s.length, 0)).toBeLessThanOrEqual(120);
      list.forEach((s, i) => {
        expect(s.start).toBeGreaterThanOrEqual(1020);
        expect(s.start + s.length).toBeLessThanOrEqual(1200);
        if (i) expect(s.start - (list[i - 1].start + list[i - 1].length)).toBeGreaterThanOrEqual(BREAK);
      });
    }
  });

  it("never plans at night, even when the student says they are free", () => {
    const { sessions } = plan([mod("a")], rules({ slots: everyDay("00:00", "23:59"), perDay: 2000 }));
    expect(Math.min(...sessions.map((s) => s.start))).toBeGreaterThanOrEqual(DAY_START);
    expect(Math.max(...sessions.map((s) => s.start + s.length))).toBeLessThanOrEqual(DAY_END);
    expect(plan([mod("a")], rules({ slots: everyDay("23:00", "23:59") })).sessions).toEqual([]);
  });

  it("gives more time to a hard module and to a high coefficient", () => {
    const { sessions } = plan([mod("easy"), mod("hard", { level: 3 }), mod("heavy", { coef: 4 })]);
    expect(count(sessions, "hard")).toBeGreaterThan(count(sessions, "easy"));
    expect(count(sessions, "heavy")).toBeGreaterThan(count(sessions, "hard"));
    expect(count(sessions, "easy")).toBeGreaterThan(0);
  });

  it("shares the time fairly when one exam comes much earlier", () => {
    const { sessions } = plan([mod("soon", { date: day(6) }), mod("late", { date: day(12) })]);
    expect(Math.abs(count(sessions, "soon") - count(sessions, "late"))).toBeLessThanOrEqual(2);
  });

  it("does not leave a module aside until the closer exam is over", () => {
    const { sessions } = plan([mod("soon", { date: day(12), coef: 5 }), mod("late", { date: day(18) })]);
    const dates = sessions.filter((s) => s.moduleId === "late").map((s) => parseISO(s.date).getTime() / 86_400_000);
    expect(dates[0] - now.getTime() / 86_400_000).toBeLessThan(5);
    dates.forEach((d, i) => { if (i) expect(d - dates[i - 1]).toBeLessThanOrEqual(5); });
    expect(count(sessions.filter((s) => s.date < day(12)), "soon")).toBeGreaterThan(count(sessions.filter((s) => s.date < day(12)), "late"));
  });

  it("stops the day before the exam and keeps the hours around other exams free", () => {
    const { sessions } = plan([mod("a", { date: day(5), time: "15:00" }), mod("b", { date: day(9) }), mod("c")]);
    expect(sessions.filter((s) => s.moduleId === "a").every((s) => s.date < day(5))).toBe(true);
    expect(sessions.some((s) => s.date === day(5) && s.start < toMinutes("19:00"))).toBe(false);
    expect(sessions.some((s) => s.date === day(9))).toBe(false);
  });

  it("leaves a margin", () => {
    const one = rules({ slots: everyDay("17:00", "17:45") });
    // 14 places: the day before the exam is kept, one of the 13 others is left empty.
    expect(plan([mod("a", { date: day(14) })], one).sessions).toHaveLength(13);
  });

  it("does not use time that has gone today", () => {
    const { sessions } = plan([mod("a")], rules({ slots: everyDay("08:00", "11:00") }));
    expect(sessions.filter((s) => s.date === day(0)).every((s) => s.start >= 600)).toBe(true);
  });

  it("says which module has no session", () => {
    expect(plan([mod("a", { date: day(1) }), mod("b")], rules({ slots: [{ id: "x", day: addDays(now, 3).getDay(), from: 1020, to: 1080 }] })).without).toEqual(["a"]);
    expect(plan([mod("a", { date: undefined })])).toEqual({ sessions: [], without: [] });
    expect(plan([mod("a", { date: day(-3) })])).toEqual({ sessions: [], without: [] });
  });

  it("plans again after a missed session, and touches neither the past nor what the student placed", () => {
    const later = new Date(2027, 0, 4, 21, 0);
    const first = plan([mod("a"), mod("b")]).sessions;
    const marked = first.map((s) => (s.date < iso(later) ? { ...s, status: s.moduleId === "a" ? "missed" as const : "done" as const } : s));
    const placed = session({ id: "mine", date: day(6), start: 900, fixed: true });
    const again = plan([mod("a"), mod("b")], rules(), [...marked, placed], later).sessions;
    expect(again).toContainEqual(placed);
    for (const s of marked.filter((x) => x.status !== "planned")) expect(again).toContainEqual(s);
    const coming = again.filter((s) => s.status === "planned" && s.date > iso(later));
    expect(count(coming, "a")).toBeGreaterThan(count(coming, "b"));
  });

  it("gives a hard session part of its time back", () => {
    const past = (status: Session["status"]) => Array.from({ length: 6 }, (_, i) => session({ id: `p${i}`, date: day(-1 - i), status }));
    const left = (status: Session["status"]) => count(plan([mod("a"), mod("b")], rules(), past(status)).sessions.filter((s) => s.status === "planned"), "a");
    expect(left("hard")).toBeGreaterThan(left("done"));
    expect(left("missed")).toBeGreaterThan(left("hard"));
  });

  it("is the same twice, and survives odd input", () => {
    expect(plan([mod("a"), mod("b")])).toEqual(plan([mod("a"), mod("b")]));
    expect(plan([mod("a")], rules({ length: 0 })).sessions).toEqual([]);
    expect(plan([mod("a", { coef: 0 })]).sessions.length).toBeGreaterThan(0);
    expect(plan([mod("a", { date: "9999-12-31" })]).sessions.length).toBeLessThan(400);
  });
});

describe("a session placed by hand", () => {
  const modules = [mod("a", { date: day(5), time: "09:00" }), mod("b", { date: day(9) })];
  it("is refused at night, in the past, on or after its exam, and over another", () => {
    const check = (p: Partial<Session>, others: Session[] = []) => problem(session(p), others, modules, now);
    expect(check({})).toBeUndefined();
    expect(check({ start: toMinutes("22:30") })).toBe("night");
    expect(check({ start: toMinutes("05:00") })).toBe("night");
    expect(check({ date: day(0), start: 540 })).toBe("past");
    expect(check({ date: day(5) })).toBe("exam");
    expect(check({ moduleId: "b", date: day(5), start: 540 })).toBe("exam");
    expect(check({ moduleId: "b", date: day(5), start: 1020 })).toBeUndefined();
    expect(check({}, [session({ id: "y", start: 1050 })])).toBe("overlap");
    expect(check({}, [session()])).toBeUndefined();
  });
});

it("adds up the progress and writes times", () => {
  expect(progress([session({ status: "done" }), session({ status: "hard" }), session({ status: "missed" }), session()], "a")).toEqual({ done: 90, left: 45 });
  expect(toTime(toMinutes("07:05"))).toBe("07:05");
  expect(iso(parseISO(day(3)))).toBe(day(3));
});

describe("the day before an exam, and turns", () => {
  const mods: PlanModule[] = [
    { id: "AN", coef: 4, level: 3, date: "2027-01-12" },
    { id: "PH", coef: 3, level: 2, date: "2027-01-14" },
    { id: "AL", coef: 2, level: 1, date: "2027-01-18" },
  ];
  const slots: Slot[] = [0, 1, 2, 3, 4, 6].map((day) => ({ id: `s${day}`, day, from: 17 * 60, to: 20 * 60 }));
  let n = 0;
  const plan = makePlan(mods, { slots, length: 45, perDay: 120 }, [], new Date(2026, 11, 30, 10, 30), () => `x${n++}`).sessions;

  it("always gives a module a session the day before its exam, when that day has free time", () => {
    expect(plan.some((s) => s.date === "2027-01-11" && s.moduleId === "AN")).toBe(true);
    expect(plan.some((s) => s.date === "2027-01-13" && s.moduleId === "PH")).toBe(true);
    expect(plan.some((s) => s.date === "2027-01-17" && s.moduleId === "AL")).toBe(true);
  });

  it("alternates two modules of the same weight within a day", () => {
    let k = 0;
    const even = makePlan([{ id: "x", coef: 2, level: 2, date: "2027-01-20" }, { id: "y", coef: 2, level: 2, date: "2027-01-21" }],
      { slots, length: 45, perDay: 120 }, [], new Date(2026, 11, 30, 10, 30), () => `y${k++}`).sessions;
    const twice = even.filter((s, i) => i > 0 && even[i - 1].date === s.date && even[i - 1].moduleId === s.moduleId);
    expect(twice).toEqual([]);
  });
});
