"use client";

import { useCallback, useEffect, useState } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { OFFER_DAYS } from "@/features/offers/schema";
import { isPartnerRequest, OFFER_CATEGORIES, type TicketStatus } from "@/features/support/schema";
import type { SosStatus } from "@/features/sos/schema";
import type { StoredOffer } from "@/server/desk/offers";
import type { AdminTicket, Announcement } from "@/server/desk/store";
import type { PublicRequest } from "@/server/friends/store";
import type { AdminMember } from "@/server/desk/members";
import type { LogEntry } from "@/server/desk/audit-log";
import type { AdminAlert } from "@/server/sos/store";
import type { Health } from "@/server/storage/maintain";
import type { DeskRole, Permission } from "@/server/desk/permissions";

type Me = { id: string; role: DeskRole; permissions: Permission[] };
type Data = { me: Me; alerts: AdminAlert[]; health?: Health; offers: StoredOffer[]; members: AdminMember[]; tickets: AdminTicket[]; announcements: Announcement[]; requests: (PublicRequest & { date: string; visible: boolean; reports: number; reviewed: boolean; hidden: boolean })[] };
type Tab = "sos" | "state" | "tickets" | "members" | "announcements" | "rafiq" | "journal";
const ROLE: Record<DeskRole, string> = { super_admin: "Super admin", moderator: "Modération", support: "Support" };
type Act = (body: Record<string, unknown>) => Promise<boolean>;

const CAT: Record<string, string> = {
  procedure: "Démarche", housing: "Logement", health: "Santé", safety: "Sécurité", account: "Compte", other: "Autre",
  complaint: "Réclamation", studies: "Études", transport: "Transport",
  lift: "Ascenseur", works: "Travaux", door: "Porte / accès",
  student_search: "Partenaire", offer_restaurant: "Offre restaurant", offer_transport: "Offre transport", offer_housing: "Offre logement", offer: "Offre",
};
const KIND = { help: "Demande", obstacle: "Obstacle", harassment: "Signalement confidentiel" };
const STATUS: Record<TicketStatus, { label: string; tone: string }> = {
  sent: { label: "Nouveau", tone: "bg-sun-100 text-ink-900" },
  read: { label: "En cours", tone: "bg-brand-100 text-brand-700" },
  answered: { label: "Répondu", tone: "bg-success-100 text-success-600" },
  closed: { label: "Résolu", tone: "bg-ink-100 text-ink-500" },
};
const STATUSES = Object.keys(STATUS) as TicketStatus[];
const when = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

async function call(body: Record<string, unknown>): Promise<number> {
  try {
    return (await fetch("/api/desk/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).status;
  } catch {
    return 0;
  }
}

export function AdminDesk() {
  /** null: not loaded yet. "locked": no valid session. */
  const [data, setData] = useState<Data | "locked" | "offline" | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/desk/admin", { cache: "no-store" });
      if (r.status === 401) return setData("locked");
      if (!r.ok) throw new Error(`admin ${r.status}`);
      setData((await r.json()) as Data);
    } catch (e) {
      console.error(e);
      setData((cur) => (cur && typeof cur === "object" ? cur : "offline"));
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const every = setInterval(() => { if (!document.hidden) void load(); }, 30_000);
    return () => { clearTimeout(first); clearInterval(every); };
  }, [load]);

  if (data === null) return <div aria-busy="true" className="min-h-dvh bg-ink-50" />;
  if (data === "offline") return <div className="grid min-h-dvh place-items-center bg-ink-50 p-6 text-center"><div><p className="font-semibold">Le serveur ne répond pas.</p><button type="button" className={`${btnSecondary} mt-4`} onClick={() => void load()}>Réessayer</button></div></div>;
  if (data === "locked") return <Lock onOpen={load} />;
  return <Dashboard data={data} reload={load} />;
}

