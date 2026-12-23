"use client";

import Link from "next/link";
import { useState } from "react";
import { Dots } from "@/components/ui/Brand";
import { Friendship } from "./Friendship";
import { RafiqOptions } from "./RafiqRequests";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import type { Account } from "@/lib/account";
import { tc, type CKey } from "@/i18n/copyCare";
import { th } from "@/i18n/copyHub";
import { fieldName } from "@/features/assistant/flow";
import { DEMO_COMPANIONS, nowIso, uid, useDemo } from "@/lib/store3";
import type { Lang, Profile } from "@/lib/types";

const card = "rounded-[28px] bg-white p-5 shadow-e2 sm:p-6";
const LANG_LABEL: Record<string, string> = { ar: "العربية", fr: "Français", en: "English" };
const PHONE_OR_ADDRESS = /(\+?\d[\d\s().-]{7,}\d)|(\b(rue|avenue|bd|boulevard|cité|cite|résidence|residence|شارع|حي)\b)/i;

function DemoBadge({ lang }: { lang: Lang }) {
  return <span className="rounded-full border border-sun-600 bg-sun-50 px-2.5 py-0.5 text-xs font-bold">{tc(lang, "rf.demoBadge")}</span>;
}

export function RafiqFlow({ lang, profile, account, sub, today }: { lang: Lang; profile: Profile; account?: Account; sub?: string; today: Date }) {
  const [demo, update] = useDemo();
  const r = demo.rafiq;
  const companion = DEMO_COMPANIONS.find((c) => c.id === r.companionId);
  // A validated card is enough to ask while matching is a demonstration. Real matching happens on the server,
  // which still requires the university's confirmation (requireAccess("verified")).
  const verified = account?.status === "verified" || account?.status === "pending";

  if (sub === "rapide" || sub === "amitie") return <Friendship key={sub} lang={lang} profile={profile} kind={sub} />;

  /* ───────── chat ───────── */
  if (sub === "chat" && r.stage === "matched" && companion) return <Chat lang={lang} name={companion.name} />;

  /* ───────── request wizard ───────── */
  if (sub === "ask" && r.stage !== "matched") {
    if (!verified) return <Gate lang={lang} />;
    return <Wizard lang={lang} profile={profile} onSend={(req) => update((d) => ({ ...d, rafiq: { ...d.rafiq, stage: "proposals", request: req } }))} />;
  }

  return (
    <div className="space-y-5">
      <header className="px-1"><h1 className="font-display text-3xl font-semibold">{tc(lang, "rf.title")}</h1></header>
      <RafiqOptions lang={lang} />

      {r.stage === "none" && (
        <section className={`${card} text-center sm:text-start`}>
          <Dots size={64} className="mx-auto sm:mx-0" />
          <h2 className="mt-3 font-display text-2xl font-semibold">{tc(lang, "rf.noneT")}</h2>
          <p className="mt-1 max-w-2xl text-ink-700">{tc(lang, "rf.noneD")}</p>
          {verified ? (
            <Link href="#rafiq/ask" className={`${btnPrimary} mt-4`}>{tc(lang, "rf.ask")}</Link>
          ) : (
            <div className="mt-4 rounded-2xl border border-sun-300 bg-sun-50 p-4 text-start" role="note">
              <p className="font-semibold">{tc(lang, "rf.gate")}</p>
              <Link href="/inscription#scan" className={`${btnPrimary} mt-3`}>{tc(lang, "rf.gateBtn")}</Link>
            </div>
          )}
          <p className="mt-4 text-sm text-ink-500">{tc(lang, "rf.alone")}</p>
        </section>
      )}

      {r.stage === "proposals" && (
        <section className={card} aria-labelledby="rf-p">
          <h2 id="rf-p" className="font-display text-2xl font-semibold">{tc(lang, "rf.pTitle")}</h2>
          <p className="text-ink-700">{tc(lang, "rf.pSub")}</p>
          <p role="note" className="mt-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm font-semibold">{tc(lang, "rf.demoNote")}</p>
          <Proposals lang={lang} langs={r.request?.langs ?? []} onChoose={(id) => update((d) => ({ ...d, rafiq: { ...d.rafiq, stage: "matched", companionId: id, matchedAt: nowIso(), checkins: {}, messages: [] } }))} onAgain={() => update((d) => ({ ...d, rafiq: { ...d.rafiq, stage: "none" } }))} />
        </section>
      )}

      {r.stage === "matched" && companion && (
        <>
          <section className={card}>
            <div className="flex items-center gap-4">
              <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-brand-500 font-display text-2xl font-semibold text-white">{companion.name[0]}</span>
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-ink-500">{tc(lang, "rf.mTitle")}</p>
                <h2 className="font-display text-2xl font-semibold">{companion.name}</h2>
                <p className="text-ink-700">{companion.faculty} · {companion.langs.map((l) => LANG_LABEL[l]).join(", ")}</p>
              </div>
              <DemoBadge lang={lang} />
            </div>
            <p className="mt-4 rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold">{tc(lang, "rf.charter")}</p>
            <p role="note" className="mt-2 rounded-2xl bg-sun-50 px-4 py-3 text-sm font-semibold">{tc(lang, "ch.demo")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="#rafiq/chat" className={btnPrimary}><Icon name="chat" size={18} />{tc(lang, "rf.write")}</Link>
              <button type="button" className={btnGhost} onClick={() => update((d) => ({ ...d, rafiq: { stage: "none", checkins: {}, messages: [] } }))}>{tc(lang, "rf.stop")}</button>
            </div>
          </section>
          <Checkins lang={lang} matchedAt={r.matchedAt!} done={r.checkins} today={today} onMark={(k) => update((d) => ({ ...d, rafiq: { ...d.rafiq, checkins: { ...d.rafiq.checkins, [k]: "done" } } }))} />
        </>
      )}
    </div>
  );
}

function Gate({ lang }: { lang: Lang }) {
  return (
    <div className="space-y-5">
      <Link href="#rafiq" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "ch.back")}</Link>
      <section className={card}><h1 className="font-display text-2xl font-semibold">{tc(lang, "rf.wTitle")}</h1><p className="mt-2">{tc(lang, "rf.gate")}</p><Link href="/inscription#scan" className={`${btnPrimary} mt-3`}>{tc(lang, "rf.gateBtn")}</Link></section>
    </div>
  );
}

