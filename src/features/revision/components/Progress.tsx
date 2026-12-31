"use client";

import { btnPrimary } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { card } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { hours } from "../names";
import { progress as worked } from "../planning";
import type { Revision } from "../state";
import { K, U } from "../texts";
import { nextNotion, progressOf, type TNotion } from "../tutor";
import { fill, NotionPath, WeakPoints } from "./TutorParts";
import type { StudyModule } from "./useTutor";

function Ring({ percent, label }: { percent: number; label: string }) {
  const turn = 2 * Math.PI * 34;
  return (
    <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="relative grid size-32 shrink-0 place-items-center">
      <svg viewBox="0 0 80 80" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="40" cy="40" r="34" fill="none" strokeWidth="8" className="stroke-white/20" />
        {percent > 0 && <circle cx="40" cy="40" r="34" fill="none" strokeWidth="8" strokeLinecap="round" className="stroke-sun-500 transition-[stroke-dashoffset] duration-700" strokeDasharray={turn} strokeDashoffset={turn * (1 - percent / 100)} />}
      </svg>
      <span aria-hidden="true" className="font-display text-3xl" dir="ltr">{percent}%</span>
    </div>
  );
}

/** How far the student is: notions validated, never time spent or pages read. All the modules, then the one chosen. */
export function ProgressView({ lang, r, modules, current, onCurrent, onStudy, onChat, onSummary }: {
  lang: Lang; r: Revision; modules: StudyModule[]; current: string; onCurrent: (id: string) => void; onStudy: (n: TNotion) => void; onChat: () => void; onSummary: () => void;
}) {
  const rows = modules.map((m) => ({ m, course: r.courses[m.id], p: r.courses[m.id] && progressOf(r.courses[m.id], r.mastery) }));
  const known = rows.flatMap((x) => (x.p ? [x.p] : []));
  const sum = (f: (p: (typeof known)[number]) => number) => known.reduce((n, p) => n + f(p), 0);
  const asked = sum((p) => p.asked), right = sum((p) => ((p.successRate ?? 0) * p.asked) / 100);
  const percent = known.length ? Math.round(sum((p) => p.percent) / known.length) : 0;
  const minutes = modules.reduce((n, m) => n + worked(r.sessions, m.id).done, 0);
  const total = sum((p) => p.mastered.length + p.learning.length + p.todo.length);
  const stats = [
    [K.stats.mastered[lang], `${sum((p) => p.mastered.length)} / ${total}`], [K.stats.learning[lang], sum((p) => p.learning.length)],
    [K.stats.success[lang], asked ? `${Math.round((100 * right) / asked)}%` : "–"], [K.stats.worked[lang], hours(minutes)],
  ] as const;
  const shown = rows.find((x) => x.m.id === current);

  return (
    <div className="space-y-5">
      <section className="on-night rounded-3xl bg-night-800 p-5 text-white shadow-e2 sm:p-7">
        <h2 className="text-xl">{K.overall[lang]}</h2>
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Ring percent={percent} label={fill(U.percent[lang], { p: percent })} />
          <dl className="grid flex-1 basis-60 grid-cols-2 gap-3">
            {stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end rounded-2xl bg-white/10 px-4 py-3"><dt className="text-sm text-brand-100">{label}</dt><dd className="font-display text-2xl"><bdi dir="ltr">{value}</bdi></dd></div>)}
          </dl>
        </div>
        {!known.length && <div className="mt-5 border-t border-white/20 pt-4"><p className="max-w-prose text-brand-100">{K.progressEmpty[lang]}</p><button type="button" className={`${btnPrimary} mt-4`} onClick={onChat}>{K.toChat[lang]}</button></div>}
      </section>

      {rows.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map(({ m, p }) => {
            const n = p ? p.mastered.length + p.learning.length + p.todo.length : 0, on = m.id === current;
            return (
              <li key={m.id}>
                <button type="button" aria-pressed={on} onClick={() => onCurrent(m.id)} className={`h-full w-full rounded-3xl border-2 bg-white p-4 text-start shadow-e1 ${on ? "border-brand-500" : "border-transparent hover:border-brand-200"}`}>
                  <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 font-semibold break-words"><bdi>{m.name}</bdi></span><span className="font-display text-xl" dir="ltr">{p ? `${p.percent}%` : "–"}</span></span>
                  <span aria-hidden="true" className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-ink-100">{p && <><span className="bg-success-600" style={{ width: `${(100 * p.mastered.length) / n}%` }} /><span className="bg-brand-400" style={{ width: `${(100 * p.learning.length) / n}%` }} /></>}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-ink-500">
                    <span>{p ? <><Icon name="check" size={14} className="inline text-success-600" /> <bdi dir="ltr">{p.mastered.length} / {n}</bdi></> : K.noLesson[lang]}</span>{m.exam && <span>{m.exam}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {shown?.course && shown.p && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><h2 className="text-2xl"><bdi>{shown.m.name}</bdi></h2>
            {shown.p.mastered.length === shown.course.notions.length && <button type="button" className={btnPrimary} onClick={onSummary}><Icon name="doc" size={20} />{K.seeSummary[lang]}</button>}</div>
          <WeakPoints lang={lang} progress={shown.p} />
          <NotionPath lang={lang} course={shown.course} mastery={r.mastery} nextId={(shown.p.due[0] ?? nextNotion(shown.course, r.mastery, { soon: shown.m.soon }))?.id} onStudy={onStudy} />
        </>
      )}
      {shown && !shown.course && known.length > 0 && <section className={`${card} text-center`}><p className="text-ink-700">{K.noLesson[lang]}</p><button type="button" className={`${btnPrimary} mt-3`} onClick={onChat}>{K.toChat[lang]}</button></section>}
    </div>
  );
}
