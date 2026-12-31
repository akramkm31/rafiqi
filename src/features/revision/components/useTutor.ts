"use client";

import { useRef, useState } from "react";
import { newId } from "@/features/hub/kit";
import type { StopAction } from "@/features/rafiqi/safety";
import type { Lang } from "@/lib/types";
import { loadChats, markOf, openQuiz, resultsOf, toRead, saveChats, titleFrom, trimmed, turnsOf, type Chat, type Item, type QuizItem, type Result } from "../chats";
import { languageOf, type Spoken } from "../darja";
import { sameName } from "../names";
import type { Revision } from "../state";
import { K, U, V } from "../texts";
import {
  approachFor, dueReviews, evaluated, explained, fullEvaluation, masteryOf, nextNotion, postponed, usableQuestions, QUIZ_SIZE, type Mastery, type TNotion,
} from "../tutor";
import { errorText, TUTOR_URL } from "./FileRead";

export interface Stop { text: Record<Lang, string>; actions: StopAction[] }
interface Reply { answer?: string; action?: string; notion?: string; questions?: unknown[]; results?: Result[]; error?: string; stop?: Stop }
export interface StudyModule { id: string; name: string; /** When its exam is, said to the student. */ exam?: string; date?: string; /** Its exam is today or tomorrow. */ soon: boolean; /** Its exams are over. */ past: boolean }

export const speaks = (r: Revision, lang: Lang): Spoken => (r.speaks?.page === lang ? r.speaks.in : lang);

/** Notions in one call for the sheet: more would make each one too short. */
const PER_SHEET = 10;

/**
 * The assistant's conversations and the learning loop: explain, listen, evaluate, explain another way, until every answer
 * is right. The AI says what a message calls for; tutor.ts alone decides that a notion is mastered. `read` and `change`
 * give what the revision is at that moment: an answer comes seconds after the question.
 */