function Lock({ onOpen }: { onOpen: () => Promise<void> }) {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const s = await call({ op: "login", id, password, otp });
    setBusy(false);
    if (s === 200) return void onOpen();
    setOtp("");
    setError(s === 401 ? "Identifiant, code personnel ou code de vérification incorrect." : s === 403 ? "Ce compte n'a pas encore de rôle : demande à la personne qui gère le serveur." : s === 429 ? "Trop d'essais. Réessaie dans 15 minutes." : s === 503 ? "Connexion désactivée : aucun compte administrateur n'est configuré sur le serveur." : "Le serveur ne répond pas. Réessaie.");
  };
  return (
    <main className="grid min-h-dvh place-items-center bg-linear-to-b from-[#eef8fa] to-[#fefefe] p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-e3 sm:p-8">
        <Wordmark width={112} />
        <h1 className="mt-6 font-display text-2xl font-semibold">Administration</h1>
        <p className="mt-1 text-sm text-ink-700">Réservé à l&apos;équipe My Rafiqi.</p>
        <label htmlFor="adm-id" className="mb-1 mt-6 block font-semibold">Identifiant</label>
        <input id="adm-id" autoComplete="username" autoCapitalize="none" value={id} onChange={(e) => setId(e.target.value)} className={inputBase} dir="ltr" />
        <label htmlFor="adm-code" className="mb-1 mt-4 block font-semibold">Code personnel</label>
        <input id="adm-code" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputBase} dir="ltr" />
        <label htmlFor="adm-otp" className="mb-1 mt-4 block font-semibold">Code à 6 chiffres</label>
        <input id="adm-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className={inputBase} dir="ltr" />
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-600">{error}</p>}
        <button type="submit" className={`${btnPrimary} mt-5 w-full !rounded-xl`} disabled={busy || !id.trim() || !password.trim() || otp.length !== 6}>{busy ? "Vérification…" : "Entrer"}</button>
      </form>
    </main>
  );
}

