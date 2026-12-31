"use client";

import { useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { Note } from "@/features/hub/kit";
import { LOCALE } from "@/components/shared";
import type { Lang } from "@/lib/types";
import { useAlone } from "../alone";
import { openQuiz, lastQuiz, type Chat as Talk, type QuizItem } from "../chats";
import type { Revision } from "../state";
import { K, S, U } from "../texts";
import { masteryOf, nextNotion, PAUSE_AFTER, pauseAfter, progressOf, type Course } from "../tutor";
import { sideOf } from "../darja";
import { useAiOpen } from "./FileRead";
import { printText } from "./print";
import { Bolt, BoostStuck } from "./Night";
import { Timer } from "./Timer";
import { Corrections, fill, QuizStep, Said, Thinking } from "./TutorParts";
import { DOC_TYPES } from "./useDocs";
import type { StudyModule, Tutor } from "./useTutor";

const NEW = "+";
const round = "grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 aria-pressed:bg-sun-500 aria-pressed:text-night-900";

/**
 * The assistant: a conversation that never waits for a step to be finished. Files dropped here start the first lesson; the
 * student writes as they speak, and explanations, evaluations and corrections follow by themselves.
 */
export function Chat({ lang, r, tutor, modules, moduleId, onModule, onFiles, reading, folderNote, examNow, tight, onProgress }: {
  lang: Lang; r: Revision; tutor: Tutor; modules: StudyModule[]; moduleId: string; onModule: (id: string) => void;
  onProgress: () => void; onFiles: (files: File[]) => void; /** What is being read for this module. */ reading?: string; folderNote?: string; examNow: boolean; /** Something is said above: the writing box still has to fit on the screen. */ tight: boolean;
}) {
  const open = useAiOpen(), alone = useAlone();
  const [timer, setTimer] = useState(false);
  const [past, setPast] = useState(false);
  const { chat, busy, stop, note } = tutor;
  const here = !!busy && busy.chat === chat?.id;
  const mod = modules.find((m) => m.id === moduleId);
  const course: Course | undefined = r.courses[moduleId];
  const notion = course?.notions.find((n) => n.id === chat?.notionId);
  const m = notion && masteryOf(r.mastery, notion.id);
  const quiz = openQuiz(chat), marked = lastQuiz(chat);
  const progress = course && progressOf(course, r.mastery);
  const complete = !!course && progress?.mastered.length === course.notions.length;
  const summed = chat?.items.some((x) => x.kind === "text" && x.summary);
  const following = course && (progress?.due[0] ?? nextNotion(course, r.mastery, { soon: mod?.soon }));

  // A new message is read from its first line. An explanation that follows a correction waits below it.
  const log = useRef<HTMLDivElement>(null);
  const items = chat?.items ?? [];
  const last = quiz ?? items.at(-1), beforeLast = items.at(-2);
  const spot = last && `${last.id}${last.kind === "quiz" ? `${last.at}${!!last.results}` : ""}`;
  const stay = beforeLast?.kind === "quiz" && last?.kind === "text" && last.role === "tutor";
  const seen = useRef<string>(undefined);
  useEffect(() => {
    // A conversation just opened goes to where it stopped, even then.
    const opened = seen.current !== chat?.id;
    seen.current = chat?.id;
    if (!spot || (stay && !opened)) return;
    const box = log.current, to = box?.querySelector<HTMLElement>("[data-last]");
    if (box && to) box.scrollTo({ top: to.offsetTop - 16 });
  }, [spot, stay, chat?.id]);
  useEffect(() => { if (here) log.current?.scrollTo({ top: log.current.scrollHeight }); }, [here]);

  // The numbers to call are never left under the edge of the conversation.
  const help = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = log.current, it = help.current;
    if (stop && box && it) box.scrollTop += it.getBoundingClientRect().top - box.getBoundingClientRect().top - 16;
  }, [stop]);

  if (open === undefined) return null;
  if (!open) return <Note>{U.closed[lang]}</Note>;

  return (
    <section aria-label={K.tab.chat[lang]} data-lesson={alone || undefined} className={`flex ${alone ? "max-sm:h-auto max-sm:min-h-60 max-sm:flex-1 max-sm:rounded-none max-sm:shadow-none" : ""} ${tight ? "h-[calc(100dvh-16.5rem)]" : "h-[calc(100dvh-10.5rem)]"} min-h-[27rem] flex-col overflow-hidden rounded-3xl bg-white shadow-e2`}>
      <div className="on-night bg-night-800 text-white">
        <div className="flex items-center gap-1 px-3 py-1 sm:px-4 sm:py-2">
          <div className="min-w-0 flex-1">
            <select aria-label={U.module[lang]} value={mod ? moduleId : NEW} disabled={here} onChange={(e) => onModule(e.target.value === NEW ? "" : e.target.value)}
              className="-ms-1 min-h-9 max-w-full truncate rounded-lg bg-night-800 px-1 font-display text-base sm:text-lg">
              {modules.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              <option value={NEW}>{modules.length ? `+ ${K.newModule[lang]}` : K.newModule[lang]}</option>
            </select>
            {(notion || mod?.exam) && <p className="truncate px-0.5 text-sm text-brand-100"><bdi>{notion?.name ?? mod?.exam}</bdi></p>}
          </div>
          <button type="button" aria-pressed={timer} aria-label={K.timer[lang]} title={K.timer[lang]} className={round} onClick={() => setTimer(!timer)}><Icon name="clock" size={20} /></button>
          <button type="button" aria-pressed={past} aria-label={K.history[lang]} title={K.history[lang]} className={`${round} lg:hidden`} onClick={() => setPast(!past)}><Icon name="menu" size={20} /></button>
          <button type="button" aria-label={K.newChat[lang]} title={K.newChat[lang]} disabled={here || !chat} className={`${round} disabled:opacity-40`} onClick={() => { setPast(false); tutor.fresh(); }}><Icon name="plus" size={20} /></button>
        </div>
        {course && progress && <Way lang={lang} course={course} mastery={r.mastery} percent={progress.percent} done={progress.mastered.length} current={notion?.id} onOpen={onProgress} />}
      </div>
      {timer && <div className="border-b border-ink-100 p-2"><Timer lang={lang} compact /></div>}

      <div ref={log} className="relative flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-5">
        {past ? <History lang={lang} tutor={tutor} modules={modules} onOpen={(x) => { onModule(x.moduleId); tutor.open(x); setPast(false); }} />
          : examNow ? <p className="font-semibold">{S.examNow[lang]}</p> : (
          <>
            {!items.length && !here && !complete && (
              <div className="grid min-h-full content-center justify-items-center gap-4 py-4 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-night-800 max-sm:hidden"><Bolt size={34} /></span>
                {course ? (
                  <>
                    <h2 className="text-2xl">{fill(K.hello[lang], { m: mod?.name ?? "" })}</h2>
                    {/* One text or the other: the button stays in view. */}
                    <p className="max-w-md text-ink-700">{(mod?.soon ? K.soon : K.helloText)[lang]}</p>
                    {following && <button type="button" className={`${btnPrimary} max-w-full py-2`} onClick={() => void tutor.start(moduleId)}><span>{fill((progress?.mastered.length || progress?.learning.length ? K.goOn : K.begin)[lang], { n: following.name })}</span></button>}
                  </>
                ) : reading ? <div className="grid justify-items-center gap-1"><Thinking text={reading} /><p className="text-sm text-ink-500">{K.mayStay[lang]}</p></div> : (
                  <>
                    <h2 className="text-2xl">{K.drop[lang]}</h2>
                    <p className="max-w-md text-ink-700">{K.dropText[lang]}</p>
                    <FileButton lang={lang} label={K.choose[lang]} onFiles={onFiles} />
                    <p className="text-sm text-ink-500">{K.orAsk[lang]}</p>
                  </>
                )}
              </div>
            )}

            <ol role="log" aria-live="polite" className="space-y-5">
              {items.map((x, i) => {
                const end = !quiz && i === items.length - 1 ? { "data-last": true } : {};
                if (x.kind === "quiz") return x.results ? <li key={x.id} {...end} {...(stay && i === items.length - 2 && { "data-last": true })}><Marked lang={lang} item={x} name={course?.notions.find((n) => n.id === x.notionId)?.name ?? ""} busy={!!busy} canContest={x === marked} onContest={(k) => void tutor.contest(chat!.id, x, k)} /></li> : null;
                if (x.summary) return <li key={x.id} {...end}><Sheet lang={lang} text={x.text} name={mod?.name ?? ""} /></li>;
                return x.role === "student"
                  ? <li key={x.id} {...end} dir="auto" className="ms-auto w-fit max-w-[85%] animate-msg-in whitespace-pre-wrap break-words rounded-3xl rounded-ee-md bg-brand-500 px-4 py-2.5 text-white"><span className="sr-only">{S.who.student[lang]} </span><bdi>{x.text}</bdi></li>
                  : <li key={x.id} {...end} className="flex animate-msg-in gap-3"><span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-night-800 max-sm:hidden"><Bolt size={17} /></span><div className="min-w-0 max-w-prose flex-1"><span className="sr-only">{S.who.coach[lang]} </span><Said text={x.text} className="whitespace-pre-wrap break-words text-base leading-relaxed sm:text-lg" /></div></li>;
              })}
            </ol>

            {m && !quiz && !here && m.state !== "mastered" && (m.streak ?? 0) >= pauseAfter(!!mod?.soon) && (
              <div className="space-y-3">{(m.streak ?? 0) >= PAUSE_AFTER && <BoostStuck lang={lang} n={m.streak ?? 0} mine={r.boost?.mine} />}
                <button type="button" className={btnSecondary} onClick={() => void tutor.later(chat!.id, notion!)}>{U.pause[lang]}</button></div>
            )}
            {/* After every explanation. Writing it works too: the assistant reads it in the message. */}
            {chat && notion && m && !quiz && !here && !reading && last?.kind === "text" && !last.summary && (m.explained > 0 || m.state === "mastered") && (
              <div className="sm:ps-11">
                <button type="button" disabled={!!busy} className={`${m.state === "mastered" ? btnSecondary : btnPrimary} max-w-full py-2`} onClick={() => void tutor.check(chat.id, notion)}><Icon name="check" size={20} /><span>{(m.streak ? K.again : K.understood)[lang]}</span></button>
                {m.state !== "mastered" && <p className="mt-2 text-sm text-ink-500">{K.orAskMore[lang]}</p>}
              </div>
            )}
            {quiz && chat && (
              <div data-last className="rounded-3xl border-2 border-brand-200 bg-brand-50/50 p-3 sm:p-5">
                <QuizStep lang={lang} title={fill(quiz.recall ? U.recallTitle[lang] : K.quiz[lang], { n: notion?.name ?? "" })} known={items.some((x) => x.kind === "quiz" && !!x.results)} intro={(quiz.recall ? U.recallText : K.quizText)[lang]}
                  questions={quiz.questions} index={quiz.at} answers={quiz.answers} marks={quiz.marks ?? {}} busy={!!busy} onMove={(at) => tutor.move(chat.id, quiz, { at })}
                  onAnswer={(id, v) => tutor.answer(chat.id, quiz, id, v)} onCheck={() => void tutor.checkAnswer(chat.id, quiz)} onNext={() => tutor.onward(chat.id, quiz)} />
              </div>
            )}
            {reading && (items.length > 0 || here || course) && <div className="rounded-2xl bg-brand-50 p-4"><Thinking text={reading} /><p className="mt-1 text-sm text-ink-500">{K.mayStay[lang]}</p></div>}
            {here && <Thinking text={busy.text} />}
            {items.length > 0 && !here && !quiz && !reading && m?.state === "mastered" && following && (
              <button type="button" className={`${btnPrimary} max-w-full py-2`} onClick={() => void tutor.start(moduleId)}><span>{fill(K.goOn[lang], { n: following.name })}</span></button>
            )}
            {complete && !summed && !quiz && !here && !reading && (
              <div className="rounded-3xl bg-night-800 p-5 text-white on-night">
                <h3 className="flex items-center gap-2 text-lg"><Icon name="star" size={22} className="text-sun-500" />{K.finished[lang]}</h3>
                <p className="mt-1 text-brand-100">{K.finishedText[lang]}</p>
                <button type="button" disabled={!!busy} className={`${btnPrimary} mt-4`} onClick={() => void tutor.summarise(moduleId)}><Icon name="doc" size={20} />{K.seeSummary[lang]}</button>
              </div>
            )}
            {items.length > 0 && !here && !reading && !course && <FileButton lang={lang} label={K.attach[lang]} onFiles={onFiles} />}
            {stop && (
              <div ref={help} role="alert">
                <Note tone="warn">{stop.text[lang]}</Note>
                <div className="mt-2 flex flex-wrap gap-2">
                  {stop.actions.map((a) => "call" in a ? <a key={a.call} href={`tel:${a.call}`} className={btnSecondary}>{a.call}</a>
                    : "open" in a ? <a key={a.open} href={a.open === "safe" ? "#safe" : a.open === "aide" ? "#aide" : "/urgence"} className={btnSecondary}>{S.open[a.open][lang]}</a> : null)}
                </div>
              </div>
            )}
            <p role="status" className={note || folderNote ? "text-sm font-semibold text-danger-600" : "sr-only"}>{note || folderNote}</p>
            {tutor.retry && !here && <button type="button" className={btnSecondary} onClick={tutor.retry}>{U.retry[lang]}</button>}
          </>
        )}
      </div>

      {!examNow && !past && <Composer lang={lang} value={tutor.draft} busy={!!busy} onChange={tutor.setDraft} onSend={() => void tutor.send(tutor.draft)} onFiles={onFiles} note={alone ? undefined : U.essai[lang]} />}
    </section>
  );
}