function Wizard({ lang, profile, onSend }: { lang: Lang; profile: Profile; onSend: (r: { faculty: string; langs: string[]; arrival: string }) => void }) {
  const [faculty, setFaculty] = useState(fieldName(profile.field, lang) ?? "");
  const [langs, setLangs] = useState<string[]>(["ar"]);
  const [here, setHere] = useState(profile.arrival !== "planned");
  const [date, setDate] = useState("");
  const submit = (e: React.FormEvent) => { e.preventDefault(); onSend({ faculty: faculty.trim(), langs, arrival: here ? "here" : date }); window.location.hash = "#rafiq"; };
  return (
    <div className="space-y-5">
      <Link href="#rafiq" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "ch.back")}</Link>
      <form onSubmit={submit} className={`${card} space-y-5`}>
        <h1 className="font-display text-3xl font-semibold">{tc(lang, "rf.wTitle")}</h1>
        <div>
          <label htmlFor="rf-f" className="mb-1 block font-semibold">{tc(lang, "rf.wFaculty")}</label>
          <input id="rf-f" value={faculty} onChange={(e) => setFaculty(e.target.value)} required className={inputBase} />
        </div>
        <fieldset>
          <legend className="mb-2 font-semibold">{tc(lang, "rf.wLangs")}</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(LANG_LABEL).map(([id, label]) => {
              const on = langs.includes(id);
              return (
                <label key={id} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
                  <input type="checkbox" checked={on} onChange={() => setLangs(on ? langs.filter((x) => x !== id) : [...langs, id])} className="sr-only" />
                  {on && <Icon name="check" size={16} />}{label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">{tc(lang, "rf.wArrival")}</legend>
          <div className="flex flex-wrap items-center gap-3">
            <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold ${here ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
              <input type="radio" name="arr" checked={here} onChange={() => setHere(true)} className="sr-only" />{tc(lang, "rf.wHere")}
            </label>
            <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-semibold ${!here ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
              <input type="radio" name="arr" checked={!here} onChange={() => setHere(false)} className="sr-only" />{tc(lang, "rf.wDate")}
            </label>
            {!here && <input type="date" aria-label={tc(lang, "rf.wDate")} value={date} onChange={(e) => setDate(e.target.value)} required className={`${inputBase} w-auto`} />}
          </div>
        </fieldset>
        <p className="text-sm text-ink-500">{tc(lang, "rf.wNote")}</p>
        <button type="submit" className={btnPrimary} disabled={langs.length === 0}>{tc(lang, "rf.wSend")}</button>
      </form>
    </div>
  );
}

function Proposals({ lang, langs, onChoose, onAgain }: { lang: Lang; langs: string[]; onChoose: (id: string) => void; onAgain: () => void }) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const list = DEMO_COMPANIONS.filter((c) => !skipped.includes(c.id) && (langs.length === 0 || c.langs.some((l) => langs.includes(l))));
  if (!list.length) return <div className="mt-4"><p className="text-ink-700">{tc(lang, "rf.noMore")}</p><button type="button" className={`${btnSecondary} mt-3`} onClick={onAgain}>{tc(lang, "rf.again")}</button></div>;
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {list.map((c) => (
        <li key={c.id} className="rounded-3xl border border-ink-100 p-4" data-card>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-sun-500 font-display text-xl font-semibold text-ink-900">{c.name[0]}</span>
            <div className="min-w-0"><p className="font-display text-lg font-semibold">{c.name}</p><p className="text-sm text-ink-700">{c.faculty}</p></div>
            <DemoBadge lang={lang} />
          </div>
          <p className="mt-2 text-sm text-ink-500">{c.langs.map((l) => LANG_LABEL[l]).join(" · ")}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className={btnPrimary} onClick={() => onChoose(c.id)}>{tc(lang, "rf.choose")}</button>
            <button type="button" className={btnGhost} onClick={() => setSkipped([...skipped, c.id])}>{tc(lang, "rf.skip")}</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

const DAY: Record<"J0" | "J1" | "J3", number> = { J0: 0, J1: 1, J3: 3 };

function Checkins({ lang, matchedAt, done, today, onMark }: { lang: Lang; matchedAt: string; done: Partial<Record<"J0" | "J1" | "J3", "done" | "noreply">>; today: Date; onMark: (k: "J0" | "J1" | "J3") => void }) {
  const start = new Date(matchedAt); start.setHours(0, 0, 0, 0);
  return (
    <section className={card} aria-labelledby="rf-72">
      <h2 id="rf-72" className="font-display text-2xl font-semibold">{tc(lang, "rf.h72")}</h2>
      <p className="text-ink-700">{tc(lang, "rf.h72d")}</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {(["J0", "J1", "J3"] as const).map((k) => {
          const due = new Date(start); due.setDate(due.getDate() + DAY[k]);
          const isDone = done[k] === "done";
          const late = !isDone && today.getTime() > due.getTime() + 86_400_000 - 1;
          const isToday = !isDone && !late && due.getTime() <= today.getTime();
          return (
            <li key={k} className={`rounded-3xl border-2 p-4 ${isDone ? "border-success-600/40 bg-success-100/50" : late ? "border-danger-600/40 bg-danger-100" : isToday ? "border-brand-500 bg-brand-50" : "border-ink-100"}`}>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{k}</p>
              <p className="font-display text-lg font-semibold">{tc(lang, `rf.${k}` as CKey)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                <Icon name={isDone ? "check" : late ? "clock" : "clock"} size={16} />
                {isDone ? tc(lang, "rf.done") : late ? tc(lang, "rf.noreply") : isToday ? th(lang, "al.today") : tc(lang, "rf.todo")}
              </p>
              {(isToday || late) && !isDone && (
                <div className="mt-3 flex flex-col gap-2">
                  <button type="button" className={btnPrimary} onClick={() => onMark(k)}>{tc(lang, "rf.ok")}</button>
                  <Link href="#aide" className={btnSecondary}>{tc(lang, "rf.needHelp")}</Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Chat({ lang, name }: { lang: Lang; name: string }) {
  const [demo, update] = useDemo();
  const [text, setText] = useState("");
  const [warn, setWarn] = useState(false);
  const msgs = demo.rafiq.messages;
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setWarn(PHONE_OR_ADDRESS.test(t));
    update((d) => ({ ...d, rafiq: { ...d.rafiq, messages: [...d.rafiq.messages, { from: "me", text: t, at: nowIso() }] } }));
    setText("");
  };
  const report = () => update((d) => ({ ...d, tickets: [{ id: uid("t"), kind: "help", category: "safety", message: `Signalement d'une conversation avec le compagnon « ${name} »`, status: "sent", urgent: true, createdAt: nowIso(), thread: [] }, ...d.tickets] }));
  return (
    <div className="space-y-4">
      <Link href="#rafiq" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "ch.back")}</Link>
      <section className={`${card} flex min-h-[60vh] flex-col`}>
        <header className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold">{tc(lang, "ch.title")} · {name}</h1>
          <button type="button" onClick={report} className={btnGhost}><Icon name="flag" size={16} />{tc(lang, "ch.report")}</button>
        </header>
        <p role="note" className="mt-2 rounded-2xl bg-sun-50 px-4 py-2 text-sm">{tc(lang, "ch.demo")}</p>
        <p className="mt-2 text-sm text-ink-500">{tc(lang, "ch.warn")}</p>
        <ul className="my-4 flex flex-1 flex-col gap-2" aria-live="polite">
          {msgs.length === 0 && <li className="text-ink-500">{tc(lang, "ch.empty")}</li>}
          {msgs.map((m, i) => <li key={i} dir="auto" className="ms-auto max-w-[85%] rounded-3xl rounded-ee-md border border-sun-300 bg-sun-100 px-4 py-2">{m.text}</li>)}
        </ul>
        {warn && <p role="alert" className="mb-2 rounded-2xl bg-danger-100 px-4 py-2 text-sm font-semibold text-danger-600">{tc(lang, "ch.phone")}</p>}
        <form onSubmit={send} className="flex gap-2">
          <label htmlFor="ch-in" className="sr-only">{tc(lang, "ch.ph")}</label>
          <input id="ch-in" value={text} onChange={(e) => setText(e.target.value)} placeholder={tc(lang, "ch.ph")} dir="auto" className={inputBase} autoComplete="off" />
          <button type="submit" className={btnPrimary} disabled={!text.trim()} aria-label={tc(lang, "ch.send")}><Icon name="send" size={20} /></button>
        </form>
      </section>
    </div>
  );
}
