"use client";

import { useEffect, useMemo, useState } from "react";
import { LOCALE } from "@/components/shared";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import type { Module } from "@/features/hub/grades";
import { c, Empty, Field, Note, newId, Page, Pill, Section, useStored } from "@/features/hub/kit";
import { addDays, dayDiff, iso, parseISO } from "@/lib/demo";
import type { HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { toIcs } from "../ics";
import { assignNotions } from "../study";
import { ModuleStudy } from "./ModuleStudy";
import { Tutor } from "./Tutor";
import { byTime, isComing, isOver, makePlan, problem, progress, toMinutes, toTime, type Level, type PlanModule, type Problem, type Session, type Status } from "../planning";
import { accept, examId, planModules, revisionOf, withExam, type Revision } from "../state";
import { inputsKey, setup, type Missing, type Step } from "../steps";
import { S, T, W } from "../texts";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const DAYS_SHOWN = 7;

/** The hour matters here: a session is "over" while the page is open. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  return now;
}

const dayName = (lang: Lang, day: number) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long" }).format(new Date(2024, 0, 7 + day));
const fullDate = (lang: Lang, date: string) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long" }).format(parseISO(date));
const hours = (min: number) => (min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min / 60} h`);
const span = (s: Pick<Session, "start" | "length">) => `${toTime(s.start)} – ${toTime(s.start + s.length)}`;

export function RevisionView({ lang, hub, setHub }: { lang: Lang; hub: HubState; setHub: (p: Partial<HubState>) => void }) {
  const now = useNow();
  const [modules, setModules] = useStored<Module[]>("grades", []);
  const [said, setSaid] = useState("");
  const r = revisionOf(hub);
  const save = (p: Partial<Revision>) => setHub({ revision: { ...r, ...p } });

  const list = planModules(hub, modules);
  const names = new Map(modules.map((m) => [m.id, m.name]));
  const known = (s: Session) => names.has(s.moduleId);
  const toCome = list.filter((m) => m.date && m.date > iso(now));
  const coming0 = r.sessions.filter((s) => isComing(s, now) && known(s));
  const steps = setup(list, r.levels, r.slots, coming0.length > 0);
  const ready = steps.canPlan && toCome.length > 0;
  const key = inputsKey(list, r.slots, r.length, r.perDay);

  const coming = coming0.sort(byTime);
  const waiting = r.sessions.filter((s) => s.status === "planned" && isOver(s, now) && known(s)).sort(byTime);
  // A proposal made before the modules, exams or free time changed is not shown: it could forget one of them.
  const stale = !!r.proposal && r.proposalKey !== key;
  const proposal = stale ? undefined : r.proposal?.filter((s) => isComing(s, now) && known(s)).sort(byTime);
  const behind = r.sessions.filter((s) => !isComing(s, now));

  const propose = (sessions: Session[]) => makePlan(list, r, sessions, now, newId).sessions.filter((s) => isComing(s, now));
  const start = () => { if (!ready) return; save({ proposal: propose(r.sessions.filter(known)), proposalKey: key }); setSaid(T.proposed[lang]); };

  const mark = (id: string, status: Status) => {
    const sessions = r.sessions.map((s) => (s.id === id ? { ...s, status } : s));
    // Time to find again: a new plan is proposed, never applied on its own.
    const again = status === "missed" && ready;
    save({ sessions, ...(again && { proposal: propose(sessions.filter(known)), proposalKey: key }) });
    setSaid(again ? T.missedAgain[lang] : T.noted[lang]);
  };

  const removeModule = (id: string) => {
    setModules(modules.filter((m) => m.id !== id));
    setHub({
      events: hub.events.filter((e) => e.id !== examId(id)),
      revision: {
        ...r, sessions: r.sessions.filter((s) => s.moduleId !== id), proposal: r.proposal?.filter((s) => s.moduleId !== id),
        notions: r.notions.filter((n) => n.moduleId !== id), cards: r.cards.filter((x) => x.moduleId !== id),
        sheets: Object.fromEntries(Object.entries(r.sheets).filter(([k]) => k !== id)),
        courses: Object.fromEntries(Object.entries(r.courses).filter(([k]) => k !== id)),
        mastery: Object.fromEntries(Object.entries(r.mastery).filter(([k]) => !r.courses[id]?.notions.some((n) => n.id === k))),
        levels: Object.fromEntries(Object.entries(r.levels).filter(([k]) => k !== id)),
      },
    });
  };

  const download = () => {
    const file = toIcs(coming.map((session) => ({ session, title: `${T.session[lang]} : ${names.get(session.moduleId)}` })), now);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    a.download = "my-rafiqi-revisions.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const without = proposal ? toCome.filter((m) => !proposal.some((s) => s.moduleId === m.id)) : [];
  const shown = proposal ?? coming;
  const { bySession, leftOut } = assignNotions(shown, r.notions.filter((n) => names.has(n.moduleId)));
  // No explanation during the student's own exam: from its start, for four hours; the whole day without a time.
  const minutes = now.getHours() * 60 + now.getMinutes();
  const examNow = list.some((m) => m.date === iso(now) && (!m.time || (minutes >= toMinutes(m.time) && minutes < toMinutes(m.time) + 240)));
  const editor = { lang, now, modules: list, names, behind, notions: bySession };

  return (
    <Page lang={lang} title={T.title[lang]} sub={T.sub[lang]}>
      <p role="status" className={said ? "rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold" : "sr-only"}>{said}</p>

      <Stepper lang={lang} step={steps.step} />
      {waiting.length > 0 && (
        <Section title={T.how[lang]}>
          <ul className="divide-y divide-ink-100">
            {waiting.map((s) => (
              <li key={s.id} className="py-3">
                <p className="font-semibold" dir="auto">{names.get(s.moduleId)}</p>
                <p className="text-sm text-ink-500">{fullDate(lang, s.date)} · <bdi dir="ltr">{span(s)}</bdi></p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["done", "hard", "missed"] as const).map((k) => (
                    <button key={k} type="button" className={btnSecondary} onClick={() => mark(s.id, k)}>{T[k][lang]}<span className="sr-only"> : {names.get(s.moduleId)}</span></button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}


      <Modules lang={lang} now={now} modules={modules} list={list} levels={r.levels} missing={new Map(steps.modules.map((m) => [m.id, m.missing]))} onRemove={removeModule}
        onAdd={(name) => setModules([...modules, { id: newId(), name, coef: 1 }])}
        onCoef={(id, coef) => setModules(modules.map((m) => (m.id === id ? { ...m, coef } : m)))}
        onLevel={(id, level) => save({ levels: { ...r.levels, [id]: level } })}
        onExam={(m, date, time) => setHub({ events: withExam(hub.events, m, date, time) })}
        study={(m) => <ModuleStudy lang={lang} moduleId={m.id} name={m.name} r={r} save={save} />} />


      {steps.step > 1 ? <FreeTime lang={lang} r={r} save={save} /> : <Locked title={T.free[lang]} text={W.freeLocked[lang]} />}

      <Section title={W.planTitle[lang]}>
        {ready ? (
          <>
            <p className="text-sm text-ink-700">{fill(W.recap[lang], { m: list.length, e: toCome.length, s: r.slots.length, l: r.length, d: hours(r.perDay) })}</p>
            <button type="button" className={`${coming.length || proposal ? btnSecondary : btnPrimary} mt-3`} onClick={start}>{(coming.length || proposal ? T.redo : T.make)[lang]}</button>
          </>
        ) : <p className="text-sm text-ink-700">{W.planLocked[lang]}</p>}
        {stale && <div className="mt-3"><Note tone="warn">{W.stale[lang]}</Note></div>}
      </Section>
      {proposal && (
        <Section title={T.proposal[lang]} className="ring-2 ring-brand-500">
          <p className="mb-3 text-ink-700">{T.proposalText[lang]}</p>
          {without.length > 0 && <div className="mb-3"><Note tone="warn">{fill(T.without[lang], { list: without.map((m) => names.get(m.id)).join(lang === "ar" ? "، " : ", ") })}</Note></div>}
          {proposal.length > 0 && <Sessions {...editor} sessions={proposal} onChange={(sessions) => save({ proposal: sessions })} />}
          <div className="mt-4 flex flex-wrap gap-2">
            {proposal.length > 0 && <button type="button" className={btnPrimary} onClick={() => { setHub({ revision: accept(r, now) }); setSaid(T.accepted[lang]); }}><Icon name="check" size={18} />{T.accept[lang]}</button>}
            <button type="button" className={btnGhost} onClick={() => { save({ proposal: undefined }); setSaid(T.dropped[lang]); }}>{T.drop[lang]}</button>
          </div>
        </Section>
      )}

      {coming.length > 0 && !proposal && (
        <Section title={T.plan[lang]}>
          <Sessions {...editor} sessions={coming} onChange={(sessions) => save({ sessions: [...behind, ...sessions] })} />
          <div className="mt-4 border-t border-ink-100 pt-4">
            <button type="button" className={btnSecondary} onClick={download}><Icon name="clock" size={18} />{T.phone[lang]}</button>
            <p className="mt-2 text-sm text-ink-500">{T.phoneText[lang]}</p>
          </div>
        </Section>
      )}

      {shown.length > 0 && leftOut.length > 0 && (
        <Note tone="warn">{S.leftOut[lang]} <span dir="auto">{leftOut.map((n) => `${n.name} (${names.get(n.moduleId)})`).join(lang === "ar" ? "، " : ", ")}</span></Note>
      )}

      {r.sessions.some(known) && (
        <Section title={T.progress[lang]}>
          <ul className="space-y-4">
            {list.map((m) => {
              const { done, left } = progress(r.sessions, m.id);
              if (!done && !left) return null;
              const days = m.date ? dayDiff(parseISO(m.date), now) : -1;
              return (
                <li key={m.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold" dir="auto">{names.get(m.id)}</span>
                    <span className="text-sm text-ink-500">{fill(T.worked[lang], { done: hours(done), total: hours(done + left) })}{days >= 0 && ` · ${days === 0 ? T.examToday[lang] : days === 1 ? T.examTomorrow[lang] : fill(T.examIn[lang], { n: days })}`}</span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2.5 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-success-600" style={{ width: `${(100 * done) / (done + left)}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </Section>
      )}


      {steps.step === 4 ? (
        <Section title={W.tutorTitle[lang]}>
          <Tutor lang={lang} r={r} setRevision={(revision) => setHub({ revision })} examNow={examNow}
            modules={toCome.map((m) => ({ id: m.id, name: names.get(m.id) ?? "" }))} firstModule={coming[0]?.moduleId} />
        </Section>
      ) : <Locked title={W.tutorTitle[lang]} text={W.tutorLocked[lang]} />}

      <Note>{T.pressure[lang]} <a href="#aide" className="font-semibold text-brand-700 underline underline-offset-4">{c(lang, "help")}</a></Note>
    </Page>
  );
}

/* ───────────────────────── Sessions ───────────────────────── */

interface Editor { lang: Lang; now: Date; modules: PlanModule[]; names: Map<string, string>; behind: Session[]; /** The notion of each session, by its id. */ notions: Map<string, string> }

function Sessions({ sessions, onChange, ...ed }: Editor & { sessions: Session[]; onChange: (s: Session[]) => void }) {
  const { lang, now, names, behind } = ed;
  const [open, setOpen] = useState<string>();
  const [all, setAll] = useState(false);
  const days = useMemo(() => {
    const m = new Map<string, Session[]>();
    for (const s of [...sessions].sort(byTime)) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return [...m];
  }, [sessions]);
  const shown = all ? days : days.slice(0, DAYS_SHOWN);
  const put = (s: Session) => { onChange([...sessions.filter((x) => x.id !== s.id), { ...s, fixed: true }]); setOpen(undefined); };
  const form = (session?: Session) => <SessionForm {...ed} session={session} others={[...behind, ...sessions]} onSave={put} onCancel={() => setOpen(undefined)} />;

  return (
    <div>
      <ul className="space-y-4">
        {shown.map(([date, list]) => (
          <li key={date}>
            <h3 className="text-sm font-bold text-ink-500 first-letter:uppercase">{date === iso(now) ? T.today[lang] : date === iso(addDays(now, 1)) ? T.tomorrow[lang] : fullDate(lang, date)}</h3>
            <ul className="mt-1 divide-y divide-ink-100">
              {list.map((s) => (
                <li key={s.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <p><span className="me-2 text-sm font-semibold text-ink-500"><bdi dir="ltr">{span(s)}</bdi></span><span className="font-semibold" dir="auto">{names.get(s.moduleId)}</span>{ed.notions.has(s.id) && <span className="text-sm text-ink-700" dir="auto"> · {ed.notions.get(s.id)}</span>}</p>
                    <div className="flex">
                      <button type="button" className={btnGhost} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? undefined : s.id)}>{T.move[lang]}<span className="sr-only"> {names.get(s.moduleId)} {span(s)}</span></button>
                      <button type="button" className={btnGhost} onClick={() => onChange(sessions.filter((x) => x.id !== s.id))}>{c(lang, "remove")}<span className="sr-only"> {names.get(s.moduleId)} {span(s)}</span></button>
                    </div>
                  </div>
                  {open === s.id && form(s)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        {days.length > DAYS_SHOWN && <button type="button" className={btnGhost} aria-expanded={all} onClick={() => setAll(!all)}>{all ? T.less[lang] : fill(T.more[lang], { n: days.length - DAYS_SHOWN })}</button>}
        <button type="button" className={btnGhost} aria-expanded={open === "new"} onClick={() => setOpen(open === "new" ? undefined : "new")}><Icon name="plus" size={16} />{T.addSession[lang]}</button>
      </div>
      {open === "new" && form()}
    </div>
  );
}

function SessionForm({ lang, now, modules, names, session, others, onSave, onCancel }: Editor & { session?: Session; others: Session[]; onSave: (s: Session) => void; onCancel: () => void }) {
  const choices = modules.filter((m) => m.id === session?.moduleId || (m.date && m.date > iso(now)));
  const [moduleId, setModuleId] = useState(session?.moduleId ?? choices[0]?.id ?? "");
  const [date, setDate] = useState(session?.date ?? iso(addDays(now, 1)));
  const [time, setTime] = useState(session ? toTime(session.start) : "17:00");
  const [length, setLength] = useState(session?.length ?? 45);
  const [error, setError] = useState<Problem>();
  return (
    <form
      className="mt-2 space-y-3 rounded-2xl bg-ink-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const next: Session = { id: session?.id ?? newId(), moduleId, date, start: toMinutes(time), length, status: "planned" };
        const wrong = problem(next, others, modules, now);
        setError(wrong);
        if (!wrong) onSave(next);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label={T.module[lang]}>
          <select value={moduleId} required onChange={(e) => setModuleId(e.target.value)} className={inputBase}>{choices.map((m) => <option key={m.id} value={m.id}>{names.get(m.id)}</option>)}</select>
        </Field>
        <Field label={T.date[lang]}><input type="date" required min={iso(now)} value={date} onChange={(e) => setDate(e.target.value)} className={inputBase} /></Field>
        <Field label={T.time[lang]}><input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={inputBase} /></Field>
        <Field label={T.length[lang]}><Lengths lang={lang} value={length} onChange={setLength} /></Field>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-danger-600">{T.problem[error][lang]}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnSecondary}>{c(lang, "save")}</button>
        <button type="button" className={btnGhost} onClick={onCancel}>{c(lang, "cancel")}</button>
      </div>
    </form>
  );
}

function Lengths({ lang, value, onChange }: { lang: Lang; value: number; onChange: (n: number) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputBase}>
      {[25, 45, 60, 90].map((n) => <option key={n} value={n}>{fill(T.minutes[lang], { n })}</option>)}
    </select>
  );
}

/* ───────────────────────── Settings ───────────────────────── */

function Modules({ lang, now, modules, list, levels, missing, onAdd, onRemove, onCoef, onLevel, onExam, study }: {
  study: (m: Module) => React.ReactNode;
  /** The difficulties the student chose. */ levels: Record<string, Level>;
  /** What each incomplete module still lacks. */ missing: Map<string, Missing[]>;
  lang: Lang; now: Date; modules: Module[]; list: PlanModule[]; onAdd: (name: string) => void; onRemove: (id: string) => void;
  onCoef: (id: string, coef: number) => void; onLevel: (id: string, level: Level) => void; onExam: (m: Module, date: string, time: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <Section title={T.modules[lang]}>
      <p className="mb-3 text-sm text-ink-700">{W.examsFirst[lang]} {T.modulesText[lang]}</p>
      <ul className="space-y-3">
        {modules.map((m, i) => {
          const p = list[i];
          return (
            <li key={m.id} className="rounded-2xl border border-ink-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold" dir="auto">{m.name}</h3>
                  {p.date && p.date <= iso(now) && <Pill>{T.examPast[lang]}</Pill>}
                </div>
                <button type="button" className={btnGhost} onClick={() => onRemove(m.id)}>{c(lang, "remove")}<span className="sr-only"> {m.name}</span></button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="col-span-2 sm:col-span-1"><Field label={T.examDate[lang]}><input type="date" defaultValue={p.date ?? ""} onChange={(e) => onExam(m, e.target.value, p.time ?? "")} className={inputBase} /></Field></div>
                <Field label={T.time[lang]} hint={c(lang, "optional")}><input type="time" disabled={!p.date} defaultValue={p.time ?? ""} onChange={(e) => onExam(m, p.date ?? "", e.target.value)} className={inputBase} /></Field>
                <Field label={T.coef[lang]}><input type="number" min={1} max={20} inputMode="numeric" value={m.coef || ""} onChange={(e) => onCoef(m.id, Math.max(0, Number(e.target.value)))} className={inputBase} /></Field>
                <div className="col-span-2 sm:col-span-1">
                  <Field label={T.level[lang]}>
                    <select value={levels[m.id] ?? ""} required onChange={(e) => onLevel(m.id, Number(e.target.value) as Level)} className={inputBase}>
                      {levels[m.id] === undefined && <option value="" disabled>{W.chooseLevel[lang]}</option>}
                      {([1, 2, 3] as const).map((n) => <option key={n} value={n}>{T.levels[n][lang]}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
              {missing.has(m.id) && <p className="mt-2 text-sm font-semibold text-danger-600">{fill(W.stillMissing[lang], { list: missing.get(m.id)!.map((k) => W.missing[k][lang]).join(lang === "ar" ? "، " : ", ") })}</p>}
              {study(m)}
            </li>
          );
        })}
      </ul>
      {modules.length === 0 && <Empty icon="doc" title={T.noModule[lang]} text={T.noModuleText[lang]} />}
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onAdd(name.trim()); setName(""); } }}>
        <label htmlFor="rv-module" className="sr-only">{T.moduleName[lang]}</label>
        <input id="rv-module" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={T.moduleName[lang]} className={`${inputBase} min-w-0 flex-1`} />
        <button type="submit" className={btnSecondary} disabled={!name.trim()}><Icon name="plus" size={18} />{c(lang, "add")}</button>
      </form>
    </Section>
  );
}

function FreeTime({ lang, r, save }: { lang: Lang; r: Revision; save: (p: Partial<Revision>) => void }) {
  const [days, setDays] = useState<number[]>([]);
  const [from, setFrom] = useState("17:00");
  const [to, setTo] = useState("20:00");
  const wrong = !from || !to || toMinutes(to) - toMinutes(from) < r.length;
  const slots = [...r.slots].sort((a, b) => a.day - b.day || a.from - b.from);
  return (
    <Section title={T.free[lang]}>
      <p className="mb-3 text-sm text-ink-700">{T.freeText[lang]}</p>
      {slots.length > 0 && (
        <ul className="mb-4 flex flex-wrap gap-2">
          {slots.map((s) => {
            const label = `${dayName(lang, s.day)} ${toTime(s.from)} – ${toTime(s.to)}`;
            return (
              <li key={s.id} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-brand-50 ps-4 text-sm font-semibold">
                <span>{dayName(lang, s.day)} <bdi dir="ltr">{toTime(s.from)} – {toTime(s.to)}</bdi></span>
                <button type="button" aria-label={`${c(lang, "remove")} ${label}`} onClick={() => save({ slots: r.slots.filter((x) => x.id !== s.id) })} className="grid size-11 place-items-center rounded-full hover:bg-brand-100"><Icon name="x" size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (wrong || !days.length) return;
          save({ slots: [...r.slots, ...days.map((day) => ({ id: newId(), day, from: toMinutes(from), to: toMinutes(to) }))] });
          setDays([]);
        }}
      >
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">{T.days[lang]}</legend>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 7 }, (_, d) => (
              <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${days.includes(d) ? "border-brand-500 bg-brand-500 text-white" : "border-ink-300 bg-white hover:bg-ink-50"}`}>{dayName(lang, d)}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label={T.from[lang]}><input type="time" required value={from} onChange={(e) => setFrom(e.target.value)} className={inputBase} /></Field>
          <Field label={T.to[lang]}><input type="time" required value={to} onChange={(e) => setTo(e.target.value)} className={inputBase} /></Field>
        </div>
        {wrong && <p role="alert" className="text-sm font-semibold text-danger-600">{T.tooShort[lang]}</p>}
        <button type="submit" className={btnSecondary} disabled={wrong || !days.length}><Icon name="plus" size={18} />{T.addFree[lang]}</button>
      </form>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-ink-100 pt-4 sm:max-w-md">
        <Field label={T.length[lang]}><Lengths lang={lang} value={r.length} onChange={(length) => save({ length, perDay: Math.max(r.perDay, length) })} /></Field>
        <Field label={T.perDay[lang]}>
          <select value={r.perDay} onChange={(e) => save({ perDay: Number(e.target.value) })} className={inputBase}>
            {[60, 90, 120, 180, 240, 300].filter((n) => n >= r.length).map((n) => <option key={n} value={n}>{hours(n)}</option>)}
          </select>
        </Field>
      </div>
    </Section>
  );
}

/* ───────────────────────── Steps ───────────────────────── */

function Stepper({ lang, step }: { lang: Lang; step: Step }) {
  return (
    <nav aria-label={W.steps[lang]} className="rounded-[28px] bg-white p-4 shadow-e2">
      <p className="text-sm font-semibold text-ink-500">{fill(W.stepOf[lang], { n: step })}</p>
      <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([1, 2, 3, 4] as const).map((n) => {
          const state = n < step ? "finished" : n === step ? "current" : "locked";
          return (
            <li key={n} aria-current={n === step ? "step" : undefined}
              className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold ${state === "current" ? "bg-brand-500 text-white" : state === "finished" ? "bg-success-50 text-success-700" : "bg-ink-50 text-ink-500"}`}>
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-white/80 text-ink-900">{state === "finished" ? <Icon name="check" size={14} /> : n}</span>
              <span>{W.stepNames[n][lang]}<span className="sr-only"> ({W[state][lang]})</span></span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Locked({ title, text }: { title: string; text: string }) {
  return (
    <Section title={title} className="opacity-70">
      <p className="flex items-center gap-2 text-sm text-ink-700"><Icon name="clock" size={16} />{text}</p>
    </Section>
  );
}
