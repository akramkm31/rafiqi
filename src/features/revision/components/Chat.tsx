"use client";

import { useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { newId, Note, Section } from "@/features/hub/kit";
import type { StopAction } from "@/features/rafiqi/safety";
import type { Lang } from "@/lib/types";
import type { Priority } from "../study";
import { S } from "../texts";
import { record } from "./record";

const URL = "/api/revision/essai";
const MAX_BYTES = 6_000_000;
interface Doc { id: string; kind: "course" | "td"; name: string; size: number; data: string }
/** `quiet`: said for the student to start the lesson, not shown. */
interface Message { role: "student" | "coach"; text: string; quiet?: boolean }
interface Found { module: string; notions: { name: string; priority: Priority }[] }
interface Reply extends Partial<Found> { sound?: string; heard?: string; answer?: string; error?: string; stop?: { text: Record<Lang, string>; actions: StopAction[] } }

const base64 = (file: File) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(file);
});

/** The device's own voice, when Gemini's cannot be had. Many computers have none for Arabic. */
function deviceVoice(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = /[\u0600-\u06ff]/.test(text) ? "ar-SA" : document.documentElement.lang === "en" ? "en-GB" : "fr-FR";
  window.speechSynthesis.speak(u);
}

/**
 * The revision chat: the student adds their course and TDs, confirms the module found in them, then its "professor"
 * leads the lesson. For the local Gemini test only: it shows itself when the test route answers. Files and messages stay in
 * memory: closing the page forgets them.
 */
