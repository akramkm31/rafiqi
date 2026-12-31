import { describe, expect, it } from "vitest";
import { defaultHub, type HubEvent } from "@/lib/storage";
import { clash, draftError, emptyDraft, emptyPart, partsOf, withExams, type ExamPart } from "./exams";
import { makePlan, nextExam, type Slot } from "./planning";
import { emptyRevision, planModules } from "./state";
import { setup } from "./steps";

const part = (p: Partial<ExamPart>): ExamPart => ({ ...emptyPart, ...p });
const now = new Date(2027, 0, 1, 8, 0);
const algebra = { id: "a", name: "Algèbre", coef: 4 };
const slots: Slot[] = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ id: `s${day}`, day, from: 1020, to: 1200 }));
const written = part({ date: "2027-01-10", time: "09:00", end: "11:00", place: "Amphi B" }), lab = part({ date: "2027-01-20", kind: "practical" });

describe("the exams of a module", () => {
  it("keeps several exams, in order, and replaces them without touching the rest", () => {
    const other: HubEvent = { id: "rev-ab", date: "2027-01-03", type: "exam", title: "Autre" };
    const events = withExams([other], algebra, [lab, written, part({})]);
    expect(events).toHaveLength(3);
    expect(partsOf(events, "a")).toEqual([written, lab]);
    expect(withExams(events, algebra, [])).toEqual([other]);
  });

  it("plans the day before each exam, and stays free during both", () => {
    const list = planModules({ ...defaultHub, events: withExams([], algebra, [written, lab]) }, [algebra]);
    expect(list[0]).toMatchObject({ date: "2027-01-20", exams: [{ date: "2027-01-10" }, { date: "2027-01-20" }] });
    expect(nextExam(list[0], "2027-01-01")).toBe("2027-01-10");
    expect(nextExam(list[0], "2027-01-11")).toBe("2027-01-20");
    let n = 0;
    const days = makePlan(list, { slots, length: 45, perDay: 120 }, [], now, () => String(n++)).sessions.map((s) => s.date);
    expect(days).toContain("2027-01-09");
    expect(days).toContain("2027-01-19");
    expect(days).not.toContain("2027-01-20");
  });
});

describe("what the student does not know yet", () => {
  const hub = (unknown: typeof emptyRevision.unknown, events: HubEvent[] = []) => ({ ...defaultHub, events, revision: { ...emptyRevision, unknown } });
  const chemistry = { id: "c", name: "Chimie", coef: 0 };

  it("asks for a date and a coefficient until the student says they are unknown", () => {
    const events = withExams([], algebra, [written]);
    const check = (unknown: typeof emptyRevision.unknown) => setup(planModules(hub(unknown, events), [algebra, chemistry]), { a: 1, c: 1 }, true);
    expect(check({}).modules).toEqual([{ id: "c", missing: ["date", "coef"] }]);
    expect(check({ c: { date: true, coef: true } })).toMatchObject({ modules: [], canPlan: true });
  });

  it("counts an unknown coefficient as an average one, and a known one as it is", () => {
    const list = planModules(hub({ c: { coef: true }, a: { coef: true } }), [algebra, { ...algebra, id: "b", coef: 2 }, chemistry]);
    expect(list.map((m) => m.coef)).toEqual([4, 2, 3]);
  });

  it("does not plan when no exam has a date", () => {
    expect(setup(planModules(hub({ a: { date: true } }), [algebra]), { a: 1 }, true)).toMatchObject({ canPlan: false });
  });
});

describe("typing mistakes", () => {
  it("needs a name, not already in the list, and an end after the start", () => {
    expect(draftError(emptyDraft, [])).toBe("name");
    expect(draftError({ ...emptyDraft, name: " algebre" }, ["Algèbre"])).toBe("double");
    expect(draftError({ ...emptyDraft, name: "Chimie", parts: [part({ time: "10:00", end: "09:00" })] }, [])).toBe("end");
    expect(draftError({ ...emptyDraft, name: "Chimie" }, ["Algèbre"])).toBeUndefined();
  });

  it("notices two exams at the same time", () => {
    const others = [{ name: "Algèbre", parts: [written] }];
    expect(clash(part({ date: "2027-01-10", time: "10:30" }), others)).toBe("Algèbre");
    expect(clash(part({ date: "2027-01-10", time: "11:00" }), others)).toBeUndefined();
    expect(clash(part({ date: "2027-01-11", time: "09:00" }), others)).toBeUndefined();
    expect(clash(part({ date: "2027-01-10" }), others)).toBeUndefined();
  });
});
