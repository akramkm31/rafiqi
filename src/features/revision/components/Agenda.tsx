"use client";

import { useState } from "react";
import { LOCALE } from "@/components/shared";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { c, card, Field, newId, Note, Section } from "@/features/hub/kit";
import { addDays, dayDiff, iso, parseISO } from "@/lib/demo";
import type { Lang } from "@/lib/types";
import { ltr } from "../names";
import { byTime, DAY_END, examTimes, freeRanges, problem, toTime, type PlanModule, type Problem, type Session, type Status } from "../planning";
import type { Revision } from "../state";
import type { Setup } from "../steps";
import { K, S, T } from "../texts";
import { dayName, DayFree, FreeTime, TimeSelect } from "./FreeTime";
import { fill } from "./TutorParts";

const span = (s: Pick<Session, "start" | "length">) => ltr(`${toTime(s.start)} – ${toTime(s.start + s.length)}`);
const fullDate = (lang: Lang, date: string) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long" }).format(parseISO(date));
/** One colour a module, always beside its name. */
const TINTS = ["bg-[#d6e4ff]", "bg-[#d3f3e3]", "bg-[#eadfff]", "bg-[#ffdfe6]", "bg-[#cfeff5]", "bg-[#ffe3cc]", "bg-[#e4f0c4]"];
const WEEKS_SHOWN = 5;

