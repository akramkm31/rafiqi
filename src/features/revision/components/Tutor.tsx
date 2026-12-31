"use client";

import { useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { newId, Note, Pill, Section } from "@/features/hub/kit";
import type { StopAction } from "@/features/rafiqi/safety";
import type { Lang } from "@/lib/types";
import type { Revision } from "../state";
import { S, U } from "../texts";
import {
  approachFor, courseFrom, evaluated, explained, masteryOf, mcqRight, nextNotion, progressOf, reopened, usableQuestions,
  VALIDATION_SIZE, type AnalysisIn, type Course, type DocKind, type Mastery, type Question, type TNotion,
} from "../tutor";
import { Timer } from "./Timer";

const URL = "/api/revision/tuteur";
const MAX_BYTES = 6_000_000;
const KINDS: DocKind[] = ["course", "td", "td_solution", "other"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

interface Doc { id: string; kind: DocKind; name: string; size: number; data: string }
interface Turn { role: "student" | "tutor"; text: string }
interface Result { correct: boolean; gap: string; feedback: string }
interface Reply { analysis?: AnalysisIn; answer?: string; questions?: unknown[]; results?: Result[]; error?: string; stop?: { text: Record<Lang, string>; actions: StopAction[] } }
type Phase = "home" | "pomodoro" | "teach" | "quiz" | "result";

const base64 = (file: File) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(file);
});

/**
 * The revision tutor: documents read once, a strategy, then notion after notion: explanation, evaluation, a new
 * explanation of what was not understood, new targeted questions, until every answer is right. Files and the
 * conversation stay in memory; the course and the mastery of each notion are kept with the rest of "Mes révisions".
 */
