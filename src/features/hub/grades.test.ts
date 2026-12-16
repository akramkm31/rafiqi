import { describe, expect, it } from "vitest";
import { examNeeded, moduleAverage, overall, type Module } from "./grades";

const m = (p: Partial<Module>): Module => ({ id: "a", name: "A", coef: 1, ...p });

describe("grades", () => {
  it("weights the exam against the mean of TD and TP", () => {
    expect(moduleAverage(m({ td: 12, tp: 16, exam: 9 }), 0.6)).toBe(11);
    expect(moduleAverage(m({ exam: 9 }), 0.6)).toBe(9);
    expect(moduleAverage(m({ td: 12 }), 0.6)).toBeUndefined();
  });

  it("gives the exam mark that reaches 10, without float drift", () => {
    expect(examNeeded(m({ td: 10 }), 0.6)).toBe(10);
    expect(examNeeded(m({ td: 16 }), 0.6)).toBe(6);
    expect(examNeeded(m({ td: 20 }), 0.4)).toBe(0);
    expect(examNeeded(m({ td: 0 }), 0.4)).toBe(25);
    expect(examNeeded(m({}), 0.6)).toBe(10);
  });

  it("averages by coefficient and skips modules without an exam", () => {
    expect(overall([m({ exam: 8, coef: 1 }), m({ exam: 14, coef: 2 }), m({ td: 20, coef: 5 })], 0.6)).toBe(12);
    expect(overall([], 0.6)).toBeUndefined();
  });
});