export function Chat({ lang, examNow, onModule }: { lang: Lang; examNow: boolean; /** Returns how many notions were new. */ onModule: (name: string, notions: Found["notions"]) => number }) {
  const [open, setOpen] = useState(false);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  /** The module read in the files, until the student confirms its name. */
  const [found, setFound] = useState<Found>();
  const [name, setName] = useState("");
  const [module, setModule] = useState("");
  const [voice, setVoice] = useState(true);
  const [teach, setTeach] = useState<"ar" | "fr" | "en">("ar");
  /** The sound playing now, and the number of the last one asked for: an older one that arrives late stays silent. */
  const player = useRef<HTMLAudioElement>(undefined);
  const asked = useRef(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [stop, setStop] = useState<Reply["stop"]>();
  const end = useRef<HTMLDivElement>(null);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<Awaited<ReturnType<typeof record>>>(undefined);
  useEffect(() => () => recorder.current?.cancel(), []);
  useEffect(() => {
    // A built app has no chat yet: it does not even ask.
    if (process.env.NODE_ENV !== "development") return;
    let live = true;
    fetch(URL).then((res) => res.ok && live && setOpen(true), () => {});
    return () => { live = false; };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, busy]);
  useEffect(() => () => { asked.current++; player.current?.pause(); window.speechSynthesis?.cancel(); }, []);
  if (!open) return null;

  const add = async (kind: Doc["kind"], files: FileList | null) => {
    setNote("");
    const chosen = [...(files ?? [])].filter((f) => f.type === "application/pdf");
    if (!chosen.length) return setNote(S.pdfOnly[lang]);
    if (docs.length + chosen.length > 5 || [...docs, ...chosen].reduce((n, f) => n + f.size, 0) > MAX_BYTES) return setNote(S.tooBig[lang]);
    const read = await Promise.all(chosen.map(async (f) => ({ id: newId(), kind, name: f.name, size: f.size, data: await base64(f) })));
    const all = [...docs, ...read];
    setDocs(all);
    // Until the module is confirmed, each new file is taken into account.
    if (!module && !examNow) void detect(all);
  };

  const hush = () => { asked.current++; player.current?.pause(); window.speechSynthesis?.cancel(); };

  const say = async (words: string) => {
    hush();
    const mine = asked.current;
    try {
      const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "speak", lang, docs: [], text: words }), signal: AbortSignal.timeout(70_000) });
      const { sound } = (await res.json()) as Reply;
      if (mine !== asked.current) return;
      if (!sound) return deviceVoice(words);
      const bytes = Uint8Array.from(atob(sound), (x) => x.charCodeAt(0));
      const url = window.URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      player.current = new Audio(url);
      player.current.onended = () => window.URL.revokeObjectURL(url);
      await player.current.play();
    } catch {
      if (mine === asked.current) deviceVoice(words);
    }
  };

  const call = async (mode: "chat" | "notions" | "voice", files: Doc[], history?: Message[], named = module, audio?: string): Promise<Reply> => {
    setBusy(true);
    setNote("");
    setStop(undefined);
    try {
      const res = await fetch(URL, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(150_000),
        body: JSON.stringify({ mode, lang, teach, audio, module: named || undefined, docs: files.map((d) => ({ kind: d.kind, data: d.data })), messages: history?.slice(-21).map(({ role, text }) => ({ role, text })) }),
      });
      return (await res.json()) as Reply;
    } catch {
      return { error: "unavailable" };
    } finally {
      setBusy(false);
    }
  };
  const failed = (reply: Reply) => setNote((reply.error === "busy" ? S.busy : S.failed)[lang]);

  const detect = async (files: Doc[]) => {
    setFound(undefined);
    const reply = await call("notions", files);
    if (!reply.notions || reply.module === undefined) return failed(reply);
    setFound({ module: reply.module, notions: reply.notions });
    setName(reply.module);
  };

  const send = async (said: string, quiet = false, named = module) => {
    hush();
    const history: Message[] = [...messages, { role: "student", text: said, quiet }];
    setMessages(history);
    setText("");
    const reply = await call("chat", docs, history, named);
    if (reply.answer) {
      setMessages([...history, { role: "coach", text: reply.answer }]);
      if (voice) void say(reply.answer);
      return;
    }
    // A message that was not answered, or was stopped, does not stay in the conversation.
    setMessages(messages);
    if (reply.stop) return setStop(reply.stop);
    if (!quiet) setText(said);
    failed(reply);
  };

  /** One tap records, the next one stops: the words go into the box, and the student sends them. */
  const talk = async () => {
    if (recording) return recorder.current?.stop();
    hush();
    setNote("");
    try {
      recorder.current = await record(async (audio) => {
        setRecording(false);
        const reply = audio ? await call("voice", [], undefined, module, audio) : { error: "unavailable" };
        if (reply.heard) return setText((t) => `${t} ${reply.heard}`.trim().slice(0, 2000));
        if (reply.heard === "") return setNote(S.nothingHeard[lang]);
        failed(reply);
      });
      setRecording(true);
    } catch {
      setNote(S.noMic[lang]);
    }
  };

  const confirm = () => {
    const chosen = name.trim();
    if (!chosen || !found) return;
    const added = onModule(chosen, found.notions);
    setModule(chosen);
    setFound(undefined);
    setNote(S.prepared[lang].replace("{n}", String(added)).replace("{m}", chosen));
    void send(S.startLesson[lang], true, chosen);
  };

  return (
    <Section title={S.chat[lang]}>
      <Note tone="warn">{S.essai[lang]}</Note>
      <p className="mt-3 text-sm text-ink-700">{S.chatText[lang]}</p>
      <label className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
        {S.teachIn[lang]}
        <select value={teach} onChange={(e) => setTeach(e.target.value as typeof teach)} className={`${inputBase} w-auto`}>
          <option value="ar">العربية</option>
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </label>
      <div className="mt-2 flex flex-wrap gap-3">
        {(["course", "td"] as const).map((kind) => (
          <label key={kind} className={`${btnSecondary} cursor-pointer focus-within:ring-2 focus-within:ring-brand-500`}>
            {S.addDoc[kind][lang]}
            <input type="file" accept="application/pdf" multiple className="sr-only" onChange={(e) => { void add(kind, e.target.files); e.target.value = ""; }} />
          </label>
        ))}
      </div>
      {docs.length > 0 && (
        <ul className="mt-2">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span><span className="font-semibold">{S.docKind[d.kind][lang]}</span> · <bdi>{d.name}</bdi></span>
              <button type="button" className={btnGhost} onClick={() => setDocs(docs.filter((x) => x.id !== d.id))}>{S.removeDoc[lang]}<span className="sr-only"> {d.name}</span></button>
            </li>
          ))}
        </ul>
      )}
      {examNow ? <p className="mt-3 font-semibold">{S.examNow[lang]}</p> : docs.length > 0 && (
        <>
          {found && (
            <form className="mt-3 space-y-2 rounded-2xl bg-ink-50 p-4" onSubmit={(e) => { e.preventDefault(); confirm(); }}>
              <label htmlFor="rv-found" className="block font-semibold">{S.foundModule[lang]}</label>
              <div className="flex flex-wrap gap-2">
                <input id="rv-found" value={name} maxLength={60} dir="auto" onChange={(e) => setName(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
                <button type="submit" className={btnPrimary} disabled={busy || !name.trim()}>{S.confirm[lang]}</button>
              </div>
              <p className="text-sm text-ink-700">{found.notions.map((n) => n.name).join(lang === "ar" ? "، " : ", ")}</p>
            </form>
          )}
          {!found && !module && !busy && <button type="button" className={`${btnSecondary} mt-3`} onClick={() => void detect(docs)}>{S.detectAgain[lang]}</button>}
          {module && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold" dir="auto">{S.professor[lang]} {module}</h3>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); if (!e.target.checked) hush(); }} className="size-5 accent-brand-500" />
                {S.voice[lang]}
              </label>
            </div>
          )}

          <div role="log" aria-live="polite" className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto">
            {messages.map((m, i) => !m.quiet && (
              <p key={i} dir="auto" className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 ${m.role === "student" ? "ms-auto bg-brand-500 text-white" : "bg-ink-50"}`}>
                <span className="sr-only">{S.who[m.role][lang]} </span>{m.text}
                {m.role === "coach" && <button type="button" className={`${btnGhost} -ms-3 mt-1 block`} onClick={() => void say(m.text)}>{S.listen[lang]}</button>}
              </p>
            ))}
            {busy && <p className="text-sm text-ink-500">{S.wait[lang]}</p>}
            <div ref={end} />
          </div>

          {stop && (
            <div className="mt-2">
              <Note tone="warn">{stop.text[lang]}</Note>
              <div className="mt-2 flex flex-wrap gap-2">
                {stop.actions.map((a) => "call" in a ? <a key={a.call} href={`tel:${a.call}`} className={btnSecondary}>{a.call}</a>
                  : "open" in a ? <a key={a.open} href={a.open === "safe" ? "#safe" : a.open === "aide" ? "#aide" : "/urgence"} className={btnSecondary}>{S.open[a.open][lang]}</a> : null)}
              </div>
            </div>
          )}

          {module && <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) void send(text.trim()); }}>
            <input aria-label={S.yourMessage[lang]} placeholder={S.yourMessage[lang]} maxLength={2000} dir="auto" value={text} onChange={(e) => setText(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
            <button type="button" className={btnSecondary} disabled={busy} aria-pressed={recording} onClick={() => void talk()}><Icon name={recording ? "x" : "mic"} size={18} />{(recording ? S.stopRecording : S.speakAnswer)[lang]}</button>
            <button type="submit" className={btnSecondary} disabled={busy || recording || !text.trim()}>{S.send[lang]}</button>
          </form>}
          {module && messages.length === 0 && !busy && <button type="button" className={`${btnSecondary} mt-2`} onClick={() => void send(S.startLesson[lang], true)}>{S.quizMe[lang]}</button>}
          <p className="mt-2 text-sm text-ink-500">{S.check[lang]}</p>
        </>
      )}
      <p role="status" className="mt-2 text-sm font-semibold text-brand-700">{note}</p>
    </Section>
  );
}
