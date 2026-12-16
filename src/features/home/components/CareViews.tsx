"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { stepsFor, isPrio } from "@/features/home/components/views";
import { JOURNEY } from "@/i18n/copyDash";
import { tc, type CKey } from "@/i18n/copyCare";
import { norm } from "@/features/assistant/extract";
import type { DashState } from "@/lib/storage";
import { nowIso, uid, useDemo, type BoPlace, type Ticket } from "@/lib/store3";
import type { Lang, Profile } from "@/lib/types";

const card = "rounded-[28px] bg-white p-5 shadow-e2 sm:p-6";
const fmt = (lang: Lang, iso: string) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/* ─────────────────────── APP-04 · Ma prochaine étape ─────────────────────── */
export function StepView({ lang, profile, dash, setDash }: { lang: Lang; profile: Profile; dash: DashState; setDash: (p: Partial<DashState>) => void }) {
  const steps = stepsFor(profile);
  const left = steps.filter((s) => !dash.done.includes(s.id));
  const current = left.find((s) => !dash.skipped.includes(s.id)) ?? left[0];
  const doneRatio = steps.length ? (steps.length - left.length) / steps.length : 0;
  // Stage 1 prepare (not arrived yet) · 2 arrive · 3 settle in · 4 and 5 open in later versions
  const stage = profile.arrival === "planned" && doneRatio === 0 ? 1 : doneRatio < 0.34 ? 2 : 3;
  const labels: CKey[] = ["et.s1", "et.s2", "et.s3", "et.s4", "et.s5"];

  return (
    <div className="space-y-5">
      <header className="px-1">
        <h1 className="font-display text-3xl font-semibold">{tc(lang, "et.title")}</h1>
      </header>

      {/* Five-stage journey */}
      <nav aria-label={tc(lang, "et.journey")} className="overflow-x-auto rounded-[28px] bg-white p-4 shadow-e2">
        <ol className="flex min-w-max items-center gap-2">
          {labels.map((k, i) => {
            const n = i + 1;
            const soon = n > 3;
            const done = n < stage;
            const active = n === stage;
            return (
              <li key={k} aria-current={active ? "step" : undefined} className="flex items-center gap-2">
                <span className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${active ? "bg-brand-500 text-white" : done ? "bg-success-100 text-success-600" : "bg-ink-50 text-ink-500"}`}>
                  <span className={`grid size-6 place-items-center rounded-full text-xs ${active ? "bg-white text-brand-700" : done ? "bg-success-600 text-white" : "bg-ink-100"}`}>{done ? <Icon name="check" size={12} /> : n}</span>
                  {tc(lang, k)}
                  {soon && <span className="rounded-full bg-ink-100 px-2 text-[11px] font-bold text-ink-500">{tc(lang, "et.soon")}</span>}
                </span>
                {n < 5 && <span aria-hidden="true" className="h-0.5 w-4 bg-ink-100" />}
              </li>
            );
          })}
        </ol>
      </nav>

      {current ? (
        <section aria-labelledby="et-card" className="overflow-hidden rounded-[32px] bg-brand-500 text-white shadow-e3">
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
              <span className="rounded-full bg-white/20 px-3 py-1">{tc(lang, "et.week", { n: current.week })}</span>
              {isPrio(current, profile) && <span className="rounded-full bg-sun-500 px-3 py-1 text-ink-900">★</span>}
            </div>
            <h2 id="et-card" className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">{current.c[lang].title}</h2>
            <p className="mt-2 text-lg text-white/90"><span className="font-bold">{tc(lang, "et.why")} · </span>{current.c[lang].why}</p>
            <p className="mt-5 text-sm font-bold uppercase tracking-wide text-white/80">{tc(lang, "et.how")}</p>
            <ol className="mt-2 space-y-2">
              {current.c[lang].how.map((h, i) => (
                <li key={i} className="flex gap-3"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-white/20 text-sm font-bold">{i + 1}</span><span>{h}</span></li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap items-center gap-3 bg-ink-900/15 p-5 sm:px-8">
            <button type="button" onClick={() => setDash({ done: [...new Set([...dash.done, current.id])], skipped: dash.skipped.filter((x) => x !== current.id) })} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-brand-700 hover:bg-brand-50">
              <Icon name="check" size={18} />{tc(lang, "et.done")}
            </button>
            {left.length > 1 && <button type="button" onClick={() => setDash({ skipped: [...new Set([...dash.skipped, current.id])] })} className="min-h-12 rounded-full border-2 border-white/60 px-6 font-semibold hover:bg-white/10">{tc(lang, "et.later")}</button>}
            <Link href={`#journey/${current.id}`} className="min-h-12 px-2 py-3 font-semibold underline underline-offset-4">{tc(lang, "et.details")}</Link>
            <Link href="#aide" className="min-h-12 px-2 py-3 font-semibold underline underline-offset-4 sm:ms-auto">{tc(lang, "et.help")}</Link>
          </div>
        </section>
      ) : (
        <section className={`${card} text-center`} role="status">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-100 text-success-600"><Icon name="check" size={28} /></span>
          <h2 className="mt-3 font-display text-2xl font-semibold">{tc(lang, "et.allDone")}</h2>
          <p className="mt-1 text-ink-700">{tc(lang, "et.allDoneSub")}</p>
        </section>
      )}
    </div>
  );
}

/* ─────────────────────── APP-14 · Détail d'une démarche ─────────────────────── */
export function JourneyDetail({ lang, id, dash, setDash }: { lang: Lang; id: string; dash: DashState; setDash: (p: Partial<DashState>) => void }) {
  const s = JOURNEY.find((x) => x.id === id);
  if (!s) return <p className={card}>—</p>;
  const done = dash.done.includes(s.id);
  const unconfirmed = s.id === "residence";
  const row = "border-t border-ink-100 py-4";
  return (
    <div className="space-y-5">
      <Link href="#journey" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "dm.back")}</Link>
      <article className={card}>
        <h1 className="font-display text-3xl font-semibold leading-tight">{s.c[lang].title}</h1>
        {unconfirmed && <p role="note" className="mt-3 rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm font-semibold">{tc(lang, "dm.confirm")}</p>}
        <section className="mt-4"><h2 className="font-display text-lg font-semibold">{tc(lang, "dm.why")}</h2><p className="text-ink-700">{s.c[lang].why}</p></section>
        <section className={`${row} mt-4`}>
          <h2 className="font-display text-lg font-semibold">{tc(lang, "et.how")}</h2>
          <ol className="mt-2 space-y-2">{s.c[lang].how.map((h, i) => <li key={i} className="flex gap-3"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{i + 1}</span><span>{h}</span></li>)}</ol>
        </section>
        <section className={row}><h2 className="font-display text-lg font-semibold">{tc(lang, "dm.where")}</h2><p className="text-ink-700">{tc(lang, "dm.whereText")}</p><Link href="#ou-aller" className={`${btnGhost} -ms-3`}>{tc(lang, "ow.title")}</Link></section>
        <section className={row}><h2 className="font-display text-lg font-semibold">{tc(lang, "dm.docs")}</h2><p className="text-ink-700">{tc(lang, "dm.docsPending")}</p></section>
        <div className={`${row} grid gap-4 sm:grid-cols-2`}>
          <div><h2 className="font-display text-lg font-semibold">{tc(lang, "dm.delay")}</h2><p className="text-ink-500">{tc(lang, "dm.delayPending")}</p></div>
          <div><h2 className="font-display text-lg font-semibold">{tc(lang, "dm.link")}</h2><p className="text-ink-500">{tc(lang, "dm.linkPending")}</p></div>
        </div>
        <p className="mt-2 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">{tc(lang, "dm.source")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={done ? btnSecondary : btnPrimary} onClick={() => setDash({ done: done ? dash.done.filter((x) => x !== s.id) : [...dash.done, s.id] })}>
            <Icon name="check" size={18} />{done ? tc(lang, "dm.marked") : tc(lang, "dm.mark")}
          </button>
          <Link href="#aide" className={btnSecondary}>{tc(lang, "dm.askHelp")}</Link>
        </div>
      </article>
    </div>
  );
}

/* ─────────────────────── APP-09 · Où aller ? ─────────────────────── */
const TOPICS: { id: string; k: CKey; keys: string[]; step: string }[] = [
  { id: "residence", k: "ow.t.residence", keys: ["residence", "hebergement", "logement", "housing", "سكن", "اقامة"], step: "housing" },
  { id: "grant", k: "ow.t.grant", keys: ["bourse", "grant", "منحة"], step: "scholarship" },
  { id: "card", k: "ow.t.card", keys: ["carte", "card", "بطاقة"], step: "card" },
  { id: "cert", k: "ow.t.cert", keys: ["certificat", "attestation", "scolarite", "شهادة"], step: "enroll" },
  { id: "enroll", k: "ow.t.enroll", keys: ["inscription", "enrol", "تسجيل"], step: "enroll" },
  { id: "health", k: "ow.t.health", keys: ["sante", "medecin", "health", "صحة"], step: "health" },
];

const STALE_DAYS = 90;

export function PlaceResult({ lang, p, today }: { lang: Lang; p: BoPlace; today: Date }) {
  const age = Math.round((today.getTime() - new Date(p.verifiedAt).getTime()) / 86_400_000);
  const row = (label: CKey, v: string) => v ? <div><dt className="text-xs font-bold uppercase tracking-wide text-ink-500">{tc(lang, label)}</dt><dd className="font-semibold" dir="auto">{v}</dd></div> : null;
  return (
    <article className={card} data-card>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-xl font-semibold" dir="auto">{p.name}</h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-success-100 px-2.5 py-0.5 text-xs font-bold text-success-600"><Icon name="check" size={12} />{tc(lang, "ow.verified")}</span>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {row("ow.where", p.addressAr)}{row("ow.hours", p.hours)}{row("ow.docs", p.docs)}{row("ow.access", p.accessibility)}{row("ow.langs", p.languages)}
      </dl>
      <p className={`mt-3 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${age > STALE_DAYS ? "bg-sun-100 text-ink-900" : "bg-ink-50 text-ink-700"}`}>
        {age > STALE_DAYS && <Icon name="clock" size={14} />}
        {age > STALE_DAYS ? "À revérifier · " : ""}Source : {p.source} · {p.verifiedAt}
      </p>
    </article>
  );
}

export function WhereView({ lang, who, today, onAsk }: { lang: Lang; who?: string; today: Date; onAsk?: () => void }) {
  const [demo, update] = useDemo();
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState(false);
  const nq = norm(q);
  const topic = TOPICS.find((t) => t.keys.some((k) => norm(k).length > 2 && nq.includes(norm(k))));
  const places = useMemo(() => {
    if (!nq) return [];
    return demo.places.filter((p) => p.published && (norm(`${p.name} ${p.category} ${p.docs}`).includes(nq) || (!!topic && norm(`${p.name} ${p.category}`).includes(norm(topic.keys[0])))));
  }, [demo.places, nq, topic]);
  const step = topic ? JOURNEY.find((s) => s.id === topic.step) : undefined;

  const ask = () => {
    const t: Ticket = { id: uid("t"), kind: "help", category: "procedure", message: `Où aller : ${q}`, status: "sent", urgent: false, createdAt: nowIso(), who, thread: [] };
    update((d) => ({ ...d, tickets: [t, ...d.tickets] }));
    setAsked(true);
    onAsk?.();
  };

  return (
    <div className="space-y-5">
      <header className="px-1">
        <h1 className="font-display text-3xl font-semibold">{tc(lang, "ow.title")}</h1>
        <p className="mt-1 text-ink-700">{tc(lang, "ow.sub")}</p>
      </header>
      <section className={card}>
        <label htmlFor="ow-q" className="sr-only">{tc(lang, "ow.title")}</label>
        <div className="relative">
          <Icon name="eye" size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="ow-q" type="search" value={q} onChange={(e) => { setQ(e.target.value); setAsked(false); }} placeholder={tc(lang, "ow.ph")} className={`${inputBase} h-14 ps-12 text-lg`} autoComplete="off" />
        </div>
        <p className="mt-4 text-sm font-bold uppercase tracking-wide text-ink-500">{tc(lang, "ow.suggest")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button key={t.id} type="button" onClick={() => { setQ(tc(lang, t.k)); setAsked(false); }} className="min-h-11 rounded-full border-2 border-ink-100 bg-white px-4 text-sm font-semibold hover:border-brand-500">{tc(lang, t.k)}</button>
          ))}
        </div>
      </section>

      {!nq && <p className="px-1 text-ink-500">{tc(lang, "ow.empty")}</p>}
      {nq && places.map((p) => <PlaceResult key={p.id} lang={lang} p={p} today={today} />)}
      {nq && places.length === 0 && (
        <section className={card} aria-live="polite">
          <p className="font-display text-xl font-semibold">{tc(lang, "ow.noInfo")}</p>
          {asked ? <p role="status" className="mt-3 font-semibold text-success-600">{tc(lang, "ow.asked")}</p> : <button type="button" onClick={ask} className={`${btnPrimary} mt-3`}>{tc(lang, "ow.ask")}</button>}
          {step && (
            <div className="mt-5 rounded-2xl bg-brand-50 p-4">
              <p className="text-sm font-bold uppercase tracking-wide text-brand-700">{tc(lang, "ow.meanwhile")}</p>
              <p className="mt-1 font-display text-lg font-semibold">{step.c[lang].title}</p>
              <p className="text-ink-700">{step.c[lang].why}</p>
              <Link href={`#journey/${step.id}`} className={`${btnGhost} -ms-3`}>{tc(lang, "et.details")}</Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/* ─────────────────────── APP-18/19 · J'ai besoin d'aide ─────────────────────── */
const CATS: { id: string; k: CKey; icon: IconId }[] = [
  { id: "procedure", k: "ai.c.procedure", icon: "doc" }, { id: "housing", k: "ai.c.housing", icon: "home" }, { id: "health", k: "ai.c.health", icon: "heart" },
  { id: "safety", k: "ai.c.safety", icon: "shield" }, { id: "account", k: "ai.c.account", icon: "user" }, { id: "other", k: "ai.c.other", icon: "chat" },
];
const STATUS_TONE: Record<string, string> = { sent: "bg-ink-100 text-ink-700", read: "bg-brand-100 text-brand-700", answered: "bg-success-100 text-success-600", closed: "bg-ink-100 text-ink-500" };

export function HelpView({ lang, who, ticketId }: { lang: Lang; who?: string; ticketId?: string }) {
  const [demo, update] = useDemo();
  const [cat, setCat] = useState("procedure");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(false);
  const [reply, setReply] = useState("");
  const mine = demo.tickets.filter((t) => t.kind === "help");
  const open = ticketId ? demo.tickets.find((t) => t.id === ticketId) : undefined;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (msg.trim().length < 5) { setErr(true); return; }
    const t: Ticket = { id: uid("t"), kind: "help", category: cat, message: msg.trim(), status: "sent", urgent: cat === "safety", createdAt: nowIso(), who, thread: [] };
    update((d) => ({ ...d, tickets: [t, ...d.tickets] }));
    setMsg(""); setErr(false);
    window.location.hash = `#aide/${t.id}`;
  };
  const sendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!open || !reply.trim()) return;
    update((d) => ({ ...d, tickets: d.tickets.map((t) => t.id === open.id ? { ...t, status: t.status === "closed" ? "sent" : t.status, thread: [...t.thread, { from: "student", text: reply.trim(), at: nowIso() }] } : t) }));
    setReply("");
  };

  if (open) {
    return (
      <div className="space-y-5">
        <Link href="#aide" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "ai.back")}</Link>
        <article className={card}>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold">{tc(lang, (CATS.find((c) => c.id === open.category)?.k ?? "ai.c.other"))}</h1>
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[open.status]}`}>{tc(lang, `ai.s.${open.status}` as CKey)}</span>
          </div>
          <p className="text-sm text-ink-500">{fmt(lang, open.createdAt)}</p>
          <ul className="mt-4 space-y-3" aria-live="polite">
            {[{ from: "student" as const, text: open.message, at: open.createdAt }, ...open.thread].map((m, i) => (
              <li key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 ${m.from === "team" ? "rounded-es-md bg-brand-100" : "ms-auto rounded-ee-md border border-sun-300 bg-sun-100"}`}>
                <p className="text-xs font-bold text-ink-500">{tc(lang, m.from === "team" ? "ai.team" : "ai.you")} · {fmt(lang, m.at)}</p>
                <p dir="auto">{m.text}</p>
              </li>
            ))}
          </ul>
          <form onSubmit={sendReply} className="mt-4 flex gap-2">
            <label htmlFor="ai-reply" className="sr-only">{tc(lang, "ai.reply")}</label>
            <input id="ai-reply" value={reply} onChange={(e) => setReply(e.target.value)} className={inputBase} />
            <button type="submit" className={btnPrimary} disabled={!reply.trim()}>{tc(lang, "ai.reply")}</button>
          </form>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="px-1">
        <h1 className="font-display text-3xl font-semibold">{tc(lang, "ai.title")}</h1>
        <p className="mt-1 text-ink-700">{tc(lang, "ai.sub")}</p>
      </header>
      <p role="note" className="rounded-2xl border border-danger-600/30 bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{tc(lang, "ai.urgent")}</p>
      <form onSubmit={send} className={`${card} space-y-4`} noValidate>
        <fieldset>
          <legend className="mb-2 font-display text-lg font-semibold">{tc(lang, "ai.cat")}</legend>
          <div className="flex flex-wrap gap-2">
            {CATS.map((c) => (
              <label key={c.id} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${cat === c.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
                <input type="radio" name="cat" value={c.id} checked={cat === c.id} onChange={() => setCat(c.id)} className="sr-only" />
                <Icon name={c.icon} size={16} />{tc(lang, c.k)}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="ai-msg" className="mb-1 block font-display text-lg font-semibold">{tc(lang, "ai.msg")}</label>
          <textarea id="ai-msg" rows={5} dir="auto" value={msg} onChange={(e) => setMsg(e.target.value)} aria-invalid={err} aria-describedby={err ? "ai-err" : undefined} className={`${inputBase} h-auto py-3`} />
          {err && <p id="ai-err" role="alert" className="mt-1 text-sm font-semibold text-danger-600">{tc(lang, "ai.need")}</p>}
        </div>
        <button type="submit" className={btnPrimary}>{tc(lang, "ai.send")}</button>
        <p className="text-xs text-ink-500">{tc(lang, "ai.demo")}</p>
      </form>

      <section aria-labelledby="ai-mine" className={card}>
        <h2 id="ai-mine" className="font-display text-xl font-semibold">{tc(lang, "ai.mine")}</h2>
        {mine.length === 0 ? <p className="mt-2 text-ink-500">{tc(lang, "ai.empty")}</p> : (
          <ul className="mt-2 divide-y divide-ink-100">
            {mine.map((t) => (
              <li key={t.id}>
                <Link href={`#aide/${t.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <span className="min-w-0"><span className="block truncate font-semibold" dir="auto">{t.message}</span><span className="text-sm text-ink-500">{fmt(lang, t.createdAt)}</span></span>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[t.status]}`}>{tc(lang, `ai.s.${t.status}` as CKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