export function useTutor({ lang, read, change, nameOf, dateOf, soonOf, moduleId }: {
  lang: Lang; read: () => Revision; change: (f: (r: Revision) => Revision) => void;
  nameOf: (id: string) => string; /** The next exam of a module. */ dateOf: (id: string) => string | undefined; /** Its exam is today or tomorrow. */ soonOf: (id: string) => boolean; moduleId: string;
}) {
  const [chats, setChats] = useState<Chat[]>(loadChats);
  const all = useRef(chats);
  /** The conversation chosen for a module. Without a choice, the latest one goes on. */
  const [chosen, setChosen] = useState<{ moduleId: string; id?: string }>();
  const sel = useRef(chosen);
  const choose = (v: { moduleId: string; id?: string }) => { sel.current = v; setChosen(v); };
  const [busy, setBusy] = useState<{ chat: string; text: string }>();
  const working = useRef(false);
  const [note, setNote] = useState("");
  const [stop, setStop] = useState<Stop>();
  const [draft, setDraft] = useState("");
  const [retry, setRetry] = useState<{ chat: string; run: () => void }>();

  const chat = chosen?.moduleId === moduleId ? chats.find((x) => x.id === chosen.id) : chats.find((x) => x.moduleId === moduleId);

  const put = (f: (list: Chat[]) => Chat[]) => {
    all.current = trimmed(f(all.current));
    setChats(all.current);
    if (!saveChats(all.current)) setNote(K.notSaved[lang]);
  };
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const edit = (id: string, f: (x: Chat) => Chat) => put((list) => list.map((x) => (x.id === id ? { ...f(x), at: new Date().toISOString() } : x)));
  const add = (id: string, item: Item) => edit(id, (x) => ({ ...x, items: [...x.items, item] }));
  const get = (id?: string) => all.current.find((x) => x.id === id);
  const clear = () => { setNote(""); setStop(undefined); setRetry(undefined); };

  /** The conversation on the screen, or a new one. */
  const begin = (mod: string, title: string, fresh = false) => {
    // Looked up now, not when the page was drawn: files can take a minute to be read.
    const here = sel.current?.moduleId === mod ? get(sel.current.id) : all.current.find((x) => x.moduleId === mod);
    if (!fresh && here) return here.id;
    const id = newId();
    put((list) => [{ id, moduleId: mod, title: titleFrom(title), at: new Date().toISOString(), items: [] }, ...list]);
    choose({ moduleId: mod, id });
    return id;
  };

  const call = async (chatId: string, body: object, text: string): Promise<Reply> => {
    if (working.current) return { error: "working" };
    working.current = true;
    setBusy({ chat: chatId, text }); clear();
    try {
      const res = await fetch(TUTOR_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teach: speaks(read(), lang), ...body }), signal: AbortSignal.timeout(150_000) });
      const reply = (await res.json()) as Reply;
      if (reply.stop) setStop(reply.stop);
      else if (reply.error) setNote(errorText(reply.error, lang));
      return reply;
    } catch {
      setNote(U.failed[lang]);
      return { error: "unavailable" };
    } finally { working.current = false; setBusy(undefined); }
  };

  const courseOf = (mod: string) => read().courses[mod];
  const mastery = (id: string) => masteryOf(read().mastery, id);
  const setMastery = (m: Mastery) => change((r) => ({ ...r, mastery: { ...r.mastery, [m.notionId]: m } }));
  const sent = (mod: string, n: TNotion) => ({ module: nameOf(mod).slice(0, 80) || "Module", name: n.name, keyPoints: n.keyPoints, ...(n.exercise && { exercise: n.exercise }) });
  /** A notion begins: an evaluation left open on another one is dropped. */
  const onto = (id: string, n: TNotion) => edit(id, (x) => ({ ...x, notionId: n.id, items: x.items.filter((i) => i.kind !== "quiz" || i.results) }));

  const explain = async (id: string, n: TNotion, gaps: string[] = []) => {
    const x = get(id);
    if (!x || working.current) return;
    onto(id, n);
    const m = mastery(n.id);
    const reply = await call(id, { mode: "teach", notion: sent(x.moduleId, n), approach: approachFor(n, m), gaps, first: m.explained === 0, history: turnsOf(x) }, U.thinking[lang]);
    if (!reply.answer) { if (!reply.stop) setRetry({ chat: id, run: () => void explain(id, n, gaps) }); return; }
    add(id, { kind: "text", id: newId(), role: "tutor", text: reply.answer });
    setMastery(explained(mastery(n.id)));
  };

  const evaluate = async (id: string, n: TNotion, recall = false) => {
    const x = get(id);
    if (!x || working.current) return;
    onto(id, n);
    const m = mastery(n.id);
    const previous = all.current.filter((k) => k.moduleId === x.moduleId).flatMap((k) => k.items).flatMap((i) => (i.kind === "quiz" && i.notionId === n.id ? i.questions.map((q) => q.q) : []));
    const body = { mode: "quiz", notion: sent(x.moduleId, n), gaps: m.gaps, count: QUIZ_SIZE, exerciseTypes: courseOf(x.moduleId)?.exerciseTypes ?? [], previous: previous.slice(-12), ...(recall && { recall: true }) };
    let reply = await call(id, body, U.thinking[lang]);
    let questions = usableQuestions(reply.questions ?? [], newId);
    // Too few questions, or only choices to pick from: asked once more before telling the student.
    if (reply.questions && !fullEvaluation(questions)) { reply = await call(id, body, U.thinking[lang]); questions = usableQuestions(reply.questions ?? [], newId); }
    if (!fullEvaluation(questions)) {
      if (!reply.error && !reply.stop) setNote(U.failed[lang]);
      setRetry({ chat: id, run: () => void evaluate(id, n, recall) });
      return;
    }
    add(id, { kind: "quiz", id: newId(), notionId: n.id, recall, answers: {}, at: 0,
      // Choices first, then the student's own words: recognising is easier than explaining.
      questions: [...questions.filter((q) => q.kind === "mcq"), ...questions.filter((q) => q.kind === "open")] });
  };

  /** Recalls due come first, without any explanation: remembering alone is the exercise. Then the next notion. */
  const next = async (id: string, skip?: string) => {
    const x = get(id), course = x && courseOf(x.moduleId);
    if (!course) return;
    const due = dueReviews(course, read().mastery, new Date())[0];
    if (due) return evaluate(id, due, true);
    const n = nextNotion(course, read().mastery, { soon: soonOf(x.moduleId), skip });
    // What was not understood last time, maybe days ago, is where the new explanation starts.
    if (n) return explain(id, n, mastery(n.id).gaps);
    add(id, { kind: "text", id: newId(), role: "tutor", text: (skip ? U.lastOne : U.allDone)[lang] });
  };

  /** The module's sheet: the one already written is opened again. Long modules take several calls, shown together. */
  const summarise = async (mod: string) => {
    const course = courseOf(mod);
    if (!course || working.current) return;
    const written = all.current.find((x) => x.moduleId === mod && x.items.some((i) => i.kind === "text" && i.summary));
    // Made again when files brought new notions since.
    const old = written?.items.findLast((i) => i.kind === "text" && i.summary);
    if (written && old?.kind === "text" && old.summary === course.notions.length) { choose({ moduleId: mod, id: written.id }); return; }
    const id = begin(mod, K.summary[lang]);
    const parts = Array.from({ length: Math.ceil(course.notions.length / PER_SHEET) }, (_, i) => course.notions.slice(i * PER_SHEET, (i + 1) * PER_SHEET));
    const out: string[] = [];
    for (const [i, part] of parts.entries()) {
      const reply = await call(id, {
        mode: "summary", module: nameOf(mod).slice(0, 80) || "Module", notions: part.map(({ name, keyPoints }) => ({ name, keyPoints })), hard: part.filter((n) => mastery(n.id).failedRounds > 0).map((n) => n.name),
      }, `${K.summarising[lang]}${parts.length > 1 ? ` (${i + 1}/${parts.length})` : ""}`);
      if (!reply.answer) { if (reply.error !== "working") setRetry({ chat: id, run: () => void summarise(mod) }); return; }
      out.push(reply.answer.trim());
    }
    add(id, { kind: "text", id: newId(), role: "tutor", text: out.join("\n\n"), summary: course.notions.length });
  };

  const send = async (text: string) => {
    const said = text.trim();
    if (!said || working.current) return;
    const id = begin(moduleId, said);
    const x = get(id)!;
    const course = courseOf(x.moduleId);
    const n = course && (course.notions.find((k) => k.id === x.notionId) ?? nextNotion(course, read().mastery, { soon: soonOf(x.moduleId) }) ?? course.notions[0]);
    const heard = languageOf(said, speaks(read(), lang));
    if (heard) change((r) => ({ ...r, speaks: { in: heard, page: lang } }));
    const mine = newId(), quiz = openQuiz(x);
    // Once corrected, the question can be talked about freely; before, only a hint is given.
    const asked = quiz?.questions[quiz.at], marked = !!asked && !!quiz?.marks?.[asked.id];
    const about = marked ? [{ role: "tutor" as const, text: `${asked.q}\n${U.yourAnswer[lang]} : ${asked.kind === "mcq" ? asked.choices[quiz!.answers[asked.id] as number] : quiz!.answers[asked.id]}\n${V.rightAnswer[lang]} : ${asked.kind === "mcq" ? asked.choices[asked.answer] : asked.expected}\n${asked.explain}`.slice(0, 6_000) }] : [];
    add(id, { kind: "text", id: mine, role: "student", text: said });
    setDraft("");
    const m = n && mastery(n.id);
    const reply = await call(id, {
      mode: "chat", ...(n && { notion: sent(x.moduleId, n) }), ...(nameOf(x.moduleId) && { module: nameOf(x.moduleId).slice(0, 80) }),
      approach: n && m ? approachFor(n, m) : "direct", gaps: m?.gaps ?? [], history: [...turnsOf(x), ...about].slice(-12), question: said.slice(0, 2_000),
      notions: course?.notions.map((k) => k.name).slice(0, 300) ?? [], ...(asked && !marked && { pending: asked.q }), mastered: m?.state === "mastered",
    }, U.thinking[lang]);
    if (!reply.action) {
      // Not answered: the message goes back where it was written. One about distress is not kept in the history.
      edit(id, (k) => ({ ...k, items: k.items.filter((i) => i.id !== mine) }));
      if (!reply.stop) setDraft(said);
      return;
    }
    if (reply.answer) add(id, { kind: "text", id: newId(), role: "tutor", text: reply.answer });
    // "OK, la suite" under a correction: the evaluation goes on.
    if (quiz && marked && !reply.answer) return onward(id, quiz);
    if (!course || !n || !m || quiz) return;
    if (!x.notionId) edit(id, (k) => ({ ...k, notionId: n.id }));
    if (reply.action === "reexplain") setMastery(explained(m));
    if (reply.action === "evaluate") return evaluate(id, n);
    // Going on is earned: a notion that is not validated is checked first.
    if (reply.action === "next") return m.state === "mastered" ? next(id) : m.explained ? evaluate(id, n) : explain(id, n, m.gaps);
    if (reply.action === "later") return later(id, n);
    if (reply.action === "switch") {
      const other = course.notions.find((k) => sameName(k.name) === sameName(reply.notion ?? ""));
      if (other) return explain(id, other, mastery(other.id).gaps);
      if (!reply.answer) return explain(id, n, m.gaps);
    }
  };

  /** Set aside, and taught again after the others. */
  async function later(id: string, n: TNotion) { setMastery(postponed(mastery(n.id))); return next(id, n.id); }

  const setQuiz = (id: string, quizId: string, p: Partial<QuizItem>) => edit(id, (x) => ({ ...x, items: x.items.map((i) => (i.kind === "quiz" && i.id === quizId ? { ...i, ...p } : i)) }));

  /** Each letter typed: shown at once, written to the device when the student pauses. Every conversation is written together, too much for each key on a phone. */
  const answer = (id: string, quiz: QuizItem, questionId: string, value: string | number) => {
    all.current = all.current.map((x) => (x.id === id ? { ...x, items: x.items.map((i) => (i.kind === "quiz" && i.id === quiz.id ? { ...i, answers: { ...i.answers, [questionId]: value } } : i)) } : x));
    setChats(all.current);
    clearTimeout(saving.current);
    saving.current = setTimeout(() => { if (get(id)) edit(id, (x) => x); }, 500);
  };

  /** The assistant reads what is left to read. False when it could not: nothing is lost, the student asks again. */
  const readAnswers = async (id: string, quiz: QuizItem) => {
    const x = get(id), n = x && courseOf(x.moduleId)?.notions.find((k) => k.id === quiz.notionId), list = toRead(quiz);
    if (!x || !n) return undefined;
    if (!list.length) return quiz;
    const items = list.map((i) => {
      const q = quiz.questions[i], given = quiz.answers[q.id];
      return q.kind === "open" ? { q: q.q, expected: q.expected, answer: String(given ?? "").trim() }
        : { q: q.q, expected: q.choices[q.answer], answer: q.choices[given as number] ?? "", correct: false };
    });
    // Who answers a French question in darja or Arabic is taught in it. The reverse says nothing: it is the course's language.
    const now = speaks(read(), lang);
    const heard = now === "dz" || now === "ar" ? undefined : languageOf(list.flatMap((i) => (quiz.questions[i].kind === "open" ? [String(quiz.answers[quiz.questions[i].id])] : [])).join("\n"), now);
    const written = heard === "dz" || heard === "ar" ? heard : undefined;
    const reply = await call(id, { mode: "grade", ...(written && { teach: written }), notion: sent(x.moduleId, n), items }, U.checking[lang]);
    // An answer about the student's own distress is not kept, like a message (chats.ts).
    if (reply.stop) setQuiz(id, quiz.id, { answers: Object.fromEntries(Object.entries(quiz.answers).filter(([k]) => !list.some((i) => quiz.questions[i].id === k && quiz.questions[i].kind === "open"))) });
    if (!reply.results || reply.results.length !== list.length) return undefined;
    if (written) change((r) => ({ ...r, speaks: { in: written, page: lang } }));
    const marks = { ...quiz.marks, ...Object.fromEntries(list.map((i, k) => [quiz.questions[i].id, reply.results![k]])) };
    setQuiz(id, quiz.id, { marks });
    return { ...quiz, marks };
  };

  /** The answer on the screen is corrected now: while the student still has their reasoning in mind. */
  const checkAnswer = async (id: string, quiz: QuizItem) => {
    const q = quiz.questions[quiz.at], mark = markOf(q, quiz.answers[q.id]);
    if (quiz.marks?.[q.id] || working.current) return;
    if (mark) setQuiz(id, quiz.id, { marks: { ...quiz.marks, [q.id]: mark } });
    else await readAnswers(id, quiz);
  };

  /** Every answer corrected: the result, then each mistake explained another way before a new test. */
  const finish = async (id: string, quiz: QuizItem) => {
    if (working.current) return;
    const done = await readAnswers(id, quiz), results = done && resultsOf(done);
    const x = get(id), n = x && courseOf(x.moduleId)?.notions.find((k) => k.id === quiz.notionId);
    if (!x || !n || !results) return;
    const before = mastery(n.id), after = evaluated(before, results, new Date(), dateOf(x.moduleId));
    // Last, even when they talked during the evaluation: the result is what they are waiting for.
    edit(id, (k) => ({ ...k, items: [...k.items.filter((i) => i.id !== quiz.id), { ...done, results, before }] }));
    setMastery(after);
    if (after.state !== "mastered") await explain(id, n, after.gaps);
  };
  /** On to the next question, or to the result after the last one. */
  const onward = (id: string, quiz: QuizItem) => (quiz.at < quiz.questions.length - 1 ? setQuiz(id, quiz.id, { at: quiz.at + 1 }) : void finish(id, quiz));

  /** The student thinks one answer was wrongly marked: it is checked again, and the evaluation counted again from before. */
  const contest = async (id: string, quiz: QuizItem, i: number) => {
    const x = get(id), n = x && courseOf(x.moduleId)?.notions.find((k) => k.id === quiz.notionId), q = quiz.questions[i];
    if (!x || !n || !quiz.results || !quiz.before) return;
    const answer = q.kind === "mcq" ? q.choices[quiz.answers[q.id] as number] ?? "" : String(quiz.answers[q.id] ?? "").trim();
    const reply = await call(id, { mode: "grade", notion: sent(x.moduleId, n), contest: true, items: [{ q: q.q, expected: q.kind === "mcq" ? q.choices[q.answer] : q.expected, answer }] }, U.checking[lang]);
    const again = reply.results?.[0];
    if (!again) return;
    const results = quiz.results.map((r, k) => (k === i ? again : r));
    setQuiz(id, quiz.id, { results, contested: [...(quiz.contested ?? []), i] });
    // Explanations given since then still count.
    setMastery({ ...evaluated(quiz.before, results, new Date(), dateOf(x.moduleId)), explained: mastery(n.id).explained });
  };

  return {
    chats, chat, busy, note, stop, draft, retry: retry && retry.chat === chat?.id ? retry.run : undefined, setDraft, send, checkAnswer, onward, contest,
    answer,
    move: (id: string, quiz: QuizItem, p: Pick<QuizItem, "at">) => setQuiz(id, quiz.id, p),
    start: (mod: string) => { if (!working.current) { const n = courseOf(mod) && nextNotion(courseOf(mod), read().mastery, { soon: soonOf(mod) }); return next(begin(mod, n?.name ?? nameOf(mod))); } },
    study: (mod: string, n: TNotion) => { if (!working.current) return explain(begin(mod, n.name, true), n, mastery(n.id).gaps); },
    summarise,
    check: (id: string, n: TNotion) => evaluate(id, n),
    later: (id: string, n: TNotion) => later(id, n),
    open: (x: Chat) => { clear(); choose({ moduleId: x.moduleId, id: x.id }); },
    fresh: () => { clear(); choose({ moduleId, id: undefined }); },
    remove: (gone: (x: Chat) => boolean) => put((list) => list.filter((x) => !gone(x))),
  };
}
export type Tutor = ReturnType<typeof useTutor>;