export function Tutor({ lang, r, setRevision, modules, firstModule, examNow }: {
  lang: Lang; r: Revision; setRevision: (r: Revision) => void;
  /** Modules with an exam to come. */ modules: { id: string; name: string }[];
  /** The module of the next session, chosen first. */ firstModule?: string;
  examNow: boolean;
}) {
  // A built app has no tutor yet: it does not even ask.
  const [open, setOpen] = useState<boolean | undefined>(process.env.NODE_ENV === "development" ? undefined : false);
  const [chosen, setModuleId] = useState(firstModule ?? modules[0]?.id ?? "");
  // A module removed since, or whose exam is over, gives way to the next one.
  const moduleId = modules.some((m) => m.id === chosen) ? chosen : firstModule ?? modules[0]?.id ?? "";
  const [teachIn, setTeachIn] = useState<"ar" | "fr" | "en">(lang);
  const [docs, setDocs] = useState<Record<string, Doc[]>>({});
  const [phase, setPhase] = useState<Phase>("home");
  const [pomodoro, setPomodoro] = useState<boolean>();
  const [what, setWhat] = useState(false);
  const [notionId, setNotionId] = useState<string>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [results, setResults] = useState<Result[]>();
  const [asked, setAsked] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [stop, setStop] = useState<Reply["stop"]>();
  const [redo, setRedo] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // After an answer from the server, the page has been drawn again: the latest data is read from here, not from `r`.
  const latest = useRef(r);
  useEffect(() => { latest.current = r; }, [r]);
  const save = (p: Partial<Revision>) => { latest.current = { ...latest.current, ...p }; setRevision(latest.current); };

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    let live = true;
    fetch(URL).then((res) => live && setOpen(res.ok), () => live && setOpen(false));
    return () => { live = false; };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [turns, busy, phase]);

  if (open === undefined) return null;
  if (!open) return <Note>{U.closed[lang]}</Note>;
  if (examNow) return <Section title={U.module[lang]}><p className="font-semibold">{S.examNow[lang]}</p></Section>;

  const mod = modules.find((m) => m.id === moduleId);
  const course: Course | undefined = r.courses[moduleId];
  const myDocs = docs[moduleId] ?? [];
  const notion = course?.notions.find((n) => n.id === notionId);

  const call = async (body: object, label: string): Promise<Reply> => {
    setBusy(label); setNote(""); setStop(undefined);
    try {
      const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teach: teachIn, ...body }), signal: AbortSignal.timeout(150_000) });
      const reply = (await res.json()) as Reply;
      if (reply.stop) setStop(reply.stop);
      else if (reply.error) setNote((reply.error === "busy" ? U.busy : U.failed)[lang]);
      return reply;
    } catch {
      setNote(U.failed[lang]);
      return { error: "unavailable" };
    } finally { setBusy(""); }
  };
  const notionIn = (n: TNotion) => ({ module: mod?.name ?? "", name: n.name, keyPoints: n.keyPoints, ...(n.exercise && { exercise: n.exercise }) });
  const setMastery = (m: Mastery) => save({ mastery: { ...latest.current.mastery, [m.notionId]: m } });

  /* ── Documents ── */
  const add = async (kind: DocKind, files: FileList | null) => {
    setNote("");
    const chosen = [...(files ?? [])].filter((f) => f.type === "application/pdf");
    if (!chosen.length) return setNote(U.pdfOnly[lang]);
    if (myDocs.length + chosen.length > 8 || [...myDocs, ...chosen].reduce((n, f) => n + f.size, 0) > MAX_BYTES) return setNote(U.tooBig[lang]);
    const read = await Promise.all(chosen.map(async (f) => ({ id: newId(), kind, name: f.name, size: f.size, data: await base64(f) })));
    setDocs({ ...docs, [moduleId]: [...myDocs, ...read] });
  };
  const analyse = async () => {
    const reply = await call({ mode: "analyse", docs: myDocs.map((d) => ({ kind: d.kind, data: d.data })) }, U.analysing[lang]);
    if (!reply.analysis) return;
    const made = courseFrom(reply.analysis, moduleId, newId, new Date());
    if (!made.notions.length) return setNote(U.failed[lang]);
    const old = new Set(course?.notions.map((n) => n.id));
    const cur = latest.current;
    save({
      courses: { ...cur.courses, [moduleId]: made },
      mastery: Object.fromEntries(Object.entries(cur.mastery).filter(([id]) => !old.has(id))),
      // The notions also name the sessions of the plan, the essential ones first.
      notions: [...cur.notions.filter((n) => n.moduleId !== moduleId), ...made.notions.map((n) => ({ id: n.id, moduleId, name: n.name, priority: n.priority }))],
    });
    setRedo(false);
    setPhase("home");
  };

  /* ── Teaching ── */
  const teachNotion = async (n: TNotion, opts: { gaps?: string[]; ask?: string; history?: Turn[] } = {}) => {
    const m = masteryOf(latest.current.mastery, n.id);
    const history = opts.history ?? (n.id === notionId ? turns : []);
    const shown = opts.ask ? [...history, { role: "student" as const, text: opts.ask }] : history;
    setNotionId(n.id); setTurns(shown); setPhase("teach"); setResults(undefined);
    const reply = await call({
      mode: "teach", notion: notionIn(n), approach: approachFor(n, m), gaps: opts.gaps ?? [], first: m.explained === 0,
      history: history.slice(-12), ...(opts.ask && { question: opts.ask }),
    }, U.thinking[lang]);
    if (!reply.answer) { if (opts.ask) { setTurns(history); setQuestion(opts.ask); } return; }
    setTurns([...shown, { role: "tutor", text: reply.answer }]);
    if (!opts.ask) setMastery(explained(m));
  };
  const begin = () => { const n = course && nextNotion(course, latest.current.mastery); if (n) void teachNotion(n, { history: [] }); };

  /* ── Evaluation ── */
  const toQuiz = async (n: TNotion) => {
    const m = masteryOf(latest.current.mastery, n.id);
    const reply = await call({
      mode: "quiz", notion: notionIn(n), gaps: m.gaps, count: m.gaps.length ? 4 : VALIDATION_SIZE,
      exerciseTypes: course?.exerciseTypes ?? [], previous: (asked[n.id] ?? []).slice(-12),
    }, U.thinking[lang]);
    const qs = usableQuestions(reply.questions ?? [], newId);
    if (qs.length < VALIDATION_SIZE) { if (!reply.error && !reply.stop) setNote(U.failed[lang]); return; }
    setQuestions(qs); setAnswers({}); setResults(undefined); setPhase("quiz");
    setAsked({ ...asked, [n.id]: [...(asked[n.id] ?? []), ...qs.map((q) => q.q)] });
  };
  const submit = async (n: TNotion) => {
    const local = questions.map((q) => (q.kind === "mcq" ? mcqRight(q, answers[q.id] as number | undefined) : undefined));
    // Open answers, and wrong choices to understand what was confused, go to the tutor; right choices need nothing.
    const toGrade = questions.flatMap((q, i) => (local[i] === true ? [] : [{
      i, item: q.kind === "mcq"
        ? { q: q.q, expected: q.choices[q.answer], answer: q.choices[answers[q.id] as number] ?? "", correct: false }
        : { q: q.q, expected: q.expected, answer: String(answers[q.id] ?? "").trim() },
    }]));
    let graded: Result[] = [];
    if (toGrade.length) {
      const reply = await call({ mode: "grade", notion: notionIn(n), items: toGrade.map((g) => g.item) }, U.checking[lang]);
      if (!reply.results) return;
      graded = reply.results;
    }
    const all = questions.map((_, i) => {
      const k = toGrade.findIndex((g) => g.i === i);
      return k < 0 ? { correct: true, gap: "", feedback: "" } : graded[k] ?? { correct: false, gap: "", feedback: "" };
    });
    setResults(all);
    setMastery(evaluated(masteryOf(latest.current.mastery, n.id), all));
    setPhase("result");
  };

  const progress = course && progressOf(course, r.mastery);
  const mastery = notion && masteryOf(r.mastery, notion.id);

  return (
    <div className="space-y-4">
      <Note tone="warn">{U.essai[lang]}</Note>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">{U.module[lang]}
          <select value={moduleId} disabled={!!busy || phase !== "home"} onChange={(e) => { setModuleId(e.target.value); setPhase("home"); }} className={`${inputBase} mt-1`}>
            {modules.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === firstModule ? ` (${U.next[lang]})` : ""}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">{U.teachIn[lang]}
          <select value={teachIn} onChange={(e) => setTeachIn(e.target.value as typeof teachIn)} className={`${inputBase} mt-1`}>
            <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
          </select>
        </label>
      </div>

      {(!course || redo) && phase === "home" && (
        <Section title={U.docsTitle[lang]}>
          <p className="text-sm text-ink-700">{U.docsText[lang]}</p>
          {redo && <div className="mt-2"><Note tone="warn">{U.reanalyseWarn[lang]}</Note></div>}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {KINDS.map((kind) => (
              <label key={kind} className={`${btnSecondary} cursor-pointer justify-center focus-within:ring-2 focus-within:ring-brand-500`}>
                <Icon name="plus" size={16} />{U.add[lang]} : {U.kinds[kind][lang]}
                <input type="file" accept="application/pdf" multiple className="sr-only" onChange={(e) => { void add(kind, e.target.files); e.target.value = ""; }} />
              </label>
            ))}
          </div>
          {myDocs.length > 0 && (
            <ul className="mt-3 divide-y divide-ink-100">
              {myDocs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
                  <span><span className="font-semibold">{U.kinds[d.kind][lang]}</span> · <bdi>{d.name}</bdi></span>
                  <button type="button" className={btnGhost} onClick={() => setDocs({ ...docs, [moduleId]: myDocs.filter((x) => x.id !== d.id) })}>{U.remove[lang]}<span className="sr-only"> {d.name}</span></button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={`${btnPrimary} mt-3`} disabled={!myDocs.length || !!busy} onClick={() => void analyse()}>{U.analyse[lang]}</button>
        </Section>
      )}

      {course && phase === "home" && !redo && (
        <Section title={U.strategy[lang]}>
          {course.strategy && <p dir="auto" className="text-ink-700">{course.strategy}</p>}
          <h3 className="mt-4 font-semibold">{U.order[lang]}</h3>
          <ol className="mt-2 space-y-3">
            {course.chapters.map((ch) => (
              <li key={ch.id}>
                <p className="text-sm font-bold text-ink-500" dir="auto">{ch.title}</p>
                <ul className="mt-1 space-y-1">
                  {course.notions.filter((n) => n.chapterId === ch.id).map((n) => {
                    const m = masteryOf(r.mastery, n.id);
                    return (
                      <li key={n.id} className="flex flex-wrap items-center gap-2">
                        <Icon name={m.state === "mastered" ? "check" : "clock"} size={16} />
                        <span dir="auto">{n.name}</span>
                        {n.priority === 1 && <Pill tone="sun">{U.essential[lang]}</Pill>}
                        {n.complex && <Pill>{U.complex[lang]}</Pill>}
                        <span className="text-sm text-ink-500">· {U.states[m.state][lang]}</span>
                        {m.state === "mastered" && <button type="button" className={btnGhost} onClick={() => setMastery(reopened(m))}>{U.reopen[lang]}<span className="sr-only"> {n.name}</span></button>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          {course.exerciseTypes.length > 0 && <p className="mt-3 text-sm text-ink-700"><span className="font-semibold">{U.exerciseTypes[lang]} :</span> <span dir="auto">{course.exerciseTypes.join(lang === "ar" ? "، " : ", ")}</span></p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {nextNotion(course, r.mastery)
              ? <button type="button" className={btnPrimary} onClick={() => setPhase("pomodoro")}>{U.start[lang]}</button>
              : <Note tone="ok">{U.allDone[lang]}</Note>}
            <button type="button" className={btnGhost} onClick={() => setRedo(true)}>{U.reanalyse[lang]}</button>
          </div>
        </Section>
      )}

      {phase === "pomodoro" && (
        <Section title={U.start[lang]}>
          <p className="font-semibold">{U.pomodoroAsk[lang]}</p>
          {what && <p className="mt-2 text-ink-700">{U.pomodoroExplain[lang]}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => { setPomodoro(true); begin(); }}>{U.yes[lang]}</button>
            <button type="button" className={btnSecondary} onClick={() => { setPomodoro(false); begin(); }}>{U.no[lang]}</button>
            {!what && <button type="button" className={btnGhost} onClick={() => setWhat(true)}>{U.pomodoroWhat[lang]}</button>}
          </div>
        </Section>
      )}

      {(phase === "teach" || phase === "quiz" || phase === "result") && pomodoro && <Timer lang={lang} />}

      {notion && mastery && (phase === "teach" || phase === "quiz" || phase === "result") && (
        <Section title={`${U.notion[lang]} : ${notion.name}`}>
          <p className="text-sm text-ink-500" dir="auto">{course?.chapters.find((c) => c.id === notion.chapterId)?.title} · {U.states[mastery.state][lang]}</p>

          {phase === "teach" && (
            <>
              <div role="log" aria-live="polite" className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
                {turns.map((t, i) => (
                  <p key={i} dir="auto" className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-2 ${t.role === "student" ? "ms-auto bg-brand-500 text-white" : "bg-ink-50"}`}>
                    <span className="sr-only">{S.who[t.role === "student" ? "student" : "coach"][lang]} </span>{t.text}
                  </p>
                ))}
              </div>
              {turns.some((t) => t.role === "tutor") && !busy && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={btnPrimary} onClick={() => void toQuiz(notion)}><Icon name="check" size={18} />{U.understood[lang]}</button>
                  <button type="button" className={btnSecondary} onClick={() => void teachNotion(notion)}>{U.again[lang]}</button>
                </div>
              )}
              {turns.length > 0 && !busy && (
                <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const q = question.trim(); if (q) { setQuestion(""); void teachNotion(notion, { ask: q }); } }}>
                  <input aria-label={U.ask[lang]} placeholder={U.ask[lang]} maxLength={1000} dir="auto" value={question} onChange={(e) => setQuestion(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
                  <button type="submit" className={btnSecondary} disabled={!question.trim()}>{U.send[lang]}</button>
                </form>
              )}
            </>
          )}

          {(phase === "quiz" || phase === "result") && (
            <form className="mt-3 space-y-4" onSubmit={(e) => { e.preventDefault(); if (phase === "quiz") void submit(notion); }}>
              <h3 className="font-semibold">{fill(U.quizTitle[lang], { n: notion.name })}</h3>
              {phase === "quiz" && <p className="text-sm text-ink-700">{U.quizText[lang]}</p>}
              {questions.map((q, i) => {
                const res = results?.[i];
                return (
                  <fieldset key={q.id} className={`rounded-2xl border p-4 ${res ? (res.correct ? "border-success-600" : "border-danger-600") : "border-ink-100"}`}>
                    <legend className="px-1 font-semibold" dir="auto">{i + 1}. {q.q}</legend>
                    {q.kind === "mcq" ? (
                      <div className="mt-1 space-y-1">
                        {q.choices.map((c, k) => (
                          <label key={k} className="flex min-h-11 items-center gap-2" dir="auto">
                            <input type="radio" name={q.id} required disabled={phase === "result"} checked={answers[q.id] === k} onChange={() => setAnswers({ ...answers, [q.id]: k })} className="size-5 accent-brand-500" />
                            <span className={res && k === q.answer ? "font-semibold" : ""}>{c}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <textarea aria-label={U.yourAnswer[lang]} placeholder={U.yourAnswer[lang]} required disabled={phase === "result"} maxLength={2000} rows={3} dir="auto"
                        value={String(answers[q.id] ?? "")} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} className={`${inputBase} mt-1`} />
                    )}
                    {res && (
                      <div className="mt-2 text-sm" dir="auto">
                        <p className={`font-semibold ${res.correct ? "text-success-600" : "text-danger-600"}`}>{(res.correct ? U.right : U.wrong)[lang]}</p>
                        {res.feedback && <p>{res.feedback}</p>}
                        {!res.correct && q.explain && <p className="mt-1 text-ink-700">{q.explain}</p>}
                        {!res.correct && q.kind === "open" && <p className="mt-1 text-ink-700">{q.expected}</p>}
                      </div>
                    )}
                  </fieldset>
                );
              })}
              {phase === "quiz" && <button type="submit" className={btnPrimary} disabled={!!busy}>{U.check[lang]}</button>}
            </form>
          )}

          {phase === "result" && results && (
            <div className="mt-4 space-y-3">
              <p className="font-semibold">{fill(U.score[lang], { ok: results.filter((x) => x.correct).length, n: results.length })}</p>
              {mastery.state === "mastered" ? (
                <>
                  <Note tone="ok">{fill(U.mastered[lang], { n: notion.name })}</Note>
                  {course && nextNotion(course, r.mastery)
                    ? <button type="button" className={btnPrimary} onClick={() => { const n = nextNotion(course, latest.current.mastery); if (n) void teachNotion(n, { history: [] }); }}>{U.nextNotion[lang]}</button>
                    : <Note tone="ok">{U.allDone[lang]}</Note>}
                </>
              ) : (
                <>
                  <Note>{U.notYet[lang]}</Note>
                  <button type="button" className={btnPrimary} onClick={() => void teachNotion(notion, { gaps: mastery.gaps })}>{U.reteach[lang]}</button>
                </>
              )}
            </div>
          )}

          <div className="mt-4 border-t border-ink-100 pt-3">
            <button type="button" className={btnGhost} disabled={!!busy} onClick={() => { setPhase("home"); setPomodoro(undefined); setWhat(false); }}>{U.end[lang]}</button>
          </div>
        </Section>
      )}

      {busy && <p role="status" className="text-sm text-ink-500">{busy}</p>}
      {stop && (
        <div>
          <Note tone="warn">{stop.text[lang]}</Note>
          <div className="mt-2 flex flex-wrap gap-2">
            {stop.actions.map((a) => "call" in a ? <a key={a.call} href={`tel:${a.call}`} className={btnSecondary}>{a.call}</a>
              : "open" in a ? <a key={a.open} href={a.open === "safe" ? "#safe" : a.open === "aide" ? "#aide" : "/urgence"} className={btnSecondary}>{S.open[a.open][lang]}</a> : null)}
          </div>
        </div>
      )}
      <p role="status" className="text-sm font-semibold text-brand-700">{note}</p>
      <div ref={end} />

      {progress && mod && <ProgressPanel lang={lang} name={mod.name} progress={progress} />}
      {course && <p className="text-sm text-ink-500">{U.checkCourse[lang]}</p>}
    </div>
  );
}

function ProgressPanel({ lang, name, progress: p }: { lang: Lang; name: string; progress: NonNullable<ReturnType<typeof progressOf>> }) {
  const names = (list: TNotion[]) => (list.length ? list.map((n) => n.name).join(lang === "ar" ? "، " : ", ") : U.none[lang]);
  return (
    <Section title={fill(U.progress[lang], { m: name })}>
      <p className="font-semibold">{fill(U.percent[lang], { p: p.percent })}</p>
      <div role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} aria-label={fill(U.percent[lang], { p: p.percent })} className="mt-1 h-3 overflow-hidden rounded-full bg-ink-100">
        <div className="h-full rounded-full bg-success-600 transition-[width]" style={{ width: `${p.percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-ink-700">{p.successRate === undefined ? U.noRate[lang] : fill(U.rate[lang], { r: p.successRate, n: p.asked })}</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline font-semibold">{U.masteredList[lang]} ({p.mastered.length}) : </dt><dd className="inline" dir="auto">{names(p.mastered)}</dd></div>
        <div><dt className="inline font-semibold">{U.learningList[lang]} ({p.learning.length}) : </dt><dd className="inline" dir="auto">{names(p.learning)}</dd></div>
        <div><dt className="inline font-semibold">{U.todoList[lang]} ({p.todo.length}) : </dt><dd className="inline" dir="auto">{names(p.todo)}</dd></div>
      </dl>
      {p.weak.length > 0 && (
        <div className="mt-3">
          <h3 className="font-semibold text-danger-600">{U.weak[lang]}</h3>
          <ul className="mt-1 list-disc ps-5 text-sm">
            {p.weak.map((w) => <li key={w.notion.id} dir="auto"><span className="font-semibold">{w.notion.name}</span>{w.gaps.length > 0 && ` : ${w.gaps.join(" ; ")}`}</li>)}
          </ul>
        </div>
      )}
      {p.chapters.length > 0 && (
        <div className="mt-4">
          <h3 className="font-semibold">{U.chapters[lang]}</h3>
          <ul className="mt-2 space-y-2">
            {p.chapters.map((c) => (
              <li key={c.chapter.id}>
                <div className="flex justify-between gap-2 text-sm"><span dir="auto">{c.chapter.title}</span><span className="text-ink-500">{c.mastered}/{c.total}</span></div>
                <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(100 * c.mastered) / c.total}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