/**
 * The way through the module, inside the lesson: one mark a notion, the current one taller. Thin enough to be forgotten,
 * always there to be read; a tap opens the details.
 */
function Way({ lang, course, mastery, percent, done, current, onOpen }: { lang: Lang; course: Course; mastery: Revision["mastery"]; percent: number; done: number; current?: string; onOpen: () => void }) {
  const label = fill(K.way[lang], { n: done, t: course.notions.length, p: percent });
  return (
    <button type="button" onClick={onOpen} aria-label={label} title={label} className="flex w-full items-center gap-3 px-4 pt-0.5 pb-2.5 text-xs font-semibold text-brand-100 hover:text-white">
      {course.notions.length <= 30 ? (
        <span aria-hidden="true" className="flex h-2.5 flex-1 items-center gap-[3px]">
          {course.notions.map((n) => {
            const state = masteryOf(mastery, n.id).state;
            return <span key={n.id} className={`flex-1 rounded-full transition-colors duration-700 ${n.id === current ? "h-2.5" : "h-1.5"} ${state === "mastered" ? "bg-sun-500" : n.id === current ? "bg-white/70" : state === "learning" ? "bg-sun-500/45" : "bg-white/20"}`} />;
          })}
        </span>
      ) : <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-sun-500 transition-[width] duration-700" style={{ width: `${percent}%` }} /></span>}
      <bdi dir="ltr" className="shrink-0 tabular-nums">{done}/{course.notions.length} · {percent}%</bdi>
    </button>
  );
}

/** The module's summary, set apart from the conversation: it is what the student comes back to. */
function Sheet({ lang, name, text }: { lang: Lang; name: string; text: string }) {
  return (
    <article className="rounded-3xl border-2 border-sun-500 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl">{K.summary[lang]} : <bdi>{name}</bdi></h3>
        <button type="button" className={btnGhost} onClick={() => printText(name, text, sideOf(text) === "rtl")}>{K.print[lang]}</button>
      </div>
      <div className="mt-3 space-y-4">
        {text.split(/\n{2,}/).map((part, i) => {
          const [first, ...rest] = part.split("\n"), titled = !first.startsWith("•");
          return (
            <section key={i}>
              {titled && <h4 dir="auto" className="font-semibold text-brand-700">{first}</h4>}
              <Said text={(titled ? rest : [first, ...rest]).join("\n")} className="whitespace-pre-wrap break-words leading-relaxed" />
            </section>
          );
        })}
      </div>
    </article>
  );
}

function Composer({ lang, value, busy, note, onChange, onSend, onFiles }: { lang: Lang; value: string; busy: boolean; note?: string; onChange: (v: string) => void; onSend: () => void; onFiles: (f: File[]) => void }) {
  return (
    <form className="hide-answering border-t border-ink-100 p-2 sm:p-3" onSubmit={(e) => { e.preventDefault(); if (value.trim() && !busy) onSend(); }}>
      <div className="flex items-end gap-1 rounded-3xl border-2 border-ink-100 bg-white p-1 focus-within:border-brand-500">
        <label title={K.attach[lang]} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-brand-700 focus-within:ring-2 focus-within:ring-brand-500 hover:bg-brand-50">
          <Icon name="doc" size={22} /><FileInput label={K.attach[lang]} onFiles={onFiles} />
        </label>
        <textarea aria-label={K.ask[lang]} placeholder={K.ask[lang]} rows={1} maxLength={2_000} dir={value ? "auto" : undefined} value={value} onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="field-sizing-content max-h-36 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base outline-none placeholder:text-ink-500" />
        <button type="submit" aria-label={U.send[lang]} disabled={!value.trim() || busy} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600 disabled:bg-ink-100 disabled:text-ink-500"><Icon name="send" size={20} className="rtl:-scale-x-100" /></button>
      </div>
      <p className="hide-typing mt-1 px-2 text-center text-xs text-ink-500 sm:mt-1.5">{note ?? U.checkCourse[lang]}</p>
    </form>
  );
}

const FileInput = ({ label, onFiles }: { label: string; onFiles: (f: File[]) => void }) => (
  <input type="file" multiple accept={DOC_TYPES.join(",")} aria-label={label} className="sr-only" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) onFiles(files); }} />
);

