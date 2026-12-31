import { describe, expect, it } from "vitest";
import type { PlanModule, Slot } from "./planning";
import { inputsKey, setup } from "./steps";

const slot: Slot = { id: "s", day: 1, from: 1020, to: 1200 };
const full: PlanModule = { id: "a", coef: 3, level: 3, date: "2027-01-12" };

describe("setup", () => {
  it("starts with the modules, and asks for nothing else while there are none", () => {
    expect(setup([], {}, [slot], false)).toMatchObject({ step: 1, hasModules: false, canPlan: false });
  });

  it("does not plan while a module lacks its exam date, coefficient or chosen difficulty", () => {
    const list: PlanModule[] = [full, { id: "b", coef: 0, level: 2 }];
    const s = setup(list, { a: 3 }, [slot], false);
    expect(s.step).toBe(1);
    expect(s.canPlan).toBe(false);
    expect(s.modules).toEqual([{ id: "b", missing: ["date", "coef", "level"] }]);
  });

  it("asks for free time once every module is complete", () => {
    expect(setup([full], { a: 3 }, [], false)).toMatchObject({ step: 2, canPlan: false });
  });

  it("allows a plan only with every module complete and some free time, then opens the documents", () => {
    expect(setup([full], { a: 3 }, [slot], false)).toMatchObject({ step: 3, canPlan: true });
    expect(setup([full], { a: 3 }, [slot], true)).toMatchObject({ step: 4, canPlan: true });
  });
});

describe("inputsKey", () => {
  it("changes when a module, an exam or a free time changes, not when the order does", () => {
    const b: PlanModule = { id: "b", coef: 1, level: 1, date: "2027-01-20" };
    const key = inputsKey([full, b], [slot], 45, 120);
    expect(inputsKey([b, full], [slot], 45, 120)).toBe(key);
    expect(inputsKey([full], [slot], 45, 120)).not.toBe(key);
    expect(inputsKey([full, { ...b, date: "2027-01-21" }], [slot], 45, 120)).not.toBe(key);
    expect(inputsKey([full, b], [slot, { ...slot, id: "t", day: 2 }], 45, 120)).not.toBe(key);
    expect(inputsKey([full, b], [slot], 60, 120)).not.toBe(key);
  });
});
