"use client";

import { useEffect, useRef, useState } from "react";
import { LOCALE } from "@/components/shared";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import type { Module } from "@/features/hub/grades";
import { c, card, Field, Note, Section } from "@/features/hub/kit";
import { dayDiff, iso, parseISO } from "@/lib/demo";
import type { ExamKind, HubEvent } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { clash, draftError, emptyDraft, emptyPart, partsOf, type DraftError, type ExamPart, type ModuleDraft } from "../exams";
import { nextExam, type Level, type PlanModule } from "../planning";
import type { Revision } from "../state";
import type { Missing } from "../steps";
import { E, K, T } from "../texts";
import type { ExamRow } from "../timetable";
import { ExamImport } from "./ExamImport";
import { useAiOpen } from "./FileRead";

const MAX_PARTS = 5, MAX_COEF = 20;
const fmt = (lang: Lang, date: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[lang], o).format(parseISO(date));
const inDays = (lang: Lang, date: string, now: Date) => new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: "auto" }).format(dayDiff(parseISO(date), now), "day");
const fill = (s: string, k: string, v: string | number) => s.replace(`{${k}}`, String(v));
/** A name inside a sentence, whatever its own direction. */
const isolate = (s: string) => `\u2068${s}\u2069`;

export interface Quick { coef?: number; unknownCoef?: boolean; level?: Level; date?: string; unknownDate?: boolean }
type Screen = { at: "list" } | { at: "file" } | { at: "form"; id?: string; /** Counts the forms, so that each starts empty. */ n: number };

/**
 * The student's modules and exams. Typed by hand one module at a time, or read from a file. Only a name is needed to
 * save a module: the list shows what is still to complete.
 */
