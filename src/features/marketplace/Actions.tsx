"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { L, type L3 } from "@/features/hub/kit";
import { LOCALE } from "@/components/shared";
import type { Lang } from "@/lib/types";
import type { Item, Kind } from "./data";

/* Requests (reservations, applications, sign-ups) are kept in this browser: there is no server for them yet,
   so the interface says "saved" and never claims that the business received anything. */

type Status = "saved" | "accepted" | "refused";
export interface Req {
  id: string; itemId: string; kind: Kind; title: L3; by: string; status: Status;
  name: string; phone: string; date: string; time: string; count: number; message: string;
}

const KEY = "rafiqi.market.requests";
const EVENT = "rafiqi:requests";
const NONE: Req[] = [];
let cacheRaw: string | null = null;
let cache: Req[] = NONE;

function snapshot(): Req[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { return cache; }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try {
      const v: unknown = JSON.parse(raw ?? "[]");
      cache = Array.isArray(v) ? (v as Req[]).filter((r) => r && typeof r.id === "string" && r.title) : NONE;
    } catch { cache = NONE; }
  }
  return cache;
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}
function save(next: Req[]) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return false; }
  window.dispatchEvent(new Event(EVENT));
  return true;
}
export const useRequests = () => useSyncExternalStore(subscribe, snapshot, () => NONE);

type Field = "date" | "time" | "count" | "message";
const FORM: Record<Kind, { cta: L3; fields: Field[]; count?: L3; message: L3 }> = {
  market: { cta: L("Faire une offre d'achat", "Make an offer", "قدّم عرض شراء"), fields: ["message"], message: L("Ton prix et ta question", "Your price and question", "سعرك وسؤالك") },
  food: { cta: L("Réserver une table", "Book a table", "احجز طاولة"), fields: ["date", "time", "count", "message"], count: L("Personnes", "People", "الأشخاص"), message: L("Remarque (allergies…)", "Note (allergies…)", "ملاحظة (حساسية…)") },
  offer: { cta: L("Prendre rendez-vous", "Book an appointment", "احجز موعداً"), fields: ["date", "time", "message"], message: L("Remarque", "Note", "ملاحظة") },
  job: { cta: L("Postuler", "Apply", "قدّم طلبك"), fields: ["message"], message: L("Pourquoi ce poste t'intéresse", "Why this job interests you", "لماذا تهمك هذه الوظيفة") },
  activity: { cta: L("Participer", "Join", "شارك"), fields: ["count", "message"], count: L("Places", "Spots", "الأماكن"), message: L("Message", "Message", "رسالة") },
  culture: { cta: L("Réserver ma place", "Reserve my seat", "احجز مكاني"), fields: ["count", "message"], count: L("Places", "Seats", "المقاعد"), message: L("Message", "Message", "رسالة") },
};

const T = {
  name: L("Nom", "Name", "الاسم"),
  phone: L("Téléphone", "Phone", "الهاتف"),
  date: L("Date", "Date", "التاريخ"),
  time: L("Heure", "Time", "الساعة"),
  notSent: L("Pense-bête personnel : ta demande reste sur ton appareil et n'est envoyée à personne. Contacte le commerce toi-même.", "Personal reminder: your request stays on your device and is not sent to anyone. Contact the business yourself.", "تذكير شخصي: يبقى طلبك على جهازك ولا يُرسل إلى أي جهة. تواصل مع صاحب الإعلان بنفسك."),
  confirm: L("Enregistrer ma demande", "Save my request", "حفظ طلبي"),
  cancelForm: L("Annuler", "Cancel", "إلغاء"),
  done: L("Demande enregistrée", "Request saved", "تم حفظ الطلب"),
  see: L("Voir mes demandes", "See my requests", "عرض طلباتي"),
  again: L("Tu as déjà une demande pour cette annonce.", "You already have a request for this listing.", "لديك طلب سابق لهذا الإعلان."),
  storage: L("Impossible d'enregistrer : le stockage du navigateur est bloqué.", "Could not save: browser storage is blocked.", "تعذّر الحفظ: تخزين المتصفح محظور."),
  cv: L("Joindre mon profil LinkedIn", "Attach my LinkedIn profile", "أرفق ملفي على لينكدإن"),
  noCv: L("Crée d'abord ton profil pour le joindre.", "Create your profile first to attach it.", "أنشئ ملفك أولاً لإرفاقه."),
  title: L("Mes demandes", "My requests", "طلباتي"),
  sub: L("Réservations, candidatures, inscriptions et offres d'achat, au même endroit.", "Bookings, applications, sign-ups and purchase offers, in one place.", "الحجوزات والترشحات والتسجيلات وعروض الشراء في مكان واحد."),
  local: L("Tes demandes sont enregistrées sur cet appareil seulement. Elles ne sont pas envoyées aux commerces.", "Your requests are saved on this device only. They are not sent to the businesses.", "طلباتك محفوظة على هذا الجهاز فقط ولا تُرسل إلى أصحاب الإعلانات."),
  empty: L("Aucune demande pour l'instant. Choisis une annonce et réserve, postule ou participe.", "No requests yet. Pick a listing and book, apply or join.", "لا توجد طلبات بعد."),
  cancel: L("Annuler la demande", "Cancel request", "إلغاء الطلب"),
  cal: L("Ajouter à Google Agenda", "Add to Google Calendar", "أضف إلى تقويم Google"),
  received: L("Demandes reçues sur cet appareil", "Requests received on this device", "الطلبات الواردة على هذا الجهاز"),
  noneReceived: L("Aucune demande sur tes annonces pour l'instant.", "No requests on your listings yet.", "لا توجد طلبات على إعلاناتك بعد."),
  accept: L("Accepter", "Accept", "قبول"),
  refuse: L("Refuser", "Decline", "رفض"),
};

