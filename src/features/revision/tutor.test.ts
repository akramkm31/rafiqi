import { describe, expect, it } from "vitest";
import { batches, kindOf,
  approachFor, courseFrom, mergeCourse, dueDate, dueReviews, evaluated, explained, freshMastery, fullEvaluation, PAUSE_AFTER, postponed, mcqRight, nextNotion, progressOf, reopened, usableQuestions,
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

  it("asks again only about the mistakes, until each one is made up for", () => {
    const raw = (n: number, point = false) => Array.from({ length: n }, (_, i) => ({ kind: "mcq", q: `Q${i}`, choices: ["A", "B"], answer: 0, explain: "", ...(point && { point: i }) }));
    const answers = (qs: ReturnType<typeof usableQuestions>) => Object.fromEntries(qs.map((q) => [q.id, 0]));
    const marks = (...ok: boolean[]) => ok.map((correct) => ({ correct, gap: correct ? "" : "confond" }));
    let k = 0;
    const id = () => `q${k++}`, day = new Date(2027, 0, 4);
    // 3 out of 5: two mistakes are left.
    const first = usableQuestions(raw(5), id);
    let m = evaluated(explained(freshMastery("a")), marks(true, false, true, false, true), day, undefined, { questions: first, answers: answers(first) });
    expect(m).toMatchObject({ state: "learning", gaps: ["confond"] });
    expect(m.redo!.map((x) => x.id)).toEqual([first[1].id, first[3].id]);
    // One question for each, whatever else the model wrote.
    const second = usableQuestions([...raw(3, true), ...raw(1, true), ...raw(1)], id, undefined, m.redo);
    expect(second.map((q) => q.of)).toEqual([first[1].id, first[3].id]);
    m = evaluated(m, marks(true, false), day, undefined, { questions: second, answers: answers(second) });
    expect(m).toMatchObject({ state: "learning", asked: 7, correct: 4 });
    expect(m.redo!.map((x) => x.id)).toEqual([second[1].id]);
    // One question is enough here: the four others were already right.
    const third = usableQuestions(raw(1, true), id, undefined, m.redo);
    const last = evaluated(m, marks(true), day, undefined, { questions: third, answers: answers(third) });
    expect(last).toMatchObject({ state: "mastered", gaps: [], redo: undefined, due: "2027-01-05" });
    // A mistake that got no question is not forgotten.
    const two = { ...m, redo: [...m.redo!, { id: "other", q: "Q", right: "A", given: "B", gap: "signe" }] };
    expect(evaluated(two, marks(true), day, undefined, { questions: third, answers: answers(third) })).toMatchObject({ state: "learning", gaps: ["signe"] });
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
    ], ids(), () => 0);
    expect(qs.map((q) => q.q)).toEqual(["2+2 ?", "Définis une limite."]);
    const mcq = qs[0];
    if (mcq.kind !== "mcq") throw new Error("a choice question was expected");
    // The choices were mixed: the right one is still the right one, at its new place.
    expect(mcq.choices).toEqual(["4", "3"]);
    expect([mcqRight(mcq, 0), mcqRight(mcq, 1), mcqRight(mcq, undefined)]).toEqual([true, false, false]);
    expect(fullEvaluation([mcq, mcq, mcq])).toBe(false);
    expect(fullEvaluation([mcq, mcq, qs[1]])).toBe(true);
    expect(fullEvaluation(qs)).toBe(false);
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

describe("spaced recall and breaks", () => {
  const today = new Date(2027, 0, 5, 10);
  const all3 = [{ correct: true }, { correct: true }, { correct: true }];

  it("brings a mastered notion back after 1, 3, 7 then 14 days", () => {
    let m = evaluated(explained(freshMastery("a")), all3, today);
    expect(m).toMatchObject({ state: "mastered", reviews: 0, due: "2027-01-06" });
    expect(dueReviews(course, { a: m }, today)).toEqual([]);
    expect(dueReviews(course, { a: m }, new Date(2027, 0, 6)).map((x) => x.id)).toEqual(["a"]);
    m = evaluated(m, all3, new Date(2027, 0, 6));
    expect(m).toMatchObject({ reviews: 1, due: "2027-01-09" });
    m = evaluated(m, all3, new Date(2027, 0, 9));
    expect(m.due).toBe("2027-01-16");
    m = evaluated(evaluated(m, all3, new Date(2027, 0, 16)), all3, new Date(2027, 0, 30));
    expect(m.due).toBe("2027-02-13");
  });

  it("sends a forgotten notion back to learning, with what was forgotten", () => {
    const m = evaluated(evaluated(explained(freshMastery("a")), all3, today), [{ correct: false, gap: "oublie la condition" }, { correct: true }, { correct: true }], today);
    expect(m).toMatchObject({ state: "learning", reviews: 0, due: undefined, gaps: ["oublie la condition"] });
  });

  it("lets the student set a notion aside after several tries, and teaches it after the others", () => {
    let a = explained(freshMastery("a"));
    for (let i = 0; i < PAUSE_AFTER; i++) a = evaluated(a, [{ correct: false }, { correct: true }, { correct: true }], today);
    expect(a.streak).toBe(PAUSE_AFTER);
    a = postponed(a);
    expect(nextNotion(course, { a })?.id).toBe("b");
    const done = { ...freshMastery("x"), state: "mastered" as const };
    expect(nextNotion(course, { a, b: { ...done, notionId: "b" }, c: { ...done, notionId: "c" } })?.id).toBe("a");
    expect(evaluated(a, all3, today)).toMatchObject({ later: false, streak: 0, state: "mastered" });
  });

  it("counts due recalls in the progress", () => {
    const a = { ...freshMastery("a"), state: "mastered" as const, due: "2027-01-04" };
    expect(progressOf(course, { a }, today).due.map((x) => x.id)).toEqual(["a"]);
  });
});

describe("recalls before the exam", () => {
  const today = new Date(2027, 0, 5);
  it("never plans a recall after the exam: the day before is the last one", () => {
    expect(dueDate(0, today, "2027-01-20")).toBe("2027-01-06");
    expect(dueDate(2, today, "2027-01-10")).toBe("2027-01-09");
    expect(dueDate(1, today, "2027-01-08")).toBe("2027-01-07");
    expect(dueDate(3, new Date(2027, 1, 27), "2027-03-01")).toBe("2027-02-28");
  });
  it("plans none when no day is left", () => {
    expect(dueDate(0, today, "2027-01-06")).toBeUndefined();
    expect(evaluated(explained(freshMastery("a")), [{ correct: true }, { correct: true }, { correct: true }], today, "2027-01-06")).toMatchObject({ state: "mastered", due: undefined });
  });
});

describe("a second analysis", () => {
  const made: Course = { ...course, chapters: [{ id: "x1", title: "limites" }], notions: [n("new", { name: "A", chapterId: "x1" }), n("new2", { name: "Continuité", chapterId: "x1" })] };
  it("keeps the mastery of a notion found again, and drops the others when every file was read", () => {
    expect(mergeCourse(made, course, false).notions.map((x) => x.id)).toEqual(["a", "new2"]);
    expect(mergeCourse(made, undefined, false)).toBe(made);
  });
  it("adds what new files say to the earlier notions, and puts new ones in the chapter of the same name", () => {
    const more = { ...made, notions: [{ ...made.notions[0], keyPoints: "méthode du TD", exercise: "ex 3" }, made.notions[1]] };
    const old = { ...course, notions: course.notions.map((x) => (x.id === "a" ? { ...x, keyPoints: "définition" } : x)) };
    const c = mergeCourse(more, old, true);
    expect(c.notions.map((x) => [x.id, x.chapterId])).toEqual([["a", "c1"], ["b", "c1"], ["c", "c2"], ["new2", "c1"]]);
    expect(c.notions[0]).toMatchObject({ keyPoints: "définition\nméthode du TD", exercise: "ex 3" });
    expect(c.chapters.map((x) => x.id)).toEqual(["c1", "c2"]);
  });
});

it("guesses the kind of a file from its name", () => {
  expect(["Chap1 Limites.pdf", "TD2.pdf", "td-3_corrigé.pdf", "Série 4.pdf", "سلسلة 1.pdf", "etude.pdf"].map(kindOf)).toEqual(["course", "td", "td_solution", "td", "td", "course"]);
});

it("splits any number of files into requests that fit", () => {
  const files = [6, 6, 6, 1, 14].map((size) => ({ size }));
  expect(batches(files, 14).map((b) => b.map((f) => f.size))).toEqual([[6, 6], [6, 1], [14]]);
  expect(batches([], 14)).toEqual([]);
});