function Dashboard({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>(data.alerts.some((a) => a.status !== "closed") ? "sos" : "tickets");
  const [error, setError] = useState("");
  const act = useCallback<Act>(async (body) => {
    setError("");
    const s = await call(body);
    if (s !== 200) setError(s === 401 ? "Session expirée. Recharge la page et reconnecte-toi." : s === 403 ? "Ton rôle ne permet pas cette action." : "L'action n'a pas abouti. Réessaie.");
    await reload();
    return s === 200;
  }, [reload]);
  const fresh = data.tickets.filter((t) => t.status === "sent").length;
  // The server already sends only what the role may see; this only avoids showing empty or refused screens.
  const may = (p: Permission) => data.me.permissions.includes(p);
  const all: { id: Tab; label: string; n?: number; needs: Permission }[] = [
    { id: "sos", label: "Alertes SOS", n: data.alerts.filter((a) => a.status !== "closed").length, needs: "tickets.confidential" },
    { id: "tickets", label: "Réclamations et demandes", n: fresh, needs: "tickets.read" },
    { id: "members", label: "Étudiants", n: data.members.length, needs: "members.manage" },
    { id: "announcements", label: "Annonces", n: data.announcements.length, needs: "announcements.manage" },
    { id: "rafiq", label: "Mon Rafiqi", n: data.requests.length, needs: "publications.moderate" },
    { id: "journal", label: "Journal", needs: "audit.read" },
    { id: "state", label: "État", needs: "audit.read" },
  ];
  const tabs = all.filter((t) => may(t.needs));
  return (
    <div className="min-h-dvh bg-ink-50">
      <header className="sticky top-0 z-20 border-b border-ink-100 bg-white">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3"><Wordmark width={96} /><span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">Administration</span><span className="hidden text-sm text-ink-500 sm:inline">{data.me.id} · {ROLE[data.me.role]}</span></div>
          <button type="button" className={btnGhost} onClick={async () => { await call({ op: "logout" }); await reload(); }}>Se déconnecter</button>
        </div>
        <nav className="mx-auto flex max-w-[1280px] gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {tabs.map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${tab === t.id ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-ink-50"}`}>
              {t.label}{t.n !== undefined && <span className={`rounded-full px-2 text-xs ${tab === t.id ? "bg-white/20" : "bg-ink-100"}`}>{t.n}</span>}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1280px] p-4 sm:p-6">
        {error && <p role="alert" className="mb-4 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{error}</p>}
        {tab === "sos" ? <Sos items={data.alerts} act={act} /> : tab === "state" ? <State health={data.health} /> : tab === "tickets" ? <Tickets tickets={data.tickets} offers={data.offers} act={act} may={may} /> : tab === "members" ? <Members items={data.members} act={act} reload={reload} /> : tab === "announcements" ? <News items={data.announcements} act={act} /> : tab === "rafiq" ? <Rafiq items={data.requests} act={act} canDelete={may("records.delete")} /> : <Journal />}
      </main>
    </div>
  );
}

type May = (p: Permission) => boolean;

function Tickets({ tickets, offers, act, may }: { tickets: AdminTicket[]; offers: StoredOffer[]; act: Act; may: May }) {
  const [status, setStatus] = useState<TicketStatus | "open">("open");
  const [cat, setCat] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const q = query.trim().toLocaleLowerCase();
  const list = tickets
    .filter((t) => (status === "open" ? t.status !== "closed" : t.status === status) && (!cat || t.category === cat || t.kind === cat)
      && (!q || [t.name, t.contact, ...t.thread.map((m) => m.body)].some((v) => v?.toLocaleLowerCase().includes(q))))
    .sort((a, b) => Number(b.urgent && b.status !== "closed") - Number(a.urgent && a.status !== "closed") || b.updatedAt.localeCompare(a.updatedAt));
  const open = tickets.find((t) => t.id === openId);
  const cats = [...new Set(tickets.map((t) => (t.kind === "harassment" ? t.kind : t.category)))];
  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATUSES.map((s) => (
          <li key={s}>
            <button type="button" aria-pressed={status === s} onClick={() => setStatus(status === s ? "open" : s)}
              className={`w-full rounded-3xl border-2 bg-white p-4 text-start shadow-e1 ${status === s ? "border-brand-500" : "border-transparent"}`}>
              <span className="block font-display text-3xl font-semibold">{tickets.filter((t) => t.status === s).length}</span>
              <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[s].tone}`}>{STATUS[s].label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <section className={`space-y-3 rounded-[28px] bg-white p-4 shadow-e2 ${open ? "hidden lg:block" : ""}`}>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un nom, un mot…" aria-label="Chercher" className={inputBase} />
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie" className="h-11 w-full rounded-xl border border-ink-100 bg-ink-50 px-3 text-sm font-semibold">
            <option value="">Toutes les catégories</option>
            {cats.map((c) => <option key={c} value={c}>{c === "harassment" ? KIND.harassment : CAT[c] ?? c}</option>)}
          </select>
          {list.length === 0 ? <p className="p-4 text-center text-sm text-ink-500">Rien ici pour le moment.</p> : (
            <ul className="space-y-2">
              {list.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpenId(t.id)} className={`w-full rounded-2xl border-2 p-3 text-start transition ${openId === t.id ? "border-brand-500 bg-brand-50" : t.urgent && t.status !== "closed" ? "border-danger-600/40 bg-danger-100" : "border-ink-100 hover:border-ink-300"}`}>
                    <span className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className={t.urgent ? "text-danger-600" : "text-ink-500"}>{t.urgent ? "URGENT · " : ""}{t.kind === "harassment" ? KIND.harassment : CAT[t.category] ?? t.category}</span>
                      <span className={`rounded-full px-2 py-0.5 ${STATUS[t.status].tone}`}>{STATUS[t.status].label}</span>
                    </span>
                    <span className="mt-1 block truncate font-semibold" dir="auto">{t.thread[0]?.body}</span>
                    <span className="mt-0.5 block text-xs text-ink-500">{t.name || "Anonyme"} · {when(t.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {open ? <Detail key={open.id} t={open} offer={offers.find((o) => o.ticketId === open.id)} act={act} may={may} close={() => setOpenId(null)} /> : <p className="hidden rounded-[28px] border border-dashed border-ink-300 p-10 text-center text-ink-500 lg:block">Choisis une demande pour la lire et répondre.</p>}
      </div>
    </div>
  );
}

function Detail({ t, offer, act, may, close }: { t: AdminTicket; offer?: StoredOffer; act: Act; may: May; close: () => void }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await act({ op: "reply", id: t.id, message: reply })) setReply("");
    setBusy(false);
  };
  const phone = t.contact?.match(/^\+?[\d\s().-]{9,}$/) ? t.contact.replace(/[^\d]/g, "").replace(/^0/, "213") : null;
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-e2">
      <button type="button" className={`${btnGhost} -ms-3 lg:hidden`} onClick={close}>← Retour</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{KIND[t.kind]} · {CAT[t.category] ?? t.category} · {when(t.createdAt)}</p>
          <h2 className="mt-1 font-display text-2xl font-semibold" dir="auto">{t.name || "Étudiant anonyme"}</h2>
          {t.contact && <p className="mt-1 text-sm">Contact : <span className="font-semibold" dir="ltr">{t.contact}</span>{phone && <> · <a className="font-semibold text-brand-700 underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${phone}`}>WhatsApp</a></>}</p>}
        </div>
        <label className="text-xs font-bold text-ink-500">Statut
          <select value={t.status} onChange={(e) => void act({ op: "status", id: t.id, status: e.target.value })} className="mt-1 block h-11 rounded-xl border border-ink-300 bg-white px-3 text-sm font-semibold text-ink-900">
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
        </label>
      </div>
      <ul className="mt-5 space-y-3">
        {t.thread.map((m, i) => (
          <li key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 ${m.fromTeam ? "ms-auto bg-brand-100" : "bg-ink-50"}`}>
            <p className="text-xs font-bold text-ink-500">{m.fromTeam ? "Administration" : "Étudiant"} · {when(m.at)}</p>
            <p className="mt-0.5 whitespace-pre-wrap break-words" dir="auto">{m.body}</p>
          </li>
        ))}
      </ul>
      {may("offers.manage") && (OFFER_CATEGORIES as readonly string[]).includes(t.category) && <PublishOffer t={t} offer={offer} act={act} />}
      {isPartnerRequest(t.category) && <p role="note" className="mt-5 rounded-2xl bg-sun-100 p-4 text-sm font-semibold">Cette personne ne voit pas les réponses dans l&apos;app : contacte-la directement{t.contact ? ` (${t.contact})` : ""}.</p>}
      <form onSubmit={send} className="mt-5 space-y-3">
        <label htmlFor="adm-reply" className="block font-semibold">Ta réponse</label>
        <textarea id="adm-reply" rows={4} dir="auto" maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} className={`${inputBase} h-auto py-3`} placeholder="L'étudiant la verra dans « J'ai besoin d'aide »." />
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={btnPrimary} disabled={busy || !reply.trim()}>Envoyer la réponse</button>
          {t.status !== "closed" && <button type="button" className={btnSecondary} onClick={() => void act({ op: "status", id: t.id, status: "closed" })}>Marquer résolu</button>}
          {may("records.delete") && <button type="button" className={`${btnGhost} ms-auto !text-danger-600`} onClick={() => { if (window.confirm("Supprimer définitivement cette demande et ses messages ?")) void act({ op: "delete", id: t.id }).then((ok) => { if (ok) close(); }); }}>Supprimer</button>}
        </div>
      </form>
    </section>
  );
}

/** Turns a partner's request into the offer students see in "Offres des partenaires". */
function PublishOffer({ t, offer, act }: { t: AdminTicket; offer?: StoredOffer; act: Act }) {
  const [now] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const live = !!offer && Date.parse(offer.recheckAt) > now;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    await act({ op: "offerPublish", ticketId: t.id, category: t.category, ...form });
    setBusy(false);
  };
  const field = (name: "title" | "city" | "price" | "contact", label: string, value: string, min: number, max: number) => (
    <label className="block text-sm font-semibold">{label}<input name={name} defaultValue={value} required={min > 0} minLength={min || undefined} maxLength={max} dir="auto" className={`${inputBase} mt-1 font-normal`} /></label>
  );
  return (
    <form onSubmit={submit} className="mt-5 space-y-3 rounded-2xl border-2 border-brand-200 bg-brand-50 p-4">
      <h3 className="font-display text-xl font-semibold">Publier cette offre aux étudiants</h3>
      {offer && <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${live ? "bg-success-100 text-success-600" : "bg-sun-100"}`}>{live ? `En ligne jusqu'au ${when(offer.recheckAt)}.` : "Expirée : vérifie-la puis republie."}</p>}
      {field("title", "Titre", offer?.title ?? t.name ?? "", 3, 120)}
      <label className="block text-sm font-semibold">Description vue par les étudiants<textarea name="description" defaultValue={offer?.description ?? t.thread[0]?.body} required minLength={10} maxLength={1000} rows={4} dir="auto" className={`${inputBase} mt-1 h-auto py-3 font-normal`} /></label>
      <div className="grid gap-3 sm:grid-cols-2">{field("city", "Ville", offer?.city ?? "Oran", 2, 60)}{field("price", "Prix (facultatif)", offer?.price ?? "", 0, 60)}</div>
      {field("contact", "Contact public", offer?.contact ?? t.contact ?? "", 4, 120)}
      <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" name="checked" required className="mt-0.5 size-5 accent-brand-500" />J&apos;ai vérifié cette offre.</label>
      <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" name="agreed" required className="mt-0.5 size-5 accent-brand-500" />Le prestataire accepte que l&apos;offre et ce contact soient publiés.</label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary} disabled={busy}>{offer ? "Mettre à jour" : "Publier"} ({OFFER_DAYS} jours)</button>
        {offer && <button type="button" className={btnSecondary} onClick={() => { if (window.confirm("Retirer cette offre ?")) void act({ op: "offerUnpublish", ticketId: t.id }); }}>Retirer l&apos;offre</button>}
      </div>
    </form>
  );
}

function News({ items, act }: { items: Announcement[]; act: Act }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act({ op: "announce", title, body })) { setTitle(""); setBody(""); }
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <form onSubmit={publish} className="space-y-4 rounded-[28px] bg-white p-5 shadow-e2">
        <h2 className="font-display text-xl font-semibold">Nouvelle annonce</h2>
        <p className="text-sm text-ink-700">Elle s&apos;affiche en haut de l&apos;accueil des étudiants. Les 3 plus récentes sont visibles.</p>
        <label className="block font-semibold">Titre<input value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} className={`${inputBase} mt-1`} dir="auto" /></label>
        <label className="block font-semibold">Message<textarea value={body} rows={5} maxLength={2000} onChange={(e) => setBody(e.target.value)} className={`${inputBase} mt-1 h-auto py-3`} dir="auto" /></label>
        <button type="submit" className={btnPrimary} disabled={!title.trim() || !body.trim()}>Publier</button>
      </form>
      <section className="space-y-3 rounded-[28px] bg-white p-5 shadow-e2">
        <h2 className="font-display text-xl font-semibold">Publiées</h2>
        {items.length === 0 && <p className="text-sm text-ink-500">Aucune annonce.</p>}
        {items.map((a) => (
          <article key={a.id} className="rounded-2xl border border-ink-100 p-4">
            <p className="text-xs font-bold text-ink-500">{when(a.at)}</p>
            <h3 className="mt-1 font-semibold" dir="auto">{a.title}</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-700" dir="auto">{a.body}</p>
            <button type="button" className={`${btnGhost} -ms-3 mt-1 !text-danger-600`} onClick={() => { if (window.confirm("Retirer cette annonce ?")) void act({ op: "unannounce", id: a.id }); }}>Retirer</button>
          </article>
        ))}
      </section>
    </div>
  );
}

function Members({ items, act, reload }: { items: AdminMember[]; act: Act; reload: () => Promise<void> }) {
  const empty = { matricule: "", birthDate: "", firstName: "", lastName: "" };
  const [form, setForm] = useState(empty);
  const field = (k: keyof typeof empty, label: string, type = "text") => (
    <label className="block font-semibold">{label}<input type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={`${inputBase} mt-1`} /></label>
  );
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act({ op: "memberAdd", ...form })) setForm(empty);
  };
  /** Kept only while this screen is open: the server stores a hash and cannot show it again. */
  const [issued, setIssued] = useState<{ id: string; code?: string } | null>(null);
  const issue = async (m: AdminMember) => {
    if (m.active && !window.confirm("Réinitialiser l'accès ? Le mot de passe actuel cessera de fonctionner. Vérifie d'abord l'identité de l'étudiant.")) return;
    try {
      const res = await fetch("/api/desk/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "memberCode", id: m.id }) });
      if (!res.ok) throw new Error(`memberCode ${res.status}`);
      setIssued({ id: m.id, code: ((await res.json()) as { code: string }).code });
    } catch (e) {
      console.error(e);
      setIssued({ id: m.id });
    }
    await reload();
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <form onSubmit={add} className="space-y-4 rounded-[28px] bg-white p-5 shadow-e2">
        <h2 className="font-display text-xl font-semibold">Ajouter un étudiant</h2>
        <p className="text-sm text-ink-700">Ajoute-le, puis remets-lui en main propre un code d&apos;activation, après avoir vérifié sa carte. Il choisit alors son mot de passe sur la page Connexion. Le même matricule met à jour la fiche.</p>
        {field("matricule", "Matricule")}
        {field("birthDate", "Date de naissance", "date")}
        {field("firstName", "Prénom (facultatif)")}
        {field("lastName", "Nom (facultatif)")}
        <button type="submit" className={btnPrimary} disabled={!form.matricule.trim() || !form.birthDate}>Ajouter</button>
      </form>
      <section className="space-y-3 rounded-[28px] bg-white p-5 shadow-e2">
        <h2 className="font-display text-xl font-semibold">Étudiants ajoutés</h2>
        {items.length === 0 && <p className="text-sm text-ink-500">Aucun étudiant.</p>}
        {items.map((m) => (
          <article key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 p-4">
            <div className="min-w-0">
              <p className="font-semibold" dir="auto">{[m.firstName, m.lastName].filter(Boolean).join(" ") || "Sans nom"}</p>
              <p className="text-sm text-ink-700" dir="ltr">{m.matricule} · {m.birthDate.split("-").reverse().join("/")}</p>
              <p className={`text-xs font-bold ${m.verified ? "text-success-600" : "text-ink-500"}`}>{m.verified ? "Carte vérifiée" : "Carte non vérifiée"}</p>
              <p className="text-xs font-bold text-ink-500">{m.active ? "Compte activé" : m.pending ? "Code remis, en attente d'activation" : "Pas encore de code"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button type="button" className={btnGhost} onClick={() => { if (window.confirm(m.verified ? "Retirer la vérification ?" : "As-tu vu toi-même la carte de cet étudiant ? Ta décision est inscrite au journal.")) void act({ op: "memberVerify", id: m.id, verified: !m.verified }); }}>{m.verified ? "Retirer la vérification" : "Marquer la carte vérifiée"}</button>
              <button type="button" className={btnGhost} onClick={() => void issue(m)}>{m.active ? "Réinitialiser l'accès" : "Code d'activation"}</button>
            <button type="button" className={`${btnGhost} !text-danger-600`} onClick={() => { if (window.confirm("Retirer cet étudiant ? Ses demandes et réponses dans Mon Rafiqi seront aussi supprimées.")) void act({ op: "memberRemove", id: m.id }); }}>Retirer</button>
            </div>
            {issued?.id === m.id && (issued.code
              ? <p role="status" className="w-full rounded-xl bg-sun-100 px-3 py-2 text-sm font-semibold">Code : <span className="select-all font-mono text-lg tracking-widest" dir="ltr">{issued.code}</span>. Valable 14 jours, une seule fois. Note-le maintenant, il ne sera plus affiché.</p>
              : <p role="alert" className="w-full text-sm font-semibold text-danger-600">Le code n&apos;a pas pu être créé. Réessaie.</p>)}
          </article>
        ))}
      </section>
    </div>
  );
}

function Rafiq({ items, act, canDelete }: { items: Data["requests"]; act: Act; canDelete: boolean }) {
  if (items.length === 0) return <p className="rounded-[28px] bg-white p-10 text-center text-ink-500 shadow-e2">Aucune demande publiée dans Mon Rafiqi.</p>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {items.map((r) => (
        <li key={r.id} className={`rounded-[28px] bg-white p-5 shadow-e2 ${r.reports ? "ring-2 ring-danger-600" : ""}`}>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{r.kind === "rapide" ? `Accueil à l'aéroport · ${r.date}` : "Amitié"} · {when(r.createdAt)}</p>
          <h3 className="mt-1 font-display text-xl font-semibold">Étudiant·e {r.alias}</h3>
          <p className="text-sm text-ink-700" dir="auto">{[r.city, ...r.languages].filter(Boolean).join(" · ")}</p>
          {r.want && <p className="mt-2 break-words text-sm" dir="auto">{r.want}</p>}
          {r.about && <p className="mt-2 whitespace-pre-wrap break-words text-sm" dir="auto">{r.about}</p>}
          <p className="mt-2 text-sm font-semibold">{r.accepted} réponse(s){r.reports ? ` · ${r.reports} signalement(s)` : ""}{r.hidden ? " · masquée" : ""}{r.visible ? "" : " · en attente du consentement"}</p>
          {(r.hidden || (r.reports > 0 && !r.reviewed)) && <button type="button" className={`${btnGhost} -ms-3 mt-1`} onClick={() => void act({ op: "keepRequest", id: r.id })}>{r.hidden ? "Remettre en ligne" : "Garder en ligne"}</button>}
          {!r.hidden && <button type="button" className={`${btnGhost} -ms-3 mt-1`} onClick={() => void act({ op: "hideRequest", id: r.id })}>Masquer</button>}
          {canDelete && <button type="button" className={`${btnGhost} -ms-3 mt-1 !text-danger-600`} onClick={() => { if (window.confirm("Supprimer définitivement cette publication ?")) void act({ op: "removeRequest", id: r.id }); }}>Supprimer</button>}
        </li>
      ))}
    </ul>
  );
}

