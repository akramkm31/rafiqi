"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, inputBase } from "@/components/ui";
import { c, Note, Section } from "@/features/hub/kit";
import { iso } from "@/lib/demo";
import type { Lang } from "@/lib/types";
import { K, T, X } from "../texts";
import { cleanTimetable, twice, type ExamRow, type RawExam } from "../timetable";
import { FileRead } from "./FileRead";

type Line = ExamRow & { mine: boolean };

/**
 * Fills the modules from the university's exam timetable. The lines read are only a draft: the student corrects them,
 * keeps their own, and adds them. The file is not kept.
 */
export function ExamImport({ lang, now, onAdd, onCancel }: { lang: Lang; now: Date; onAdd: (rows: ExamRow[]) => void; onCancel: () => void }) {
  const [lines, setLines] = useState<Line[]>();
  const today = iso(now);

  const change = (i: number, p: Partial<Line>) => setLines(lines?.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const mine = lines?.filter((l) => l.mine && l.name.trim()) ?? [];
  const double = twice(mine);
  const groups = [...new Set(lines?.map((l) => l.group).filter(Boolean))];
  const tick = (on: (l: Line) => boolean) => setLines(lines?.map((l) => ({ ...l, mine: on(l) })));

  return (
    <Section title={X.title[lang]}>
      {!lines && (
        <>
          <p className="text-sm text-ink-700">{X.text[lang]}</p>
          <FileRead<{ exams?: RawExam[] }> lang={lang} onRead={(reply) => {
            const rows = cleanTimetable(reply.exams ?? [], now);
            if (!rows.length) return X.nothing[lang];
            setLines(rows.map((r) => ({ ...r, mine: !r.date || r.date > today })));
          }} />
          <button type="button" className={`${btnGhost} mt-2`} onClick={onCancel}>{c(lang, "cancel")}</button>
        </>
      )}
      {lines && (
        <form onSubmit={(e) => { e.preventDefault(); if (!mine.length || double.length) return; onAdd(mine.map((l) => ({ name: l.name.trim(), date: l.date, time: l.time, group: l.group, coef: l.coef }))); setLines(undefined); }}>
          <Note tone="warn">{X.check[lang]}</Note>
          <div className="mt-3 flex flex-wrap items-center gap-x-1">
            <button type="button" className={`${btnGhost} -ms-3`} onClick={() => tick(() => true)}>{K.selectAll[lang]}</button>
            <button type="button" className={btnGhost} onClick={() => tick(() => false)}>{K.selectNone[lang]}</button>
            <span aria-live="polite" className="ms-auto text-sm font-semibold">{K.selected[lang].replace("{n}", String(mine.length)).replace("{t}", String(lines.length))}</span>
          </div>
          {groups.length > 1 && (
            <div role="group" aria-label={K.onlyGroup[lang]} className="mt-1 flex flex-wrap items-center gap-2 text-sm">{K.onlyGroup[lang]}
              {groups.map((g) => <button key={g} type="button" onClick={() => tick((l) => !l.group || l.group === g)} className="min-h-11 rounded-full bg-brand-50 px-4 font-semibold text-brand-700 hover:bg-brand-100"><bdi>{g}</bdi></button>)}
            </div>
          )}
          <ul className="mt-3 divide-y divide-ink-100">
            {lines.map((l, i) => (
              <li key={i} className={`py-3 ${l.mine ? "" : "opacity-60"}`}>
                <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[2.75rem_minmax(0,1fr)_10rem_9rem]">
                  <label className="grid size-11 cursor-pointer place-items-center"><input type="checkbox" checked={l.mine} aria-label={`${X.mine[lang]} : ${l.name}`} onChange={(e) => change(i, { mine: e.target.checked })} className="size-6 accent-brand-500" /></label>
                  <input aria-label={T.moduleName[lang]} value={l.name} maxLength={80} required={l.mine} dir="auto" onChange={(e) => change(i, { name: e.target.value })} className={`${inputBase} font-semibold max-sm:col-span-2`} />
                  <input type="date" aria-label={`${T.examDate[lang]} : ${l.name}`} value={l.date} onChange={(e) => change(i, { date: e.target.value })} className={`${inputBase} px-2 max-sm:col-start-2`} />
                  <input type="time" aria-label={`${T.time[lang]} : ${l.name}`} value={l.time} onChange={(e) => change(i, { time: e.target.value })} className={`${inputBase} px-2`} />
                </div>
                {(l.group || !l.date || l.date <= today) && <p className="mt-1 ps-13 text-sm">{l.group && <span className="text-ink-500"><bdi>{l.group}</bdi> </span>}{(!l.date || l.date <= today) && <span className="font-semibold text-danger-600">{(l.date ? X.past : X.noDate)[lang]}</span>}</p>}
              </li>
            ))}
          </ul>
          {double.length > 0 && <p role="alert" className="mt-3 text-sm font-semibold text-danger-600">{X.twice[lang].replace("{list}", double.join(lang === "ar" ? "، " : ", "))}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary} disabled={!mine.length || double.length > 0}>{X.add[lang].replace("{n}", String(mine.length))}</button>
            <button type="button" className={btnGhost} onClick={() => setLines(undefined)}>{c(lang, "cancel")}</button>
          </div>
        </form>
      )}
    </Section>
  );
}