/** A button that is also a place to drop files. */
export function FileButton({ lang, label, onFiles, wide = false }: { lang: Lang; label: string; onFiles: (f: File[]) => void; wide?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); }}
      className={`inline-flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed px-8 py-4 font-bold text-brand-700 focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2 ${wide ? "w-full" : ""} ${over ? "border-brand-500 bg-brand-100" : "border-brand-400 bg-brand-50 hover:bg-brand-100"}`}>
      <span className="flex items-center gap-2"><Icon name="plus" size={20} />{label}</span>
      <span className="text-sm font-normal text-ink-500">{lang === "ar" ? "PDF، JPG، PNG" : "PDF, JPG, PNG"}</span>
      <FileInput label={label} onFiles={onFiles} />
    </label>
  );
}

/** An evaluation once marked. Each correction was read as it came: they are closed, to leave room for the explanation. */
function Marked({ lang, item, name, busy, canContest, onContest }: { lang: Lang; item: QuizItem; name: string; busy: boolean; canContest: boolean; onContest: (i: number) => void }) {
  const results = item.results!, ok = results.filter((x) => x.correct).length, all = ok === results.length;
  return (
    <div className={`rounded-3xl p-4 sm:p-5 ${all ? "bg-success-100" : "bg-sun-50"}`}>
      <p className="flex items-center gap-2 font-display text-xl"><Icon name={all ? "check" : "undo"} size={22} />{fill(U.score[lang], { ok, n: results.length })}</p>
      <p className="mt-1">{all ? (item.recall ? U.recallDone[lang] : fill(U.mastered[lang], { n: name })) : K.notYet[lang]}</p>
      <details open={!all && !item.marks} className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-700">{K.seeAnswers[lang]}</summary>
        <div className="rounded-2xl bg-white px-4"><Corrections lang={lang} questions={item.questions} answers={item.answers} results={results} contested={item.contested ?? []} canContest={canContest} busy={busy} onContest={onContest} /></div>
      </details>
    </div>
  );
}

