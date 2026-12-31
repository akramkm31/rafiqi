import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { buildAlerts } from "@/features/alerts/alerts";
import { defaultHub, type HubState } from "@/lib/storage";
import { toIcs } from "./ics";
import type { Session } from "./planning";
import { accept, emptyRevision, planModules, sessionEvents, withExam } from "./state";

const storage = () => {
  const values = new Map<string, string>();
  return { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => void values.set(k, v), removeItem: (k: string) => void values.delete(k) };
};
beforeEach(() => { vi.stubGlobal("window", {}); vi.stubGlobal("localStorage", storage()); vi.stubGlobal("sessionStorage", storage()); });
afterEach(() => vi.unstubAllGlobals());

const now = new Date(2027, 0, 1, 10, 0);
const s = (id: string, date: string, p: Partial<Session> = {}): Session => ({ id, moduleId: "a", date, start: 1020, length: 45, status: "planned", ...p });

it("writes an exam once in the calendar, moves it and removes it", () => {
  const algebra = { id: "a", name: "Algèbre" };
  const other = { id: "u1", date: "2027-01-02", type: "sport" as const, title: "Foot" };
  let events = withExam([other], algebra, "2027-01-10", "09:00");
  events = withExam(events, algebra, "2027-01-12", "");
  expect(events).toEqual([other, { id: "rev-a", date: "2027-01-12", time: undefined, type: "exam", title: "Algèbre" }]);
  expect(planModules({ ...defaultHub, events }, [{ ...algebra, coef: 3 }])).toEqual([{ id: "a", coef: 3, level: 2, date: "2027-01-12", time: undefined }]);
  expect(withExam(events, algebra, "", "")).toEqual([other]);
});

it("changes the plan only when the student accepts, and keeps what is behind them", () => {
  const done = s("1", "2026-12-30", { status: "done" }), waiting = s("2", "2026-12-31"), old = s("3", "2027-01-03"), fresh = s("4", "2027-01-04");
  const r = { ...emptyRevision, sessions: [done, waiting, old], proposal: [fresh, s("5", "2026-12-31")] };
  expect(accept(r, now)).toEqual({ ...r, sessions: [done, waiting, fresh], proposal: undefined, proposalKey: undefined });
  expect(accept(emptyRevision, now)).toBe(emptyRevision);
});

it("shows accepted sessions in the calendar and warns the day before, never for a proposal or a deleted module", () => {
  sessionStorage.setItem("rafiqi.tools.v1", JSON.stringify({ grades: [{ id: "a", name: "Algèbre", coef: 1 }] }));
  const sessions = [s("1", "2027-01-01"), s("2", "2027-01-02"), s("3", "2027-01-05"), s("4", "2027-01-02", { moduleId: "gone" }), s("5", "2027-01-01", { status: "missed" })];
  const hub: HubState = { ...defaultHub, showDemo: false, revision: { ...emptyRevision, sessions, proposal: [s("9", "2027-01-02")] } };
  expect(sessionEvents(hub).map((e) => e.id)).toEqual(["1", "2", "3"]);
  expect(buildAlerts(hub, new Date(2027, 0, 1), "fr").map((a) => a.id)).toEqual(["rv-1", "rv-2"]);
});

it("writes a calendar file with an alarm, safe text and short lines", () => {
  const ics = toIcs([{ session: s("1", "2027-01-02"), title: "Révision : Droit; civil, " + "مراجعة ".repeat(20) }], now);
  expect(ics).toContain("DTSTART:20270102T170000\r\nDTEND:20270102T174500\r\n");
  expect(ics).toContain("TRIGGER:-PT15M");
  expect(ics).toContain("Droit\\; civil\\,");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});