export function Exams({ lang, now, modules, list, events, r, missing, onSave, onQuick, onRemove, onImport, study, onAgenda }: {
  lang: Lang; now: Date; modules: Module[]; list: PlanModule[]; events: HubEvent[]; r: Revision;
  missing: Map<string, Missing[]>;
  onSave: (d: ModuleDraft, id?: string) => void; onRemove: (id: string) => void; onImport: (rows: ExamRow[]) => void;
  /** One thing about some modules, changed from the list. */ onQuick: (ids: string[], q: Quick) => void;
  study: (m: Module) => React.ReactNode; onAgenda: () => void;
}) {
  const canRead = useAiOpen();
  const [screen, setScreen] = useState<Screen>({ at: "list" });
  const [said, setSaid] = useState("");
  const [asking, setAsking] = useState<string>();
  const today = iso(now);

  const form = (id?: string) => { setAsking(undefined); setSaid(""); setScreen((s) => ({ at: "form", id, n: s.at === "form" ? s.n + 1 : 0 })); };
  const rows = modules.map((m, i) => ({ m, p: list[i], parts: partsOf(events, m.id), date: nextExam(list[i], today) }))
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.parts[0]?.time ?? "").localeCompare(b.parts[0]?.time ?? ""));
  const incomplete = rows.filter((x) => missing.has(x.m.id));
  const lack = (k: Missing) => incomplete.filter((x) => missing.get(x.m.id)!.includes(k)).map((x) => x.m.id);
  const status = <p role="status" className={said ? "flex items-center gap-2 text-sm font-semibold text-success-600" : "sr-only"}>{said && <Icon name="check" size={18} />}{said}</p>;

  if (screen.at === "file") return <ExamImport lang={lang} now={now} onCancel={() => setScreen({ at: "list" })} onAdd={(x) => { setSaid(""); onImport(x); setScreen({ at: "list" }); }} />;

  if (screen.at === "form") {
    const m = modules.find((x) => x.id === screen.id);
    const parts = m ? partsOf(events, m.id) : [];
    const after = m ? incomplete.find((x) => x.m.id !== m.id)?.m.id : undefined;
    return (
      <>
        {status}
        <ModuleForm key={screen.n} lang={lang} now={now} editing={!!m} hasNext={!m || (missing.has(m.id) && !!after)}
          start={m ? { name: m.name, parts: parts.length ? parts : [emptyPart], unsureDate: !!r.unknown[m.id]?.date, coef: m.coef, unknownCoef: !m.coef && !!r.unknown[m.id]?.coef, level: r.levels[m.id] } : emptyDraft}
          others={modules.filter((x) => x.id !== m?.id).map((x) => ({ name: x.name, parts: partsOf(events, x.id) }))}
          onCancel={() => { setSaid(""); setScreen({ at: "list" }); }}
          onSave={(d, more) => {
            onSave(d, m?.id);
            if (more) form(after); else setScreen({ at: "list" });
            setSaid(fill((m ? E.saved : E.added)[lang], "m", isolate(d.name.trim())));
          }} />
        {m && <Section>{study(m)}</Section>}
      </>
    );
  }

  if (!modules.length) return (
    <>
      {status}
      <Section title={E.startTitle[lang]}>
        <p className="text-ink-700">{E.startText[lang]}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Choice icon="plus" title={E.byHand[lang]} text={E.byHandText[lang]} onClick={() => form()} />
          {canRead && <Choice icon="doc" title={E.byFile[lang]} text={E.byFileText[lang]} onClick={() => setScreen({ at: "file" })} />}
        </div>
      </Section>
    </>
  );

  return (
    <>
      {status}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">{T.modules[lang]}</h2>
            <p className="text-sm text-ink-700">{fill(E.count[lang], "n", modules.length)} · {incomplete.length ? <strong>{fill(E.toComplete[lang], "n", incomplete.length)}</strong> : E.allReady[lang]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={() => form()}><Icon name="plus" size={18} />{E.addExam[lang]}</button>
            {canRead && <button type="button" className={btnGhost} onClick={() => setScreen({ at: "file" })}>{E.file[lang]}</button>}
          </div>
        </div>

        <p className="mt-3 text-sm text-ink-700">{K.quick[lang]}</p>
        {incomplete.length > 2 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-brand-50 p-3">
            <p className="text-sm font-semibold">{K.rest[lang]}</p>
            {lack("coef").length > 0 && <Coef lang={lang} name={K.rest[lang]} onPick={(q) => onQuick(lack("coef"), q)} />}
            {lack("level").length > 0 && <LevelPick lang={lang} name={K.rest[lang]} onPick={(level) => onQuick(lack("level"), { level })} />}
          </div>
        )}
        <ul className="mt-2 divide-y divide-ink-100">
          {rows.map(({ m, parts, date }) => {
            const lacks = missing.get(m.id) ?? [];
            const over = !!date && date < today;
            const more = parts.length > 1 || !!parts[0]?.time || !!parts[0]?.place;
            return (
              <li key={m.id} className="flex gap-3 py-4 sm:gap-4">
                <DateTile lang={lang} date={date} muted={over} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2 max-sm:min-h-16 max-sm:gap-0">
                    <div className="min-w-0 pt-0.5">
                      <h3 className="text-base leading-snug break-words max-[359px]:text-sm sm:text-lg"><bdi>{m.name}</bdi></h3>
                      {date && <p className="text-sm text-ink-700">{over ? T.examPast[lang] : inDays(lang, date, now)}{r.unknown[m.id]?.date && ` · ${E.notSure[lang]}`}</p>}
                      {more && parts.map((p, i) => (
                        <p key={i} className="text-sm text-ink-500">{parts.length > 1 && <><span className="font-semibold">{E.kinds[p.kind][lang]}</span> {fmt(lang, p.date, { day: "numeric", month: "short" })} </>}{p.time && <Hours from={p.time} to={p.end} />}{p.place && <> · <bdi>{p.place}</bdi></>}</p>
                      ))}
                    </div>
                    <div className="flex shrink-0">
                      <button type="button" className={`${btnGhost} max-sm:w-11 max-sm:px-0`} onClick={() => form(m.id)}><Icon name="edit" size={18} className="sm:hidden" /><span className="max-sm:sr-only">{E.edit[lang]}</span><span className="sr-only"> {m.name}</span></button>
                      <button type="button" aria-label={`${c(lang, "remove")} ${m.name}`} aria-expanded={asking === m.id} className="grid size-11 place-items-center rounded-full text-ink-500 hover:bg-ink-50" onClick={() => setAsking(asking === m.id ? undefined : m.id)}><Icon name="x" size={18} /></button>
                    </div>
                  </div>
                  {!parts.length && (
                    <div className={`mt-2 flex flex-wrap items-center gap-2 ${lacks.includes("date") ? "rounded-2xl bg-sun-50 p-2" : ""}`}>
                      <div className="w-44"><input type="date" aria-label={`${T.examDate[lang]} : ${m.name}`} min={today} onChange={(e) => { if (e.target.value >= today) onQuick([m.id], { date: e.target.value }); }} className={`${inputBase} h-11`} /></div>
                      <button type="button" aria-pressed={!!r.unknown[m.id]?.date} onClick={() => onQuick([m.id], { unknownDate: !r.unknown[m.id]?.date })} className={chip(!!r.unknown[m.id]?.date)}>{K.notAnnounced[lang]}</button>
                    </div>
                  )}
                  {/* On a phone these rows start under the date: the taps need the width. */}
                  <div className="mt-2 flex flex-wrap items-start gap-x-3 gap-y-2 max-sm:-ms-17 max-sm:mt-3 max-sm:[&>*]:w-full">
                    <Coef lang={lang} name={m.name} value={m.coef} unknown={!m.coef && !!r.unknown[m.id]?.coef} lacks={lacks.includes("coef")} onPick={(q) => onQuick([m.id], q)} />
                    <LevelPick lang={lang} name={m.name} value={r.levels[m.id]} lacks={lacks.includes("level")} onPick={(level) => onQuick([m.id], { level })} />
                  </div>
                  {asking === m.id && (
                    <div role="alert" className="mt-3 rounded-2xl bg-danger-100 p-4">
                      <p className="text-sm font-semibold">{fill(E.sure[lang], "m", isolate(m.name))}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className="min-h-11 rounded-full bg-danger-600 px-5 text-sm font-bold text-white" onClick={() => { onRemove(m.id); setAsking(undefined); setSaid(fill(E.removed[lang], "m", isolate(m.name))); }}>{c(lang, "remove")}</button>
                        <button type="button" className={btnGhost} onClick={() => setAsking(undefined)}>{c(lang, "cancel")}</button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {!incomplete.length && !rows.some((x) => x.date) && <Note tone="warn">{E.oneDate[lang]}</Note>}
        <p className="mt-3 text-sm text-ink-500">{E.all[lang]}</p>
        {rows.some((x) => x.date && x.date > today) && <button type="button" className={`${btnPrimary} mt-4`} onClick={onAgenda}>{K.seeCalendar[lang]}</button>}
      </section>
    </>
  );
}

const chip = (on: boolean) => `min-h-11 rounded-xl border-2 px-3 text-sm font-semibold ${on ? "border-brand-500 bg-brand-500 text-white" : "border-ink-100 bg-white hover:border-brand-200"}`;
const COEFS = [1, 2, 3, 4, 5, 6];

/** The usual coefficients, one tap each. Another one is typed in the module's form. */
function Coef({ lang, name, value = 0, unknown = false, lacks = false, onPick }: { lang: Lang; name: string; value?: number; unknown?: boolean; lacks?: boolean; onPick: (q: Quick) => void }) {
  return (
    <div role="group" aria-label={`${T.coef[lang]} : ${name}`} className={`flex flex-wrap items-center gap-1 ${lacks ? "rounded-2xl bg-sun-50 p-1.5" : ""}`}>
      <span aria-hidden="true" className="w-full text-xs font-semibold text-ink-500">{T.coef[lang]}</span>
      {[...COEFS, ...(value && !COEFS.includes(value) ? [value] : [])].map((n) => <button key={n} type="button" aria-pressed={value === n} onClick={() => onPick({ coef: n, unknownCoef: false })} className={`${chip(value === n)} min-w-7.5 flex-1 px-0 sm:min-w-9`}>{n}</button>)}
      <button type="button" aria-pressed={unknown} aria-label={K.unknown[lang]} title={K.unknown[lang]} onClick={() => onPick({ coef: 0, unknownCoef: true })} className={`${chip(unknown)} min-w-7.5 flex-1 px-0 sm:min-w-9`}>?</button>
    </div>
  );
}

const LEVEL_ON = { 1: "border-success-600 bg-success-100", 2: "border-sun-500 bg-sun-100", 3: "border-danger-600 bg-danger-100" };
function LevelPick({ lang, name, value, lacks = false, onPick }: { lang: Lang; name: string; value?: Level; lacks?: boolean; onPick: (l: Level) => void }) {
  return (
    <div role="group" aria-label={`${E.level[lang]} : ${name}`} className={`flex flex-wrap items-center gap-1 ${lacks ? "rounded-2xl bg-sun-50 p-1.5" : ""}`}>
      <span aria-hidden="true" className="w-full text-xs font-semibold text-ink-500">{T.level[lang]}</span>
      {([1, 2, 3] as const).map((n) => <button key={n} type="button" aria-pressed={value === n} onClick={() => onPick(n)} className={`min-h-11 rounded-xl border-2 px-2.5 text-sm font-semibold ${value === n ? LEVEL_ON[n] : "border-ink-100 bg-white hover:border-brand-200"}`}>{T.levels[n][lang]}</button>)}
    </div>
  );
}

const Hours = ({ from, to }: { from: string; to?: string }) => <bdi dir="ltr" className="tabular-nums">{from}{to && ` – ${to}`}</bdi>;

function DateTile({ lang, date, muted }: { lang: Lang; date?: string; muted: boolean }) {
  return (
    <div aria-hidden="true" className={`grid h-16 w-14 shrink-0 content-center rounded-2xl text-center ${date && !muted ? "bg-brand-500 text-white" : "bg-ink-100 text-ink-700"}`}>
      <span className="font-display text-2xl leading-none font-semibold">{date ? fmt(lang, date, { day: "numeric" }) : "?"}</span>
      {date && <span className="mt-1 text-xs leading-none font-semibold">{fmt(lang, date, { month: "short" })}</span>}
    </div>
  );
}

function Choice({ icon, title, text, onClick }: { icon: "plus" | "doc"; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-4 rounded-3xl border-2 border-ink-100 p-5 text-start transition-colors hover:border-brand-500 hover:bg-brand-50">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700"><Icon name={icon} size={24} /></span>
      <span><span className="block text-lg font-semibold">{title}</span><span className="block text-sm text-ink-700">{text}</span></span>
    </button>
  );
}

/* ───────── One module ───────── */

const seg = "flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border-2 border-ink-100 px-2 text-center font-semibold hover:bg-ink-50 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-700 has-focus-visible:ring-2 has-focus-visible:ring-brand-500 has-focus-visible:ring-offset-2";
const legend = "mb-3 font-display text-lg font-semibold";

function ModuleForm({ lang, now, start, others, editing, hasNext, onSave, onCancel }: {
  lang: Lang; now: Date; start: ModuleDraft; others: { name: string; parts: ExamPart[] }[]; editing: boolean;
  /** Another module can follow: a new one, or the next to complete. */ hasNext: boolean;
  onSave: (d: ModuleDraft, more: boolean) => void; onCancel: () => void;
}) {
  const [d, setD] = useState(start);
  const [error, setError] = useState<DraftError>();
  const name = useRef<HTMLInputElement>(null);
  useEffect(() => { name.current?.focus(); }, []);
  const put = (p: Partial<ModuleDraft>) => { setD({ ...d, ...p }); setError(undefined); };
  const part = (i: number, p: Partial<ExamPart>) => put({ parts: d.parts.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const save = (more: boolean) => {
    const wrong = draftError(d, others.map((o) => o.name));
    setError(wrong);
    if (wrong) { if (wrong !== "end") name.current?.focus(); return; }
    onSave(d, more);
  };
  const many = d.parts.length > 1;

  return (
    <form noValidate className={`${card} space-y-7`} onSubmit={(e) => { e.preventDefault(); save(hasNext); }}>
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">{editing ? <bdi>{start.name}</bdi> : E.newTitle[lang]}</h2>
          <button type="button" className={btnGhost} onClick={onCancel}>{c(lang, "cancel")}</button>
        </div>
        <Field label={T.moduleName[lang]}>
          <input ref={name} value={d.name} maxLength={80} dir={d.name ? "auto" : undefined} autoComplete="off" placeholder={E.example[lang]} aria-invalid={error === "name" || error === "double"} aria-describedby="rv-error" onChange={(e) => put({ name: e.target.value })} className={inputBase} />
        </Field>
        {(error === "name" || error === "double") && <p id="rv-error" role="alert" className="mt-2 text-sm font-semibold text-danger-600">{E.errors[error][lang]}</p>}
      </div>

      <fieldset>
        <legend className={legend}>{E.when[lang]}</legend>
        <div className="space-y-4">
          {d.parts.map((p, i) => {
            const same = clash(p, [...others, { name: d.name, parts: d.parts.filter((_, k) => k < i) }]);
            const label = many ? <span className="sr-only"> {fill(E.part[lang], "n", i + 1)}</span> : null;
            return (
              <div key={i} role={many ? "group" : undefined} aria-label={many ? fill(E.part[lang], "n", i + 1) : undefined} className={i ? "border-t border-ink-100 pt-4" : ""}>
                {many && (
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <select aria-label={`${E.kind[lang]}, ${fill(E.part[lang], "n", i + 1)}`} value={p.kind} onChange={(e) => part(i, { kind: e.target.value as ExamKind })} className={`${inputBase} max-w-44 font-semibold`}>
                      {(["written", "practical", "oral", "other"] as const).map((k) => <option key={k} value={k}>{E.kinds[k][lang]}</option>)}
                    </select>
                    <button type="button" className={btnGhost} onClick={() => put({ parts: d.parts.filter((_, k) => k !== i) })}>{c(lang, "remove")}{label}</button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="col-span-2 lg:col-span-1"><Field label={(d.unsureDate ? E.likely : E.date)[lang]} hint={d.unsureDate ? c(lang, "optional") : undefined}><input type="date" value={p.date} onChange={(e) => part(i, { date: e.target.value })} className={inputBase} /></Field></div>
                  <Field label={E.from[lang]}><input type="time" value={p.time} onChange={(e) => part(i, { time: e.target.value })} className={inputBase} /></Field>
                  <Field label={E.to[lang]}><input type="time" value={p.end} disabled={!p.time} onChange={(e) => part(i, { end: e.target.value })} className={`${inputBase} disabled:bg-ink-50`} /></Field>
                  <div className="col-span-2 lg:col-span-1"><Field label={E.place[lang]} hint={c(lang, "optional")}><input value={p.place} maxLength={60} dir={p.place ? "auto" : undefined} autoComplete="off" onChange={(e) => part(i, { place: e.target.value })} className={inputBase} /></Field></div>
                </div>
                {p.date && (p.date > iso(now)
                  ? <p className="mt-2 text-sm font-semibold text-brand-700">{fmt(lang, p.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {inDays(lang, p.date, now)}</p>
                  : <p className="mt-2 text-sm font-semibold text-danger-600">{E.past[lang]}</p>)}
                {same && <p className="mt-2 text-sm font-semibold text-danger-600">{fill(E.clash[lang], "m", isolate(same))}</p>}
              </div>
            );
          })}
        </div>
        {error === "end" && <p role="alert" className="mt-2 text-sm font-semibold text-danger-600">{E.errors.end[lang]}</p>}
        <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 py-2">
          <input type="checkbox" checked={d.unsureDate} onChange={(e) => put({ unsureDate: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-brand-500" />
          <span><span className="font-semibold">{E.unsure[lang]}</span>{d.unsureDate && <span className="block text-sm text-ink-700">{E.unsureText[lang]}</span>}</span>
        </label>
        {d.parts.length < MAX_PARTS && <button type="button" className={`${btnGhost} -ms-3`} onClick={() => put({ parts: [...d.parts, { ...emptyPart, kind: "practical" }] })}><Icon name="plus" size={16} />{E.more[lang]}</button>}
      </fieldset>

      <div className="grid gap-7 lg:grid-cols-2">
        <fieldset>
          <legend className={legend}>{T.coef[lang]}</legend>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <Step icon="−" label={E.less1[lang]} disabled={d.coef <= 1} onClick={() => put({ coef: Math.max(1, d.coef - 1) })} />
              <input type="number" min={0.5} max={MAX_COEF} step={0.5} inputMode="decimal" aria-label={T.coef[lang]} placeholder="–" value={d.coef || ""} onChange={(e) => put({ coef: Math.min(MAX_COEF, Math.max(0, Number(e.target.value) || 0)), unknownCoef: false })} className="h-12 w-20 rounded-2xl border border-ink-300 text-center text-lg font-bold focus:border-brand-500" />
              <Step icon="+" label={E.more1[lang]} disabled={d.coef >= MAX_COEF} onClick={() => put({ coef: Math.min(MAX_COEF, d.coef + 1), unknownCoef: false })} />
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><input type="checkbox" checked={d.unknownCoef} onChange={(e) => put({ unknownCoef: e.target.checked, ...(e.target.checked && { coef: 0 }) })} className="size-5 accent-brand-500" />{E.noCoef[lang]}</label>
          </div>
          <p className="mt-1 text-sm text-ink-500">{(d.unknownCoef ? E.noCoefText : E.weight)[lang]}</p>
        </fieldset>
        <fieldset>
          <legend className={legend}>{E.level[lang]}</legend>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as const).map((n) => <label key={n} className={seg}><input type="radio" name="rv-level" checked={d.level === n} onChange={() => put({ level: n })} className="sr-only" />{T.levels[n][lang]}</label>)}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-col gap-2 border-t border-ink-100 pt-5 sm:flex-row">
        {hasNext && <button type="submit" className={btnPrimary}>{(editing ? E.saveNext : E.addNext)[lang]}</button>}
        <button type={hasNext ? "button" : "submit"} className={hasNext ? btnSecondary : btnPrimary} onClick={hasNext ? () => save(false) : undefined}>{editing ? c(lang, "save") : E.addLast[lang]}</button>
      </div>
    </form>
  );
}

function Step({ icon, label, disabled, onClick }: { icon: string; label: string; disabled: boolean; onClick: () => void }) {
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-12 place-items-center rounded-full border-2 border-brand-500 text-2xl leading-none font-semibold text-brand-700 hover:bg-brand-50 disabled:border-ink-100 disabled:text-ink-300">{icon}</button>;
}
