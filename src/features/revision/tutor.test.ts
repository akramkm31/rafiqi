import { describe, expect, it } from "vitest";
import {
  approachFor, courseFrom, evaluated, explained, freshMastery, mcqRight, nextNotion, progressOf, reopened, usableQuestions,
  type Course, type Mastery, type TNotion,
} from "./tutor";

const n = (id: string, p: Partial<TNotion> = {}): TNotion => ({ id, chapterId: "c1", name: id, priority: 2, complex: false, keyPoints: "", ...p });
const course: Course = {
  moduleId: "m", analysedAt: "2026-12-30", strategy: "", exerciseTypes: [],
  chapters: [{ id: "c1", title: "Limites" }, { id: "c2", title: "Dérivées" }],
  notions: [n("a", { priority: 1 }), n("b"), n("c", { chapterId: "c2", priority: 3 })],
};
const ids = () => { let k = 0; return () => `q${k++}`; };

describe("the learning loop", () => {
  it("follows the teaching order, and finishes a notion begun before starting another", () => {
    expect(nextNotion(course, {})?.id).toBe("a");
    const all = { b: explained(freshMastery("b")) };
    expect(nextNotion(course, all)?.id).toBe("b");
    const done = { a: { ...freshMastery("a"), state: "mastered" as const }, b: { ...freshMastery("b"), state: "mastered" as const }, c: { ...freshMastery("c"), state: "mastered" as const } };
    expect(nextNotion(course, done)).toBeUndefined();
  });

  it("validates a notion only when every answer of a full evaluation is right", () => {
    const m = explained(freshMastery("a"));
    expect(evaluated(m, [{ correct: true }, { correct: true }]).state).toBe("learning");
    expect(evaluated(m, [{ correct: true }, { correct: true }, { correct: false, gap: "confond limite et valeur" }]).state).toBe("learning");
    expect(evaluated(m, [{ correct: true }, { correct: true }, { correct: true }]).state).toBe("mastered");
  });

  it("keeps what was not understood for the next explanation, and forgets it once mastered", () => {
    let m = explained(freshMastery("a"));
    m = evaluated(m, [{ correct: true }, { correct: false, gap: "  signe de la dérivée " }, { correct: false }]);
    expect(m).toMatchObject({ failedRounds: 1, asked: 3, correct: 1, gaps: ["signe de la dérivée"] });
    m = evaluated(m, [{ correct: true }, { correct: true }, { correct: true }]);
    expect(m).toMatchObject({ state: "mastered", failedRounds: 1, asked: 6, correct: 4, gaps: [] });
    expect(reopened(m)).toMatchObject({ state: "learning", asked: 6 });
    expect(evaluated(m, [{ correct: false, gap: "x" }, { correct: false, gap: " x" }, { correct: true }]).gaps).toEqual(["x"]);
  });

  it("explains differently each time, and a complex notion step by step first", () => {
    const m = freshMastery("a");
    expect(approachFor(n("a"), m)).toBe("direct");
    expect(approachFor(n("a"), explained(m))).toBe("analogy");
    expect(approachFor(n("a"), explained(explained(m)))).toBe("steps");
    expect(approachFor(n("a", { complex: true }), m)).toBe("steps");
    expect(approachFor(n("a", { complex: true }), explained(m))).toBe("worked");
  });
});

describe("progress", () => {
  it("counts validated notions, weighted by priority, never time", () => {
    const all: Record<string, Mastery> = { a: { ...freshMastery("a"), state: "mastered", asked: 3, correct: 3 } };
    const p = progressOf(course, all);
    // a is essential (3), b important (2), c secondary (1).
    expect(p.percent).toBe(50);
    expect(p.mastered.map((x) => x.id)).toEqual(["a"]);
    expect(p.todo.map((x) => x.id)).toEqual(["b", "c"]);
    expect(p.successRate).toBe(100);
    expect(p.chapters).toEqual([{ chapter: course.chapters[0], mastered: 1, total: 2 }, { chapter: course.chapters[1], mastered: 0, total: 1 }]);
  });

  it("shows as weak a notion failed twice or with gaps left", () => {
    let b = explained(freshMastery("b"));
    b = evaluated(b, [{ correct: false, gap: "x" }, { correct: true }, { correct: true }]);
    const c = { ...freshMastery("c"), state: "learning" as const, failedRounds: 2 };
    const p = progressOf(course, { b, c });
    expect(p.weak.map((w) => w.notion.id)).toEqual(["b", "c"]);
    expect(p.successRate).toBe(67);
    expect(progressOf(course, {}).successRate).toBeUndefined();
  });
});

describe("questions", () => {
  it("keeps only usable questions and checks a choice without AI", () => {
    const qs = usableQuestions([
      { kind: "mcq", q: "2+2 ?", choices: ["3", "4"], answer: 1, explain: "" },
      { kind: "mcq", q: "bad", choices: ["a", "b"], answer: 2 },
      { kind: "mcq", q: "dup", choices: ["a", "a"], answer: 0 },
      { kind: "open", q: "Définis une limite.", expected: "…", explain: "" },
      { kind: "open", q: "no expected" },
      "junk", null,
    ], ids());
    expect(qs.map((q) => q.q)).toEqual(["2+2 ?", "Définis une limite."]);
    const mcq = qs[0];
    expect(mcq.kind === "mcq" && mcqRight(mcq, 1)).toBe(true);
    expect(mcq.kind === "mcq" && mcqRight(mcq, 0)).toBe(false);
  });
});

describe("courseFrom", () => {
  it("keeps the teaching order, caps sizes and drops empty chapters", () => {
    const c = courseFrom({
      strategy: " Limites d'abord. ", exerciseTypes: ["calculer une limite", " "],
      chapters: [
        { title: "Limites", notions: [{ name: "Limite finie", priority: 0, complex: false, keyPoints: "x".repeat(2_000) }, { name: "  ", priority: 2, complex: true, keyPoints: "" }] },
        { title: "Vide", notions: [] },
        { title: "Dérivées", notions: [{ name: "Dérivée", priority: 9, complex: true, keyPoints: "f'", exercise: " TD1 ex2 " }] },
      ],
    }, "m", ids(), new Date("2026-12-30T10:00:00Z"));
    expect(c.chapters.map((x) => x.title)).toEqual(["Limites", "Dérivées"]);
    expect(c.notions.map((x) => [x.name, x.priority, x.chapterId])).toEqual([["Limite finie", 1, c.chapters[0].id], ["Dérivée", 3, c.chapters[1].id]]);
    expect(c.notions[0].keyPoints).toHaveLength(1_200);
    expect(c.notions[1].exercise).toBe("TD1 ex2");
    expect(c).toMatchObject({ strategy: "Limites d'abord.", exerciseTypes: ["calculer une limite"], moduleId: "m" });
  });
});
