"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { useHydrated } from "@/hooks/useHydrated";
import { displayName, loadAccount, saveAccount, type Account } from "@/lib/account";
import { nowIso, uid, useDemo, type BoPlace, type Ticket } from "@/lib/store3";

/**
 * DEMONSTRATION back-office (French only: it is an internal tool).
 * It reads and writes the same browser store as the student app, so the full loop can be tried on one device.
 * In production: team login, roles, two reviewers for doubtful cases, server-side storage and an immutable audit log.
 */
type Tab = "help" | "verify" | "places" | "audit";
const TABS: { id: Tab; label: string; icon: IconId }[] = [
  { id: "help", label: "Boîte d'aide", icon: "chat" },
  { id: "verify", label: "Vérifications", icon: "shield" },
  { id: "places", label: "Données d'Oran", icon: "map" },
  { id: "audit", label: "Journal d'audit", icon: "doc" },
];
const CATEGORIES = ["Résidence", "Administration", "Bourse", "Restaurant universitaire", "Bibliothèque", "Santé", "Transport", "Autre"];
const STALE_DAYS = 90;

export function Admin() {
  const hydrated = useHydrated();
  const [tab, setTab] = useState<Tab>("help");
  if (!hydrated) return <div aria-busy="true" className="min-h-dvh" />;
  return (
    <div className="min-h-dvh bg-ink-50 md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-b border-ink-100 bg-white p-4 md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-e">
        <Link href="/" aria-label="My Rafiqi" className="inline-block rounded-lg"><Wordmark width={100} /></Link>
        <p className="mt-1 text-xs font-bold uppercase tracking-wide text-ink-500">Back-office</p>
        <nav aria-label="Back-office" className="mt-4 flex gap-1 overflow-x-auto md:flex-col">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-2xl px-4 font-semibold ${tab === t.id ? "bg-brand-100 text-brand-700" : "text-ink-700 hover:bg-ink-50"}`}>
              <Icon name={t.icon} size={20} />{t.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-5xl p-4 sm:p-8">
        <p role="note" className="mb-5 rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm font-semibold">
          Démonstration locale : cet outil lit les données de ce navigateur. En production : connexion de l&apos;équipe, rôles, deux vérificateurs pour les cas douteux, journal d&apos;audit immuable.
        </p>
        {tab === "help" && <HelpInbox />}
        {tab === "verify" && <Verify />}
        {tab === "places" && <Places />}
        {tab === "audit" && <Audit />}
      </main>
    </div>
  );
}

const ago = (iso: string, now: number) => {
  const h = (now - new Date(iso).getTime()) / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} j`;
};

/* ───────── BO-18 · Boîte d'aide ───────── */
function HelpInbox() {
  const [demo, update] = useDemo();
  const [openId, setOpenId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [now] = useState(() => Date.now());
  const log = (action: string) => update((d) => ({ ...d, audit: [{ at: nowIso(), action }, ...d.audit] }));
  // SOS first, then urgent, then oldest first.
  const list = [...demo.tickets].sort((a, b) => Number(b.kind === "sos") - Number(a.kind === "sos") || Number(b.urgent) - Number(a.urgent) || a.createdAt.localeCompare(b.createdAt));
  const open = list.find((t) => t.id === openId);

  const setStatus = (t: Ticket, status: Ticket["status"]) => { update((d) => ({ ...d, tickets: d.tickets.map((x) => (x.id === t.id ? { ...x, status } : x)) })); log(`Demande ${t.id} → ${status}`); };
  const pick = (t: Ticket) => { setOpenId(t.id); if (t.status === "sent") setStatus(t, "read"); };
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!open || !reply.trim()) return;
    update((d) => ({ ...d, tickets: d.tickets.map((x) => (x.id === open.id ? { ...x, status: "answered", thread: [...x.thread, { from: "team", text: reply.trim(), at: nowIso() }] } : x)) }));
    log(`Réponse à la demande ${open.id}`);
    setReply("");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
      <section aria-labelledby="bo-help" className="rounded-[28px] bg-white p-4 shadow-e2">
        <h1 id="bo-help" className="font-display text-2xl font-semibold">Boîte d&apos;aide</h1>
        <p className="text-sm text-ink-500">Urgences d&apos;abord. Objectif : réponse sous 24 h.</p>
        {list.length === 0 ? <p className="mt-4 text-ink-500">Aucune demande.</p> : (
          <ul className="mt-3 space-y-2">
            {list.map((t) => {
              const late = t.status === "sent" && now - new Date(t.createdAt).getTime() > 20 * 3_600_000;
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => pick(t)} aria-current={openId === t.id}
                    className={`w-full rounded-2xl border-2 p-3 text-start ${t.kind === "sos" ? "border-danger-600 bg-danger-100" : late ? "border-sun-600 bg-sun-50" : "border-ink-100"} ${openId === t.id ? "ring-2 ring-brand-500" : ""}`}>
                    <span className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className={t.kind === "sos" ? "text-danger-600" : "text-ink-500"}>{t.kind === "sos" ? "SOS" : t.urgent ? "Urgent" : t.category}</span>
                      <span className="text-ink-500">{ago(t.createdAt, now)} · {t.status}</span>
                    </span>
                    <span className="mt-1 block truncate font-semibold" dir="auto">{t.message}</span>
                    {t.who && <span className="text-sm text-ink-500">{t.who}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-[28px] bg-white p-5 shadow-e2" aria-live="polite">
        {!open ? <p className="text-ink-500">Choisis une demande.</p> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold">{open.kind === "sos" ? "Alerte SOS" : "Demande d'aide"}</h2>
              <span className="rounded-full bg-ink-100 px-3 py-1 text-xs font-bold">{open.status}</span>
            </div>
            {open.who && <p className="text-sm text-ink-700">{open.who}</p>}
            {open.position && (
              <p className="mt-2 text-sm"><a className="font-semibold underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${open.position.lat}&mlon=${open.position.lon}#map=17/${open.position.lat}/${open.position.lon}`}>Position partagée par l&apos;étudiant</a></p>
            )}
            <ul className="mt-4 space-y-3">
              {[{ from: "student" as const, text: open.message, at: open.createdAt }, ...open.thread].map((m, i) => (
                <li key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 ${m.from === "team" ? "ms-auto bg-brand-100" : "bg-ink-50"}`}>
                  <p className="text-xs font-bold text-ink-500">{m.from === "team" ? "Équipe" : "Étudiant"} · {new Date(m.at).toLocaleString("fr-FR")}</p>
                  <p dir="auto">{m.text}</p>
                </li>
              ))}
            </ul>
            <form onSubmit={send} className="mt-4 space-y-2">
              <label htmlFor="bo-reply" className="font-semibold">Réponse</label>
              <textarea id="bo-reply" rows={3} dir="auto" value={reply} onChange={(e) => setReply(e.target.value)} className={`${inputBase} h-auto py-3`} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={btnPrimary} disabled={!reply.trim()}>Répondre</button>
                <button type="button" className={btnSecondary} onClick={() => setStatus(open, "closed")}>Clore</button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

/* ───────── BO-02 · Vérification des étudiants ───────── */
function Verify() {
  const [, update] = useDemo();
  const [acc, setAcc] = useState<Account | undefined>(() => loadAccount());
  const [reason, setReason] = useState("");
  const [err, setErr] = useState(false);
  const log = (action: string) => update((d) => ({ ...d, audit: [{ at: nowIso(), action }, ...d.audit] }));

  const decide = (status: Account["status"], note?: string) => {
    if (!acc) return;
    const next: Account = { ...acc, status, reviewNote: note, verifiedAt: status === "verified" ? nowIso() : acc.verifiedAt };
    saveAccount(next); setAcc(next); setReason(""); setErr(false);
    log(`Vérification de ${acc.matricule ?? "compte"} → ${status}${note ? ` (${note})` : ""}`);
  };

  return (
    <section aria-labelledby="bo-v" className="rounded-[28px] bg-white p-5 shadow-e2">
      <h1 id="bo-v" className="font-display text-2xl font-semibold">Vérification des étudiants</h1>
      <p className="text-sm text-ink-500">Dans cette démonstration, un seul compte (celui de cet appareil). Cas douteux : deuxième avis obligatoire en production. La pièce est supprimée après décision.</p>
      {!acc || acc.status === "visitor" ? <p className="mt-4 text-ink-500">Aucune demande en attente.</p> : (
        <div className="mt-4 rounded-3xl border border-ink-100 p-4">
          <p className="font-display text-xl font-semibold" dir="auto">{displayName(acc) || "—"}</p>
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="font-bold text-ink-500">Matricule</dt><dd dir="ltr">{acc.matricule ?? "—"}</dd></div>
            <div><dt className="font-bold text-ink-500">Université</dt><dd>{acc.university ?? "—"}</dd></div>
            <div><dt className="font-bold text-ink-500">Statut</dt><dd className="font-semibold">{acc.status}</dd></div>
          </dl>
          {acc.cardHost && <p className="mt-2 text-sm">Le QR Code pointe vers : <strong dir="ltr">{acc.cardHost}</strong> (non ouvert)</p>}
          {acc.reviewNote && <p className="mt-2 text-sm">Note : {acc.reviewNote}</p>}
          <div className="mt-4 space-y-2">
            <label htmlFor="bo-reason" className="text-sm font-semibold">Motif (obligatoire pour refuser)</label>
            <input id="bo-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputBase} aria-invalid={err} />
            {err && <p role="alert" className="text-sm font-semibold text-danger-600">Indique un motif.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => decide("verified")}>Valider</button>
              <button type="button" className="inline-flex min-h-12 items-center rounded-full border-2 border-danger-600 px-6 font-semibold text-danger-600 hover:bg-danger-100" onClick={() => (reason.trim() ? decide("unverified", reason.trim()) : setErr(true))}>Refuser</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ───────── BO-04 · Données d'Oran : lieux ───────── */
const blank: BoPlace = { id: "", name: "", category: "Administration", addressAr: "", hours: "", accessibility: "", languages: "", docs: "", source: "", verifiedAt: "", published: false };

function Places() {
  const uidp = useId();
  const [demo, update] = useDemo();
  const [form, setForm] = useState<BoPlace>(blank);
  const [errors, setErrors] = useState<string[]>([]);
  const [now] = useState(() => Date.now());
  const log = (action: string) => update((d) => ({ ...d, audit: [{ at: nowIso(), action }, ...d.audit] }));
  const age = (p: BoPlace) => (p.verifiedAt ? Math.round((now - new Date(p.verifiedAt).getTime()) / 86_400_000) : Infinity);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (!form.name.trim()) errs.push("Le nom est obligatoire.");
    if (form.published && !form.source.trim()) errs.push("Publier exige une source.");
    if (form.published && !form.verifiedAt) errs.push("Publier exige une date de vérification.");
    setErrors(errs);
    if (errs.length) return;
    const place = { ...form, id: form.id || uid("p") };
    update((d) => ({ ...d, places: d.places.some((p) => p.id === place.id) ? d.places.map((p) => (p.id === place.id ? place : p)) : [place, ...d.places] }));
    log(`${form.id ? "Modification" : "Création"} du lieu « ${place.name} »${place.published ? " (publié)" : " (brouillon)"}`);
    setForm(blank);
  };
  const remove = (p: BoPlace) => { update((d) => ({ ...d, places: d.places.filter((x) => x.id !== p.id) })); log(`Suppression du lieu « ${p.name} »`); };

  const field = (k: keyof BoPlace, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`${uidp}-${k}`} className="mb-1 block text-sm font-semibold">{label}</label>
      <input id={`${uidp}-${k}`} value={String(form[k])} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inputBase} {...props} />
    </div>
  );
  const stale = demo.places.filter((p) => p.published && age(p) > STALE_DAYS).length;

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-e2" aria-labelledby="bo-p">
        <h1 id="bo-p" className="font-display text-2xl font-semibold">Données d&apos;Oran — lieux</h1>
        <p className="text-sm text-ink-500">Aucun lieu n&apos;est publié sans <strong>source</strong> ni <strong>date de vérification</strong>. Après 3 mois, il passe en « à revérifier ». Un champ inconnu reste vide : il ne faut jamais l&apos;inventer.</p>
        {stale > 0 && <p role="status" className="mt-3 rounded-2xl bg-sun-50 px-4 py-2 text-sm font-semibold">{stale} lieu(x) à revérifier.</p>}
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2" noValidate>
          {field("name", "Nom du lieu")}
          <div>
            <label htmlFor={`${uidp}-cat`} className="mb-1 block text-sm font-semibold">Catégorie</label>
            <select id={`${uidp}-cat`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`${inputBase} appearance-none`}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          {field("addressAr", "Adresse en arabe", { dir: "rtl", lang: "ar" })}
          {field("hours", "Horaires")}
          {field("accessibility", "Accessibilité")}
          {field("languages", "Langues parlées")}
          <div className="sm:col-span-2">{field("docs", "Documents à apporter")}</div>
          {field("source", "Source (obligatoire pour publier)")}
          {field("verifiedAt", "Date de vérification (obligatoire pour publier)", { type: "date" })}
          <label className="flex min-h-11 items-center gap-3 font-semibold sm:col-span-2">
            <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="size-5 accent-brand-500" />
            Publier (visible dans « Où aller ? »)
          </label>
          {errors.length > 0 && <ul role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600 sm:col-span-2">{errors.map((x) => <li key={x}>{x}</li>)}</ul>}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className={btnPrimary}>{form.id ? "Mettre à jour" : form.published ? "Publier" : "Enregistrer le brouillon"}</button>
            {form.id && <button type="button" className={btnGhost} onClick={() => { setForm(blank); setErrors([]); }}>Annuler</button>}
          </div>
        </form>
      </section>

      <section className="rounded-[28px] bg-white p-5 shadow-e2" aria-labelledby="bo-pl">
        <h2 id="bo-pl" className="font-display text-xl font-semibold">Lieux ({demo.places.length})</h2>
        {demo.places.length === 0 ? <p className="mt-2 text-ink-500">Aucun lieu saisi. « Où aller ? » répondra « information non disponible » tant que rien n&apos;est publié.</p> : (
          <ul className="mt-2 divide-y divide-ink-100">
            {demo.places.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-semibold" dir="auto">{p.name} <span className="text-sm font-normal text-ink-500">· {p.category}</span></p>
                  <p className="text-sm text-ink-500">
                    {p.published ? "Publié" : "Brouillon"}{p.published && age(p) > STALE_DAYS ? " · À REVÉRIFIER" : ""}{p.source ? ` · ${p.source}` : ""}{p.verifiedAt ? ` · ${p.verifiedAt}` : ""}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button type="button" className={btnGhost} onClick={() => { setForm(p); setErrors([]); }}>Modifier</button>
                  <button type="button" className={btnGhost} onClick={() => remove(p)}>Supprimer</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ───────── BO-21 · Journal d'audit ───────── */
function Audit() {
  const [demo] = useDemo();
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-e2" aria-labelledby="bo-a">
      <h1 id="bo-a" className="font-display text-2xl font-semibold">Journal d&apos;audit</h1>
      <p className="text-sm text-ink-500">Chaque action de l&apos;équipe est enregistrée. En production, ce journal est immuable.</p>
      {demo.audit.length === 0 ? <p className="mt-3 text-ink-500">Aucune action.</p> : (
        <ol className="mt-3 divide-y divide-ink-100">
          {demo.audit.map((a, i) => <li key={i} className="py-2 text-sm"><span className="font-semibold text-ink-500">{new Date(a.at).toLocaleString("fr-FR")}</span> · {a.action}</li>)}
        </ol>
      )}
    </section>
  );
}