const STATUS: Record<Status, { label: L3; cls: string }> = {
  saved: { label: L("Enregistrée", "Saved", "محفوظ"), cls: "bg-sun-50 text-ink-900" },
  accepted: { label: L("Acceptée", "Accepted", "مقبول"), cls: "bg-success-100 text-success-600" },
  refused: { label: L("Refusée", "Declined", "مرفوض"), cls: "bg-danger-100 text-danger-600" },
};

const input = "h-12 w-full rounded-2xl border border-ink-300 bg-white px-4 font-normal";
const lab = "flex flex-col gap-1.5 text-sm font-semibold";

function profileSummary(): string {
  try {
    const p = JSON.parse(localStorage.getItem("rafiqi.linkedin.profile") ?? "null") as Record<string, string> | null;
    return p ? [p.name, p.headline, p.uni, p.skills, p.url].filter(Boolean).join("\n") : "";
  } catch { return ""; }
}

const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/** The main action of a listing: a button that opens the form fitting its category. */
export function ItemAction({ it, lang }: { it: Item; lang: Lang }) {
  const reqs = useRequests();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const f = FORM[it.kind];
  const has = (x: Field) => f.fields.includes(x);
  const existing = reqs.some((r) => r.itemId === it.id && r.status !== "refused");

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const get = (k: string) => String(d.get(k) ?? "").trim();
    if (!get("name") || !get("phone")) return;
    const attached = d.get("cv") ? profileSummary() : "";
    const req: Req = {
      id: `r-${Date.now()}`, itemId: it.id, kind: it.kind, title: it.title, by: it.by, status: "saved",
      name: get("name"), phone: get("phone"), date: get("date"), time: get("time"),
      count: Math.max(1, Math.round(Number(get("count")) || 1)), message: [get("message"), attached].filter(Boolean).join("\n\n"),
    };
    if (!save([req, ...snapshot()])) { setError(true); return; }
    setError(false); setOpen(false); setDone(true);
  };

  if (done || (existing && !open)) {
    return (
      <div role="status" className="rounded-2xl bg-success-100 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-success-600"><Icon name="check" size={18} />{(done ? T.done : T.again)[lang]}</p>
        <a href="#mes-demandes" className={`${btnGhost} -ms-3 mt-1`}>{T.see[lang]}</a>
      </div>
    );
  }
  if (!open) return <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>{f.cta[lang]}</button>;

  const max = it.left ? Math.min(10, it.left) : 10;
  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl border border-ink-100 p-4">
      <h3 className="font-display text-lg font-semibold">{f.cta[lang]}</h3>
      <p role="note" className="rounded-2xl bg-sun-50 px-3 py-2 text-sm font-semibold">{T.notSent[lang]}</p>
      <label className={lab}>{T.name[lang]}<input name="name" required maxLength={80} autoComplete="name" className={input} /></label>
      <label className={lab}>{T.phone[lang]}<input name="phone" type="tel" required maxLength={30} autoComplete="tel" dir="ltr" className={input} /></label>
      {has("date") && <label className={lab}>{T.date[lang]}<input name="date" type="date" required min={today()} className={input} /></label>}
      {has("time") && <label className={lab}>{T.time[lang]}<input name="time" type="time" required className={input} /></label>}
      {has("count") && f.count && <label className={lab}>{f.count[lang]}<input name="count" type="number" required min={1} max={max} defaultValue={it.kind === "food" ? 2 : 1} className={input} /></label>}
      {has("message") && <label className={lab}>{f.message[lang]}<textarea name="message" required={it.kind === "market" || it.kind === "job"} maxLength={800} className="min-h-24 w-full rounded-2xl border border-ink-300 bg-white p-3 font-normal" /></label>}
      {it.kind === "job" && (profileSummary()
        ? <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" name="cv" defaultChecked className="size-5" />{T.cv[lang]}</label>
        : <a href="#linkedin" className={`${btnGhost} -ms-3`}>{T.noCv[lang]}</a>)}
      {error && <p role="alert" className="text-sm text-danger-600">{T.storage[lang]}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary}>{T.confirm[lang]}</button>
        <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>{T.cancelForm[lang]}</button>
      </div>
    </form>
  );
}

