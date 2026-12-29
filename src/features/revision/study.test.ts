import { describe, expect, it } from "vitest";
import type { Session } from "./planning";
import { assignNotions, clock, newTimer, pause, remaining, reviewOrder, start, type Notion } from "./study";

const s = (id: string, date: string, moduleId = "a"): Session => ({ id, moduleId, date, start: 1020, length: 45, status: "planned" });
const n = (name: string, priority: 1 | 2 | 3, moduleId = "a"): Notion => ({ id: name, moduleId, name, priority });

describe("notions", () => {
  it("gives the essential ones the first sessions and names what is left out", () => {
    const { bySession, leftOut } = assignNotions([s("2", "2027-01-03"), s("1", "2027-01-02")], [n("detail", 3), n("core", 1), n("useful", 2), n("other", 1, "b")]);
    expect([bySession.get("1"), bySession.get("2")]).toEqual(["core", "useful"]);
    expect(leftOut.map((x) => x.name)).toEqual(["detail", "other"]);
  });
  it("comes back to the top when there are more sessions than notions", () => {
    const { bySession, leftOut } = assignNotions([s("1", "2027-01-02"), s("2", "2027-01-03"), s("3", "2027-01-04")], [n("core", 1), n("useful", 2)]);
    expect([...bySession.values()]).toEqual(["core", "useful", "core"]);
    expect(leftOut).toEqual([]);
  });
});

it("shows first the cards that were not known", () => {
  const card = (id: string, known?: boolean) => ({ id, moduleId: "a", front: id, back: id, known });
  expect(reviewOrder([card("yes", true), card("new"), card("no", false)]).map((c) => c.id)).toEqual(["no", "new", "yes"]);
});

it("keeps the timer right across a pause and a long sleep", () => {
  const running = start(newTimer(), 1_000);
  expect(clock(remaining(running, 61_000))).toBe("24:00");
  const stopped = pause(running, 61_000);
  expect(remaining(stopped, 9_999_999)).toBe(24 * 60_000);
  expect(remaining(start(stopped, 100_000), 100_000 + 24 * 60_000 + 5)).toBe(0);
  expect(clock(remaining(newTimer(0, true), 0))).toBe("05:00");
});