/** Every conversation of every module, the latest first. */
export function History({ lang, tutor, modules, onOpen }: { lang: Lang; tutor: Tutor; modules: StudyModule[]; onOpen: (x: Talk) => void }) {
  const [asking, setAsking] = useState<string>();
  const names = new Map(modules.map((m) => [m.id, m.name]));
  const when = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div>
      <h2 className="font-display text-lg">{K.history[lang]}</h2>
      {!tutor.chats.length && <p className="mt-1 text-sm text-ink-500">{K.noHistory[lang]}</p>}
      <ul className="mt-2 space-y-1">
        {tutor.chats.map((x) => (
          <li key={x.id} className={`flex items-center rounded-2xl ${x.id === tutor.chat?.id ? "bg-brand-50" : "hover:bg-ink-50"}`}>
            <button type="button" disabled={!!tutor.busy} aria-current={x.id === tutor.chat?.id} onClick={() => onOpen(x)} className="min-w-0 flex-1 px-3 py-2 text-start">
              <span className="block truncate text-sm font-semibold"><bdi>{x.title}</bdi></span>
              <span className="block truncate text-xs text-ink-500">{names.get(x.moduleId) && <><bdi>{names.get(x.moduleId)}</bdi> · </>}<bdi>{when.format(new Date(x.at))}</bdi></span>
            </button>
            {asking === x.id
              ? <button type="button" disabled={!!tutor.busy} className={`${btnGhost} text-danger-600`} onBlur={() => setAsking(undefined)} onClick={() => { tutor.remove((k) => k.id === x.id); setAsking(undefined); }}>{K.removeSure[lang]}</button>
              : <button type="button" aria-label={`${K.remove[lang]} ${x.title}`} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-500 hover:text-ink-900" onClick={(e) => { setAsking(x.id); e.currentTarget.blur(); }}><Icon name="x" size={16} /></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