const SOS: Record<SosStatus, string> = { failed: "Non transmise", transmitted: "En attente", unanswered: "SANS RÉPONSE", acknowledged: "Prise en charge", closed: "Clôturée" };

function Sos({ items, act }: { items: AdminAlert[]; act: Act }) {
  if (items.length === 0) return <p className="rounded-[28px] bg-white p-10 text-center text-ink-500 shadow-e2">Aucune alerte.</p>;
  return (
    <ul className="space-y-4">
      {items.map((a) => (
        <li key={a.id} className={`rounded-[28px] bg-white p-5 shadow-e2 ${a.acknowledgedAt ? "" : "ring-2 ring-danger-600"}`}>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{a.id.slice(0, 4)} · {when(a.createdAt)} · {SOS[a.status]}{a.acknowledgedBy ? ` par ${a.acknowledgedBy}` : ""}</p>
          <p className="mt-1 font-display text-2xl font-semibold"><a href={`tel:${a.phone}`} dir="ltr" className="underline">{a.phone}</a></p>
          {a.message && <p className="mt-1 whitespace-pre-wrap" dir="auto">{a.message}</p>}
          {a.position && <a className="mt-1 inline-block font-semibold text-brand-700 underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${a.position.lat},${a.position.lon}`}>Voir la position</a>}
          <div className="mt-3 flex flex-wrap gap-2">
            {!a.acknowledgedAt && <button type="button" className={btnPrimary} onClick={() => void act({ op: "sosAck", id: a.id })}>Je la prends en charge</button>}
            {!a.closedAt && <button type="button" className={btnSecondary} onClick={() => { if (window.confirm("Clôturer cette alerte ?")) void act({ op: "sosClose", id: a.id }); }}>Clôturer</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** What protects the data, as the server sees it now. */
function State({ health: h }: { health?: Health }) {
  if (!h) return null;
  const rows: [string, boolean, string][] = [
    ["Chiffrement des données", h.encrypted, h.encrypted ? `Actif, ${h.keyCount} clé(s)` : "Inactif : RAFIQI_DATA_KEYS n'est pas réglée, les données sont en clair"],
    ["Espace disque", h.disk.level === "ok", `${h.disk.level === "ok" ? "Suffisant" : h.disk.level === "low" ? "Bientôt plein" : "Presque plein, seuls les signalements urgents passent"} · données : ${h.disk.usedMb} Mo sur ${h.disk.maxMb} Mo`],
    ["Alertes Telegram", h.alerts, h.alerts ? "Actives" : "Non réglées : personne n'est prévenu d'une nouvelle demande"],
    ["Service SOS", h.sos, h.sos ? "Actif" : "Désactivé : l'application affiche seulement les numéros d'urgence"],
    ["Clé des codes à 6 chiffres (/equipe)", h.totpKey, h.totpKey ? "Réglée" : "Non réglée : /equipe est fermé"],
    ["Stockage", true, h.store === "mysql" ? "MySQL" : "Fichiers"],
  ];
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-e2">
      <h2 className="font-display text-xl font-semibold">État du service</h2>
      <dl className="mt-3 divide-y divide-ink-100">
        {rows.map(([label, ok, text]) => <div key={label} className="flex flex-wrap justify-between gap-2 py-3"><dt className="font-semibold">{label}</dt><dd className={`text-sm font-semibold ${ok ? "text-ink-700" : "text-danger-600"}`}>{text}</dd></div>)}
      </dl>
    </section>
  );
}

const OUTCOME = { allowed: "Autorisé", ok: "Réussi", denied: "Refusé", failed: "Échec" };

function Journal() {
  const [log, setLog] = useState<{ intact: boolean; entries: LogEntry[] } | "offline">();
  useEffect(() => {
    let live = true;
    fetch("/api/desk/admin?view=journal", { cache: "no-store" })
      .then(async (r) => { if (!r.ok) throw new Error(`journal ${r.status}`); const body = await r.json(); if (live) setLog(body); })
      .catch((e) => { console.error(e); if (live) setLog("offline"); });
    return () => { live = false; };
  }, []);
  if (!log) return <p aria-busy="true" className="p-4 text-ink-500">Chargement…</p>;
  if (log === "offline") return <p role="alert" className="rounded-[28px] bg-white p-6 shadow-e2">Le journal n&apos;a pas pu être lu.</p>;
  return (
    <section className="space-y-3 rounded-[28px] bg-white p-5 shadow-e2">
      <h2 className="font-display text-xl font-semibold">Journal d&apos;administration</h2>
      <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${log.intact ? "bg-success-100 text-success-600" : "bg-danger-100 text-danger-600"}`}>{log.intact ? "Aucune modification détectée." : "Attention : le journal a été modifié en dehors de l'application."}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm">
          <thead><tr className="text-xs text-ink-500">{["Date", "Compte", "Action", "Résultat", "Cible"].map((h) => <th key={h} className="p-2 text-start font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {log.entries.map((e, i) => (
              <tr key={i} className="border-t border-ink-100">
                <td className="whitespace-nowrap p-2">{when(e.at)}</td>
                <td className="p-2">{e.admin ?? "—"}</td>
                <td className="p-2">{e.action}</td>
                <td className={`p-2 font-semibold ${e.outcome === "denied" || e.outcome === "failed" ? "text-danger-600" : ""}`}>{OUTCOME[e.outcome] ?? "—"}</td>
                <td className="p-2 font-mono text-xs" dir="ltr">{e.target?.slice(0, 8) ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
