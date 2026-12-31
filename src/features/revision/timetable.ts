import type { Module } from "@/features/hub/grades";
import type { HubEvent } from "@/lib/storage";
import { sameName } from "./names";
import { toMinutes } from "./planning";
import { withExam } from "./state";

/**
 * The student's exam timetable, read from a file. The AI only copies what is printed; the dates are checked here, and
 * nothing is added before the student has looked at each line.
 */
export interface RawExam { name: string; day: number | null; month: number | null; year: number | null; time: string | null; group: string | null; coef: number | null }
export interface ExamRow { name: string; date: string; time: string; group: string; coef: number }

const MAX_ROWS = 60;
const two = (n: number) => String(n).padStart(2, "0");

/** A date that exists, or nothing: 31 February is a misreading, not an exam. */
function realDate(year: number, month: number, day: number) {
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? d : undefined;
}

/** Without a printed year, the one that puts the exam closest to today: a "12/01" read in December is next January. */
function dateOf(r: RawExam, today: Date): string {
  if (!r.day || !r.month) return "";
  const y = today.getFullYear();
  const found = (r.year ? [r.year < 100 ? 2000 + r.year : r.year] : [y - 1, y, y + 1])
    .map((year) => realDate(year, r.month!, r.day!)).filter((d) => d !== undefined)
    .sort((a, b) => Math.abs(a.getTime() - today.getTime()) - Math.abs(b.getTime() - today.getTime()))[0];
  return found ? `${found.getFullYear()}-${two(found.getMonth() + 1)}-${two(found.getDate())}` : "";
}

/** "8h30", "08:30" or "8h" as "08:30"; anything else is left for the student to fill in. */
function timeOf(time: string | null): string {
  const m = /^\s*(\d{1,2})\s*[:hH.]\s*(\d{2})?/.exec(time ?? "");
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return "";
  return `${two(Number(m[1]))}:${m[2] ?? "00"}`;
}

/** "Tous" is no group: such an exam stays when the student keeps only their own. */
const groupOf = (group: string | null) => { const g = (group ?? "").trim().slice(0, 60); return /^(tous|toutes|tout|all|everyone|الكل|الجميع|-+)( les (groupes|sections))?$/i.test(g) ? "" : g; };

/** The lines to show the student, in order of date, those without a readable date last. */
export function cleanTimetable(raw: RawExam[], today: Date): ExamRow[] {
  const seen = new Set<string>();
  return raw.flatMap((r) => {
    const row = {
      name: r.name.trim().replace(/\s+/g, " ").slice(0, 80), date: dateOf(r, today), time: timeOf(r.time),
      group: groupOf(r.group), coef: r.coef && r.coef >= 1 && r.coef <= 20 ? r.coef : 0,
    };
    const id = JSON.stringify([sameName(row.name), row.date, row.time, row.group]);
    if (!row.name || seen.has(id)) return [];
    seen.add(id);
    return [row];
  }).sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || (a.time ? toMinutes(a.time) : 0) - (b.time ? toMinutes(b.time) : 0)).slice(0, MAX_ROWS);
}

/** Modules chosen on two lines, for two groups for instance: only the student knows which exam is theirs. */
export function twice(rows: ExamRow[]): string[] {
  const names = rows.map((r) => sameName(r.name));
  return [...new Set(rows.filter((r, i) => names.indexOf(names[i]) !== i).map((r) => r.name))];
}

/**
 * The student's modules and calendar with these exams. A module already there gets its new date, a coefficient if it had none, and keeps the rest; a
 * new one has no coefficient unless it was printed, so that the first step asks for it.
 */
export function addExams(modules: Module[], events: HubEvent[], rows: ExamRow[], newId: () => string) {
  const nextModules = [...modules];
  let nextEvents = events;
  for (const row of rows) {
    let mod = nextModules.find((m) => sameName(m.name) === sameName(row.name));
    if (!mod) { mod = { id: newId(), name: row.name, coef: row.coef }; nextModules.push(mod); }
    // Not known until now, for a module made from its course: the file says it.
    else if (!mod.coef && row.coef) { const known: Module = { ...mod, coef: row.coef }; nextModules[nextModules.indexOf(mod)] = known; mod = known; }
    if (row.date) nextEvents = withExam(nextEvents, mod, row.date, row.time);
  }
  return { modules: nextModules, events: nextEvents };
}
