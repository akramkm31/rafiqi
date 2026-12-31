import { describe, expect, it } from "vitest";
import type { PlanModule, Slot } from "./planning";
import { USUAL, weekOf } from "./freetime";
import { inputsKey, setup, weighed } from "./steps";

const slot: Slot = { id: "s", day: 1, from: 1020, to: 1200 };
const full: PlanModule = { id: "a", coef: 3, level: 3, date: "2027-01-12" };

describe("setup", () => {
  it("says what each module lacks, and counts it", () => {
    const s = setup([full, { id: "b", coef: 0, level: 2 }], { a: 3 }, true);
    expect(s).toMatchObject({ canPlan: true, lacks: { date: 1, coef: 1, level: 1 }, modules: [{ id: "b", missing: ["date", "coef", "level"] }] });
  });

  it("plans as soon as an exam has a date, with some free time", () => {
    expect(setup([], {}, true).canPlan).toBe(false);
    expect(setup([full], { a: 3 }, false).canPlan).toBe(false);
    expect(setup([{ id: "w", coef: 1, level: 1, waiting: true }], { w: 1 }, true)).toMatchObject({ canPlan: false, hasDate: false, modules: [] });
    expect(setup([full], { a: 3 }, true).canPlan).toBe(true);
  });
});

it("counts a coefficient not given as the average of the others", () => {
  expect(weighed([full, { ...full, id: "b", coef: 1 }, { ...full, id: "c", coef: 0 }]).map((m) => m.coef)).toEqual([3, 1, 2]);
  expect(weighed([{ ...full, coef: 0 }])[0].coef).toBe(1);
});

it("plans on the usual week until the student changes theirs, even to empty it", () => {
  expect(weekOf({ slots: [] })).toBe(USUAL);
  expect(new Set(USUAL.map((s) => s.day)).size).toBe(7);
  expect(weekOf({ slots: [slot] })).toEqual([slot]);
  expect(weekOf({ slots: [], ownWeek: true })).toEqual([]);
});

it("changes the key when a module, an exam or a free time changes, not when the order does", () => {
  const b: PlanModule = { id: "b", coef: 1, level: 1, date: "2027-01-20" };
  const rules = { slots: [slot], length: 45, perDay: 120 };
  const key = inputsKey([full, b], rules);
  expect(inputsKey([b, full], rules)).toBe(key);
  expect(inputsKey([full], rules)).not.toBe(key);
  expect(inputsKey([full, { ...b, date: "2027-01-21" }], rules)).not.toBe(key);
  expect(inputsKey([full, b], { ...rules, slots: [slot, { ...slot, id: "t", day: 2 }] })).not.toBe(key);
  expect(inputsKey([full, b], { ...rules, days: { "2027-01-10": [] } })).not.toBe(key);
  expect(inputsKey([full, b], { ...rules, length: 60 })).not.toBe(key);
});