function calendarUrl(r: Req, lang: Lang) {
  const start = new Date(`${r.date}T${r.time || "12:00"}`);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: `${r.title[lang]} — ${r.by}`, dates: `${fmt(start)}/${fmt(new Date(start.getTime() + 3600000))}` });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function Row({ r, lang, children }: { r: Req; lang: Lang; children: React.ReactNode }) {
  const when = r.date ? `${new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "long" }).format(new Date(`${r.date}T12:00`))}${r.time ? ` · ${r.time}` : ""}` : "";
  return (
    <li className="rounded-3xl border border-ink-100 bg-white p-4 shadow-e1">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-500">{FORM[r.kind]?.cta[lang]} · {r.by}</p>
          <h3 className="font-display text-lg font-semibold" dir="auto">{r.title[lang]}</h3>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS[r.status].cls}`}>{STATUS[r.status].label[lang]}</span>
      </div>
      <p className="mt-2 text-sm text-ink-700"><bdi>{r.name}</bdi> · <bdi dir="ltr">{r.phone}</bdi>{when && ` · ${when}`}{FORM[r.kind]?.count && ` · ${FORM[r.kind].count![lang]} : ${r.count}`}</p>
      {r.message && <p className="mt-2 whitespace-pre-line rounded-2xl bg-ink-50 p-3 text-sm" dir="auto">{r.message}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </li>
  );
}

export function RequestsView({ lang }: { lang: Lang }) {
  const reqs = useRequests();
  return (
    <div className="space-y-5">
      <header className="rounded-[28px] bg-linear-to-br from-[#015a61] to-[#017a76] p-6 text-white shadow-e3 sm:p-8">
        <h1 className="font-display text-3xl font-semibold"><span aria-hidden="true">📋 </span>{T.title[lang]}</h1>
        <p className="mt-1 text-brand-100">{T.sub[lang]}</p>
      </header>
      {reqs.length === 0 ? <p className="rounded-3xl bg-white p-6 text-center text-ink-700 shadow-e1">{T.empty[lang]}</p> : (
        <ul className="space-y-3">
          {reqs.map((r) => (
            <Row key={r.id} r={r} lang={lang}>
              {r.date && r.status !== "refused" && <a className={btnSecondary} target="_blank" rel="noopener noreferrer" href={calendarUrl(r, lang)}>{T.cal[lang]}</a>}
              <button type="button" className={btnGhost} onClick={() => save(snapshot().filter((x) => x.id !== r.id))}>{T.cancel[lang]}</button>
            </Row>
          ))}
        </ul>
      )}
      <p className="text-sm text-ink-500">{T.local[lang]}</p>
    </div>
  );
}

/** For a business account: the requests made on its own listings, with accept / decline. */
export function ReceivedRequests({ lang, itemIds }: { lang: Lang; itemIds: string[] }) {
  const reqs = useRequests().filter((r) => itemIds.includes(r.itemId));
  const set = (id: string, status: Status) => save(snapshot().map((x) => (x.id === id ? { ...x, status } : x)));
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-e2 sm:p-6">
      <h2 className="font-display text-xl font-semibold">{T.received[lang]}</h2>
      {reqs.length === 0 ? <p className="mt-2 text-ink-500">{T.noneReceived[lang]}</p> : (
        <ul className="mt-3 space-y-3">
          {reqs.map((r) => (
            <Row key={r.id} r={r} lang={lang}>
              <button type="button" className={btnPrimary} disabled={r.status === "accepted"} onClick={() => set(r.id, "accepted")}>{T.accept[lang]}</button>
              <button type="button" className={btnSecondary} disabled={r.status === "refused"} onClick={() => set(r.id, "refused")}>{T.refuse[lang]}</button>
              <a className={btnGhost} href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{T.phone[lang]}</a>
            </Row>
          ))}
        </ul>
      )}
    </section>
  );
}