/** The student's exams, free time and sessions on one calendar. A day is opened by a tap, and everything in it can change. */
export function Agenda({ lang, now, list, names, r, setup, sessions, proposed, changed, without, leftOut, notions, waiting, save, onSessions, onKeep, onDrop, onRedo, onDownload, onMark, onGo }: {
  lang: Lang; now: Date; list: PlanModule[]; names: Map<string, string>; r: Revision; setup: Setup;
  /** Those shown: to come, or suggested. */ sessions: Session[]; proposed: boolean; /** The plan kept was made from other exams or free time. */ changed: boolean;
  /** Names of the modules with no session, and of the notions without one. */ without: string[]; leftOut: string[]; /** The notion of each session, by its id. */ notions: Map<string, string>;
  /** Sessions over, not answered. */ waiting: Session[];
  save: (p: Partial<Revision>) => void; onSessions: (s: Session[]) => void; onKeep: () => void; /** Only when an earlier plan would come back. */ onDrop?: () => void; onRedo: () => void; onDownload: () => void;
  onMark: (id: string, status: Status) => void; onGo: (tab: "exams") => void;
}) {
  const today = iso(now);
  const [day, setDay] = useState(today);
  const [all, setAll] = useState(false);
  const tint = new Map(list.map((m, i) => [m.id, TINTS[i % TINTS.length]]));
  const exams = list.flatMap((m) => examTimes(m).map((e) => ({ ...e, id: m.id, name: names.get(m.id) ?? "" })));
  const last = exams.reduce((d, e) => (e.date > d ? e.date : d), iso(addDays(now, 13)));
  const first = addDays(now, -now.getDay());
  const weeks = Math.min(26, Math.floor(dayDiff(parseISO(last), first) / 7) + 1);
  const shown = all ? weeks : Math.min(weeks, WEEKS_SHOWN);

  const lacks = [
    ...(!setup.hasDate ? [setup.lacks.date ? ["date", setup.lacks.date] as const : ["modules", 0] as const] : []),
    ...(!setup.hasFree ? [["free", 0] as const] : []),
  ];
  /** The plan is there without them, and fairer with them. */
  const better = setup.canPlan ? (["date", "coef", "level"] as const).flatMap((k) => (setup.lacks[k] ? [[k, setup.lacks[k]] as const] : [])) : [];
  const [week, setWeek] = useState(false);
  const showWeek = () => { setWeek(true); requestAnimationFrame(() => document.getElementById("rv-free")?.scrollIntoView({ behavior: "smooth", block: "start" })); };

  return (
    <>
      {waiting.length > 0 && (
        <Section title={T.how[lang]}>
          <ul className="divide-y divide-ink-100">
            {waiting.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <p><span className="font-semibold"><bdi>{names.get(s.moduleId)}</bdi></span><span className="block text-sm text-ink-500">{fullDate(lang, s.date)} · {span(s)}</span></p>
                <div className="flex flex-wrap gap-2">{(["done", "hard", "missed"] as const).map((k) => <button key={k} type="button" className={`${btnSecondary} min-h-11 px-4 text-sm`} onClick={() => onMark(s.id, k)}>{T[k][lang]}<span className="sr-only"> : {names.get(s.moduleId)}</span></button>)}</div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {lacks.length > 0 && (
        <section className="rounded-3xl border-2 border-sun-500 bg-sun-50 p-5">
          <h2 className="text-lg">{K.missingTitle[lang]}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {lacks.map(([k, n]) => (
              <li key={k}><button type="button" onClick={() => (k === "free" ? showWeek() : onGo("exams"))}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold shadow-e1 hover:bg-sun-100"><Icon name={k === "free" ? "clock" : "cap"} size={18} />{fill(K.missing[k][lang], { n })}<Icon name="chev" size={16} className="-rotate-90 rtl:rotate-90" /></button></li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl">{K.calendar[lang]}</h2>
          <ul className="flex flex-wrap gap-x-4 text-sm text-ink-700">
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded bg-sun-500" />{K.legend.exam[lang]}</li>
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-3 rounded ${TINTS[0]}`} />{K.legend.session[lang]}</li>
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1 w-4 rounded bg-success-600" />{K.legend.free[lang]}</li>
          </ul>
        </div>
        {proposed && sessions.length > 0 && <p className="mt-2 max-w-prose text-ink-700">{K.keepText[lang]}</p>}
        {proposed && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {sessions.length > 0 && <button type="button" className={btnPrimary} onClick={onKeep}><Icon name="check" size={18} />{K.keepPlan[lang]}</button>}
            <button type="button" className={btnGhost} onClick={showWeek}>{K.myHours[lang]}</button>
            {onDrop && <button type="button" className={btnGhost} onClick={onDrop}>{T.drop[lang]}</button>}
          </div>
        )}
        {better.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm text-ink-700">{K.fairer[lang]}
            {better.map(([k, n]) => <button key={k} type="button" onClick={() => onGo("exams")} className="min-h-11 font-semibold text-brand-700 underline underline-offset-4">{fill(K.missing[k][lang], { n })}</button>)}
          </p>
        )}
        {changed && !proposed && <div className="mt-3"><Note tone="warn"><span className="flex flex-wrap items-center justify-between gap-x-3">{K.changed[lang]}<button type="button" className={`${btnGhost} -mx-3 font-bold`} onClick={onRedo}>{T.redo[lang]}</button></span></Note></div>}
        {without.length > 0 && <div className="mt-3"><Note tone="warn">{fill(T.without[lang], { list: without.join(lang === "ar" ? "، " : ", ") })}</Note></div>}
        {leftOut.length > 0 && <div className="mt-3"><Note tone="warn">{S.leftOut[lang]} <bdi>{leftOut.join(lang === "ar" ? "، " : ", ")}</bdi></Note></div>}

        <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => <div key={d} aria-hidden="true" className="truncate pb-1 text-center text-xs font-bold text-ink-500">{dayName(lang, d, "short")}</div>)}
          {Array.from({ length: shown * 7 }, (_, i) => {
            const at = addDays(first, i), date = iso(at), past = date < today;
            const here = exams.filter((e) => e.date === date), work = sessions.filter((s) => s.date === date).sort(byTime);
            const open = !past && date < last && freeRanges(r, date).length > 0;
            const month = i === 0 || at.getDate() === 1;
            return (
              <button key={date} type="button" disabled={past} aria-pressed={day === date} onClick={() => { setDay(date); requestAnimationFrame(() => document.getElementById("rv-day")?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }}
                aria-label={[fullDate(lang, date), ...here.map((e) => `${K.legend.exam[lang]} ${e.name}`), ...work.map((s) => `${names.get(s.moduleId)} ${toTime(s.start)}`), ...(open ? [K.legend.free[lang]] : [])].join(", ")}
                className={`relative flex min-h-18 min-w-0 flex-col items-stretch gap-0.5 overflow-hidden rounded-xl border-2 p-1 text-start text-xs sm:min-h-26 sm:p-1.5 ${day === date ? "border-brand-500" : here.length ? "border-sun-500" : "border-transparent"} ${here.length ? "bg-sun-100" : past ? "bg-ink-50/50 text-ink-300" : "bg-ink-50 hover:border-brand-200"}`}>
                <span className={`self-start font-bold ${date === today ? "rounded-full bg-brand-500 px-1.5 text-white" : "px-0.5"}`}>{at.getDate()}{month && <span className="font-semibold max-sm:hidden"> {new Intl.DateTimeFormat(LOCALE[lang], { month: "short" }).format(at)}</span>}</span>
                {here.map((e) => <span key={e.id + e.time} dir="auto" className="truncate rounded bg-sun-500 px-1 py-0.5 font-bold text-night-900"><bdi>{e.name}</bdi></span>)}
                {work.slice(0, 3).map((s) => <span key={s.id} dir="auto" className={`truncate rounded px-1 text-ink-900 max-sm:h-2 max-sm:text-[0px] sm:py-0.5 ${tint.get(s.moduleId)} ${proposed ? "opacity-80" : ""}`}><bdi>{names.get(s.moduleId)}</bdi></span>)}
                {work.length > 3 && <span className="px-0.5 font-semibold">+{work.length - 3}</span>}
                {open && <span className="mx-2 mt-auto h-1 rounded bg-success-600/70" />}
              </button>
            );
          })}
        </div>
        {weeks > WEEKS_SHOWN && !all && <button type="button" className={`${btnGhost} mt-1`} onClick={() => setAll(true)}>{K.allWeeks[lang]}</button>}

        <DayPanel key={day} lang={lang} now={now} date={day} list={list} names={names} r={r} tint={tint} notions={notions} exams={exams.filter((e) => e.date === day)} sessions={sessions} save={save} onSessions={onSessions} />

        {!proposed && sessions.length > 0 && (
          <div className="mt-4 border-t border-ink-100 pt-4">
            <div className="flex flex-wrap gap-2"><button type="button" className={btnSecondary} onClick={onDownload}><Icon name="clock" size={18} />{T.phone[lang]}</button><button type="button" className={btnGhost} disabled={!setup.canPlan} onClick={onRedo}>{T.redo[lang]}</button></div>
            <p className="mt-2 text-sm text-ink-500">{T.phoneText[lang]}</p>
          </div>
        )}
      </section>

      <div id="rv-free" className="scroll-mt-20"><FreeTime lang={lang} r={r} save={save} open={week || !setup.hasFree} onOpen={setWeek} /></div>
    </>
  );
}

interface DayProps {
  lang: Lang; now: Date; date: string; list: PlanModule[]; names: Map<string, string>; r: Revision; tint: Map<string, string>; notions: Map<string, string>;
  exams: { id: string; name: string; time?: string; end?: string }[]; sessions: Session[]; save: (p: Partial<Revision>) => void; onSessions: (s: Session[]) => void;
}
function DayPanel(p: DayProps) {
  const { lang, now, date, list, names, r, tint, notions, exams, sessions, save, onSessions } = p;
  const [open, setOpen] = useState<string>();
  const mine = sessions.filter((s) => s.date === date).sort(byTime);
  const choices = list.filter((m) => m.date && m.date > date);
  const put = (s: Session) => { onSessions([...sessions.filter((x) => x.id !== s.id), { ...s, fixed: true }]); setOpen(undefined); };
  const form = (session?: Session) => <SessionForm lang={lang} now={now} date={date} modules={list} names={names} session={session} others={[...r.sessions, ...sessions]} onSave={put} onCancel={() => setOpen(undefined)} />;
  return (
    <div id="rv-day" aria-live="polite" className="mt-4 scroll-my-20 rounded-3xl bg-ink-50 p-3 max-sm:-mx-2 sm:p-5">
      <h3 className="text-lg first-letter:uppercase">{date === iso(now) ? `${T.today[lang]}, ` : ""}{fullDate(lang, date)}</h3>
      {exams.map((e) => <p key={e.id + e.time} className="mt-2 flex items-center gap-2 rounded-2xl bg-sun-500 px-4 py-2.5 font-bold text-night-900"><Icon name="cap" size={20} />{K.legend.exam[lang]} · <bdi>{e.name}</bdi>{e.time && <bdi dir="ltr" className="ms-auto tabular-nums">{e.time}{e.end && ` – ${e.end}`}</bdi>}</p>)}
      <ul className="mt-3 space-y-2">
        {mine.map((s) => (
          <li key={s.id} className="rounded-2xl bg-white p-2 ps-3">
            <div className="flex flex-wrap items-center gap-x-3">
              <span aria-hidden="true" className={`h-9 w-2 rounded ${tint.get(s.moduleId)}`} />
              <p className="min-w-0 flex-1 basis-28 sm:basis-36"><span className="block font-semibold"><bdi>{names.get(s.moduleId)}</bdi></span><span className="block text-sm text-ink-500">{span(s)}{notions.has(s.id) && <> · <bdi>{notions.get(s.id)}</bdi></>}</span></p>
              <div className="flex">
                <button type="button" className={`${btnGhost} max-sm:w-11 max-sm:px-0`} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? undefined : s.id)}><Icon name="edit" size={18} className="sm:hidden" /><span className="max-sm:sr-only">{T.move[lang]}</span><span className="sr-only"> {names.get(s.moduleId)} {span(s)}</span></button>
                <button type="button" aria-label={`${c(lang, "remove")} ${names.get(s.moduleId)} ${toTime(s.start)}`} title={c(lang, "remove")} className="grid size-11 place-items-center rounded-full text-ink-500 hover:bg-danger-100 hover:text-danger-600" onClick={() => onSessions(sessions.filter((x) => x.id !== s.id))}><Icon name="x" size={18} /></button>
              </div>
            </div>
            {open === s.id && form(s)}
          </li>
        ))}
      </ul>
      {!mine.length && <p className="text-sm text-ink-500">{K.noSession[lang]}</p>}
      {choices.length > 0 && <button type="button" className={`${btnGhost} -ms-3 mt-1`} aria-expanded={open === "new"} onClick={() => setOpen(open === "new" ? undefined : "new")}><Icon name="plus" size={16} />{T.addSession[lang]}</button>}
      {open === "new" && form()}
      <div className="mt-3 border-t border-ink-100 pt-3"><DayFree lang={lang} date={date} r={r} save={save} /></div>
    </div>
  );
}

function SessionForm({ lang, now, date: start, modules, names, session, others, onSave, onCancel }: { lang: Lang; now: Date; date: string; modules: PlanModule[]; names: Map<string, string>; session?: Session; others: Session[]; onSave: (s: Session) => void; onCancel: () => void }) {
  const choices = modules.filter((m) => m.id === session?.moduleId || (m.date && m.date > iso(now)));
  const [moduleId, setModuleId] = useState(session?.moduleId ?? choices[0]?.id ?? "");
  const [date, setDate] = useState(session?.date ?? start);
  const [time, setTime] = useState(session?.start ?? 17 * 60);
  const [length, setLength] = useState(session?.length ?? 45);
  const [error, setError] = useState<Problem>();
  return (
    <form className="mt-2 space-y-3 rounded-2xl bg-brand-50 p-4" onSubmit={(e) => {
      e.preventDefault();
      const next: Session = { id: session?.id ?? newId(), moduleId, date, start: time, length, status: "planned" };
      const wrong = problem(next, others.filter((o) => o.status !== "missed"), modules, now);
      setError(wrong);
      if (!wrong) onSave(next);
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={T.module[lang]}><select value={moduleId} required onChange={(e) => setModuleId(e.target.value)} className={inputBase}>{choices.map((m) => <option key={m.id} value={m.id}>{names.get(m.id)}</option>)}</select></Field>
        <Field label={T.date[lang]}><input type="date" required min={iso(now)} value={date} onChange={(e) => setDate(e.target.value)} className={inputBase} /></Field>
        <Field label={T.time[lang]}><TimeSelect lang={lang} value={time} to={DAY_END - 15} step={15} onChange={setTime} /></Field>
        <Field label={T.length[lang]}><select value={length} onChange={(e) => setLength(Number(e.target.value))} className={inputBase}>{[...new Set([25, 45, 60, 90, length])].map((n) => <option key={n} value={n}>{fill(T.minutes[lang], { n })}</option>)}</select></Field>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger-600">{T.problem[error][lang]}</p>}
      <div className="flex flex-wrap gap-2"><button type="submit" className={btnSecondary}>{c(lang, "save")}</button><button type="button" className={btnGhost} onClick={onCancel}>{c(lang, "cancel")}</button></div>
    </form>
  );
}
