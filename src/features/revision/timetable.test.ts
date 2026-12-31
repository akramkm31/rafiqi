import { describe, expect, it } from "vitest";
import { addExams, cleanTimetable, twice, type ExamRow, type RawExam } from "./timetable";

const today = new Date(2026, 11, 30);
const raw = (p: Partial<RawExam>): RawExam => ({ name: "Analyse 1", day: 12, month: 1, year: 2027, time: "08:30", group: null, coef: null, ...p });
const row = (p: Partial<ExamRow> = {}): ExamRow => ({ name: "Analyse 1", date: "2027-01-12", time: "08:30", group: "", coef: 0, ...p });

describe("cleanTimetable", () => {
  it("finds the year when none is printed, and leaves out a date that does not exist", () => {
    expect(cleanTimetable([raw({ year: null })], today)[0].date).toBe("2027-01-12");
    expect(cleanTimetable([raw({ year: null, month: 12, day: 28 })], today)[0].date).toBe("2026-12-28");
    expect(cleanTimetable([raw({ year: 27 })], today)[0].date).toBe("2027-01-12");
    expect(cleanTimetable([raw({ day: 31, month: 2 })], today)[0].date).toBe("");
    expect(cleanTimetable([raw({ day: null })], today)[0].date).toBe("");
  });

  it("reads the usual ways to write an hour, and nothing else", () => {
    const time = (t: string | null) => cleanTimetable([raw({ time: t })], today)[0].time;
    expect(["8h30", "08:30 - 10:00", "13h", "25:00", "matin", null].map(time)).toEqual(["08:30", "08:30", "13:00", "", "", ""]);
  });

  it("sorts by date, puts unreadable dates last and drops repeats and empty names", () => {
    const rows = cleanTimetable([raw({ name: "Chimie", day: null }), raw({ name: "Physique", day: 14 }), raw({}), raw({ name: " analyse  1" }), raw({ name: " " })], today);
    expect(rows.map((r) => r.name)).toEqual(["Analyse 1", "Physique", "Chimie"]);
  });
});

describe("addExams", () => {
  it("dates a module already there, adds the others without inventing a coefficient", () => {
    const { modules, events } = addExams([{ id: "a", name: "ANALYSE 1", coef: 4 }], [], [row(), row({ name: "Algèbre", date: "2027-01-14", time: "" }), row({ name: "Chimie", date: "", coef: 2 })], () => "new");
    expect(modules).toEqual([{ id: "a", name: "ANALYSE 1", coef: 4 }, { id: "new", name: "Algèbre", coef: 0 }, { id: "new", name: "Chimie", coef: 2 }]);
    expect(events.map((e) => [e.id, e.date, e.time])).toEqual([["rev-a", "2027-01-12", "08:30"], ["rev-new", "2027-01-14", undefined]]);
  });

  it("names a module chosen for two groups", () => {
    expect(twice([row({ group: "G1" }), row({ name: "Algèbre" }), row({ name: "analyse 1", group: "G2" })])).toEqual(["analyse 1"]);
    expect(twice([row(), row({ name: "Algèbre" })])).toEqual([]);
  });
});

describe("what the file says about groups and coefficients", () => {
  const raw = (name: string, group: string | null, coef: number | null) => ({ name, day: 17, month: 1, year: 2027, time: "9h", group, coef });
  it("does not take \"tous\" for a group", () => {
    expect(cleanTimetable([raw("A", "tous", 1), raw("B", "Tous les groupes", 1), raw("C", "G2", 1)], new Date(2026, 11, 31)).map((r) => r.group)).toEqual(["", "", "G2"]);
  });
  it("gives a module its coefficient only when it had none", () => {
    const rows = cleanTimetable([raw("Analyse 1", null, 5), raw("Anglais", null, 2)], new Date(2026, 11, 31));
    const { modules } = addExams([{ id: "a", name: "Analyse 1", coef: 0 }, { id: "b", name: "Anglais", coef: 1 }], [], rows, () => "x");
    expect(modules.map((m) => m.coef)).toEqual([5, 1]);
  });
});
