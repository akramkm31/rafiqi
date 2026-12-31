"use client";

import { useEffect, useRef } from "react";
import { btnGhost, btnPrimary } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { card, Pill } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { runsOf, sideOf } from "../darja";
import type { Answers, Result } from "../chats";
import { K, U, V } from "../texts";
import { masteryOf, type Course, type Mastery, type Progress, type Question, type TNotion } from "../tutor";

/** What the tutor shows. The learning loop itself is in Tutor.tsx, its rules in tutor.ts. */
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** What the tutor wrote. In Arabic or darja, formulas and course words keep their own direction: "0 x inf" would read backwards. */
export function Said({ text, className }: { text: string; className?: string }) {
  const side = sideOf(text);
  return <div dir={side} className={className}>{side === "ltr" ? text : runsOf(text).map((r, i) => (r.ltr ? <bdi key={i} dir="ltr">{r.text}</bdi> : r.text))}</div>;
}

/** The notions in the order they are taught, as a path the student moves along. */
export function NotionPath({ lang, course, mastery, nextId, onStudy }: { lang: Lang; course: Course; mastery: Record<string, Mastery>; nextId?: string; /** Undefined where the assistant cannot answer. */ onStudy?: (n: TNotion) => void }) {
  return (
    <section className={card}>
      <h2 className="font-display text-xl font-semibold">{U.order[lang]}</h2>
      {/* Written in the language of the day the files were read: said only where it is still that of the page. */}
      {course.strategy && (sideOf(course.strategy) === "rtl") === (lang === "ar") && <p dir="auto" className="mt-1 text-ink-700">{course.strategy}</p>}
      {course.chapters.map((ch) => {
        const notions = course.notions.filter((n) => n.chapterId === ch.id);
        return (
          <div key={ch.id} className="mt-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-semibold"><bdi>{ch.title}</bdi></h3>
              <span className="shrink-0 text-sm text-ink-500"><bdi dir="ltr">{notions.filter((n) => masteryOf(mastery, n.id).state === "mastered").length} / {notions.length}</bdi></span>
            </div>
            <ol className="mt-3">
              {notions.map((n, i) => {
                const m = masteryOf(mastery, n.id);
                const isNext = n.id === nextId;
                const dot = m.state === "mastered" ? "bg-success-600 text-white" : isNext ? "bg-sun-500 text-ink-900" : m.state === "learning" ? "bg-brand-100 text-brand-700" : "border-2 border-ink-300 bg-white";
                return (
                  <li key={n.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < notions.length - 1 && <span aria-hidden="true" className="absolute bottom-0 start-[13px] top-7 w-0.5 bg-ink-100" />}
                    <span aria-hidden="true" className={`relative grid size-7 shrink-0 place-items-center rounded-full ${dot}`}>
                      {m.state === "mastered" ? <Icon name="check" size={16} /> : m.state === "learning" ? <Icon name="clock" size={16} /> : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={isNext ? "font-bold" : ""}><bdi>{n.name}</bdi></p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
                        <span>{U.states[m.state][lang]}</span>
                        {n.priority === 1 && <Pill tone="sun">{U.essential[lang]}</Pill>}
                        {n.complex && <Pill>{U.complex[lang]}</Pill>}
                      </div>
                    </div>
                    {onStudy && <button type="button" className={`${btnGhost} -my-2 shrink-0`} onClick={() => onStudy(n)}>{(m.state === "mastered" ? U.reopen : K.study)[lang]}<span className="sr-only"> {n.name}</span></button>}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
      {course.exerciseTypes.length > 0 && <p className="mt-5 border-t border-ink-100 pt-4 text-sm text-ink-700"><span className="font-semibold">{U.exerciseTypes[lang]} :</span> <span dir="auto">{course.exerciseTypes.join(lang === "ar" ? "، " : ", ")}</span></p>}
    </section>
  );
}

/** What needs work, in the words of the last corrections. Nothing is shown when there is nothing to say. */
export function WeakPoints({ lang, progress: p }: { lang: Lang; progress: Progress }) {
  if (!p.weak.length) return null;
  return (
    <section className={card}>
      <h2 className="font-display text-xl font-semibold">{U.weak[lang]}</h2>
      <ul className="mt-3 space-y-3">
        {p.weak.map((w) => (
          <li key={w.notion.id} className="rounded-2xl bg-sun-50 px-4 py-3">
            <p className="font-semibold"><bdi>{w.notion.name}</bdi></p>
            {w.gaps.map((g) => <p key={g} className="text-sm text-ink-700"><bdi>{g}</bdi></p>)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────── The lesson ───────── */

export function Thinking({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-3 text-ink-700">
      <span aria-hidden="true" className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="size-2 animate-dot rounded-full bg-brand-500" style={{ animationDelay: `${d}ms` }} />)}</span>
      {text}
    </p>
  );
}

/** Why an answer is right or wrong, and the right one. */
function Why({ lang, q, res }: { lang: Lang; q: Question; res: Result }) {
  return (
    <>
      {res.feedback && <Said text={res.feedback} className="text-sm" />}
      {res.correct && q.explain && <Said text={q.explain} className="text-sm text-ink-700" />}
      {!res.correct && (
        <div className="mt-2 rounded-2xl bg-ink-50 px-4 py-3 text-sm">
          <p className="text-ink-500">{V.rightAnswer[lang]}</p>
          <p className="font-semibold" dir="auto">{q.kind === "mcq" ? q.choices[q.answer] : q.expected}</p>
          {q.explain && <Said text={q.explain} className="mt-1 text-ink-700" />}
        </div>
      )}
    </>
  );
}

/** One question on the screen at a time, corrected as soon as it is answered. The answer is then final. */
export function QuizStep({ lang, title, intro, known, questions, index, answers, marks, busy, onAnswer, onMove, onCheck, onNext }: {
  lang: Lang; /** Only when it adds to the name of the notion, already above. */ title?: string; intro: string; /** They already had an evaluation here: a phone keeps its room for the question. */ known: boolean; questions: Question[]; index: number; answers: Answers; marks: Record<string, Result>; busy: boolean;
  onAnswer: (id: string, value: string | number) => void; onMove: (index: number) => void; onCheck: () => void; onNext: () => void;
}) {
  const heading = useRef<HTMLParagraphElement>(null), after = useRef<HTMLDivElement>(null);
  const q = questions[index], mark = marks[q.id];
  // A new question: keyboard and screen-reader users land on it, not on the button they just pressed.
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [q.id]);
  // The correction opens under the answers: it is brought into view, from its first word when it is taller than the screen.
  useEffect(() => {
    const it = after.current, box = it?.closest<HTMLElement>(".overflow-y-auto");
    if (!mark || !it || !box) return;
    // The conversation alone moves, never the page around it.
    const a = it.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.height + 32 > b.height) box.scrollTop += a.top - b.top - 8;
    else if (a.bottom + 24 > b.bottom) box.scrollTop += a.bottom + 24 - b.bottom;
  }, [mark, q.id]);
  const given = answers[q.id];
  const answered = q.kind === "mcq" ? given !== undefined : !!String(given ?? "").trim();
  const last = index === questions.length - 1;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!answered || busy) return; if (mark) onNext(); else onCheck(); }}>
      {title && <h3 className="font-semibold" dir="auto">{title}</h3>}
      {index === 0 && <p className={`mt-1 text-sm text-ink-700 ${known ? "max-sm:hidden" : ""}`}>{intro}</p>}
      <div className="mt-2 flex items-center justify-between gap-3 text-sm text-ink-500 sm:mt-5">
        <p>{fill(V.question[lang], { i: index + 1, n: questions.length })}</p>
        <span aria-hidden="true" className="flex gap-1.5">
          {questions.map((x, k) => <span key={x.id} className={`size-2.5 rounded-full ${marks[x.id] ? (marks[x.id].correct ? "bg-success-600" : "bg-danger-600") : k === index ? "bg-brand-500" : "bg-ink-300"}`} />)}
        </span>
      </div>
      <p ref={heading} tabIndex={-1} id={`q-${q.id}`} className="mt-1 whitespace-pre-wrap text-base font-semibold outline-none sm:text-lg" dir="auto">{q.q}</p>
      {q.kind === "mcq" ? (
        <div role="radiogroup" aria-labelledby={`q-${q.id}`} className="mt-3 space-y-2 sm:mt-4">
          {q.choices.map((text, k) => {
            const right = !!mark && k === q.answer, wrong = !!mark && k === given && !right;
            const look = right ? "border-success-600 bg-success-100 font-semibold" : wrong ? "border-danger-600 bg-danger-100 font-semibold"
              : mark ? "border-ink-100 text-ink-500" : given === k ? "cursor-pointer border-brand-500 bg-brand-50 font-semibold" : "cursor-pointer border-ink-100 hover:bg-ink-50";
            return (
              <label key={k} dir="auto" className={`flex min-h-11 items-center gap-3 rounded-2xl border-2 px-3 py-2 focus-within:ring-offset-2 sm:min-h-13 sm:px-4 sm:py-3 focus-within:ring-2 focus-within:ring-brand-500 ${look}`}>
                <input type="radio" name={q.id} checked={given === k} disabled={busy || !!mark} onChange={() => onAnswer(q.id, k)} className="size-5 shrink-0 accent-brand-500" />
                <span className="min-w-0 flex-1">{text}</span>
                {(right || wrong) && <Icon name={right ? "check" : "x"} size={20} className={`shrink-0 ${right ? "text-success-600" : "text-danger-600"}`} />}
              </label>
            );
          })}
        </div>
      ) : (
        <textarea aria-labelledby={`q-${q.id}`} placeholder={U.yourAnswer[lang]} disabled={busy} readOnly={!!mark} maxLength={2000} rows={3} dir="auto" value={String(given ?? "")} onChange={(e) => onAnswer(q.id, e.target.value)}
          className="mt-3 w-full rounded-2xl border border-ink-300 bg-white px-3 py-2.5 text-base sm:mt-4 sm:min-h-36 sm:px-4 sm:py-3 placeholder:text-ink-500 focus:border-brand-500" />
      )}
      <div ref={after}>
      <div role="status">
        {mark && (
          <div className="mt-4 space-y-1 rounded-2xl bg-white p-4">
            <p className={`flex items-center gap-2 font-semibold ${mark.correct ? "text-success-600" : "text-danger-600"}`}><Icon name={mark.correct ? "check" : "x"} size={20} />{(mark.correct ? U.right : U.wrong)[lang]}</p>
            <Why lang={lang} q={q} res={mark} />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-5">
        {index > 0 ? <button type="button" className={btnGhost} disabled={busy} onClick={() => onMove(index - 1)}>{V.previous[lang]}</button> : <span />}
        <button type="submit" className={btnPrimary} disabled={!answered || busy}>{(!mark ? K.checkOne : last ? K.seeResult : V.nextQuestion)[lang]}</button>
      </div>
      </div>
    </form>
  );
}

/** Each answer with its correction. Right and wrong are said in words and with a sign, never by the colour alone. */
export function Corrections({ lang, questions, answers, results, contested, canContest, busy, onContest }: {
  lang: Lang; questions: Question[]; answers: Answers; results: Result[]; contested: number[]; /** Only the last evaluation can still change. */ canContest: boolean; busy: boolean; onContest: (i: number) => void;
}) {
  return (
    <ol className="divide-y divide-ink-100">
      {questions.map((q, i) => {
        const res = results[i];
        const mine = q.kind === "mcq" ? q.choices[answers[q.id] as number] ?? "" : String(answers[q.id] ?? "");
        return (
          <li key={q.id} className="flex gap-3 py-4">
            <span aria-hidden="true" className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${res.correct ? "bg-success-100 text-success-600" : "bg-danger-100 text-danger-600"}`}><Icon name={res.correct ? "check" : "x"} size={16} /></span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="whitespace-pre-wrap font-semibold" dir="auto">{q.q}</p>
              <p className="text-sm"><span className={`font-semibold ${res.correct ? "text-success-600" : "text-danger-600"}`}>{(res.correct ? U.right : U.wrong)[lang]}</span> · <span className="text-ink-700">{U.yourAnswer[lang]} : <bdi>{mine}</bdi></span></p>
              <Why lang={lang} q={q} res={res} />
              {contested.includes(i) ? <p className="text-sm text-ink-500">{U.contested[lang]}</p>
                : canContest && !res.correct && <button type="button" className={`${btnGhost} -ms-3`} disabled={busy} onClick={() => onContest(i)}>{U.contest[lang]}<span className="sr-only"> ({i + 1})</span></button>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
