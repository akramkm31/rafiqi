"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { L, type L3 } from "@/features/hub/kit";
import { readKept, removeKept, writeKept } from "@/lib/keep";
import type { Lang } from "@/lib/types";
import { ReceivedRequests } from "./Actions";
import { CITIES, type City, type Item, type Kind } from "./data";

/* Everything here stays in this browser (rules: lib/keep.ts): the app has no server-side accounts for these yet. */

const KEYS = { pro: "rafiqi.pro.account", listings: "rafiqi.pro.listings", profile: "rafiqi.linkedin.profile" };

function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(readKept(key) ?? "null") as T | null) ?? fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  if (value !== null) return writeKept(key, JSON.stringify(value));
  removeKept(key);
  return true;
}

export function loadListings(): Item[] {
  const v = read<unknown>(KEYS.listings, []);
  return Array.isArray(v) ? (v as Item[]).filter((x) => x && typeof x.id === "string" && x.title && x.desc && x.meta) : [];
}

type ProType = "food" | "job" | "market" | "offer" | "activity" | "culture";
interface Pro { type: ProType; name: string; city: City; contact: string }

const TYPES: { id: ProType; emoji: string; label: L3 }[] = [
  { id: "food", emoji: "🍽️", label: L("Restaurant ou café", "Restaurant or café", "مطعم أو مقهى") },
  { id: "job", emoji: "💼", label: L("Employeur", "Employer", "صاحب عمل") },
  { id: "market", emoji: "🛍️", label: L("Vendeur marketplace", "Marketplace seller", "بائع في السوق") },
  { id: "offer", emoji: "🏷️", label: L("Commerce ou service", "Shop or service", "متجر أو خدمة") },
  { id: "activity", emoji: "🎯", label: L("Club ou activités", "Club or activities", "نادٍ أو أنشطة") },
  { id: "culture", emoji: "🎭", label: L("Culture et événements", "Culture and events", "ثقافة وفعاليات") },
];

const T = {
  back: L("Retour", "Back", "رجوع"),
  signTitle: L("Créer un compte professionnel", "Create a business account", "إنشاء حساب مهني"),
  signSub: L("Restaurant, employeur, vendeur, commerce ou organisateur.", "Restaurant, employer, seller, shop or organiser.", "مطعم، صاحب عمل، بائع، متجر أو منظّم."),
  type: L("Je suis", "I am a", "أنا"),
  name: L("Nom de l'établissement ou du vendeur", "Business or seller name", "اسم المحل أو البائع"),
  city: L("Ville", "City", "المدينة"),
  contact: L("Téléphone ou e-mail", "Phone or email", "الهاتف أو البريد"),
  create: L("Créer mon compte", "Create my account", "إنشاء حسابي"),
  local: L("Le compte et les annonces sont enregistrés sur cet appareil.", "The account and listings are saved on this device.", "يُحفظ الحساب والإعلانات على هذا الجهاز."),
  storage: L("Impossible d'enregistrer : le stockage du navigateur est bloqué.", "Could not save: browser storage is blocked.", "تعذّر الحفظ: تخزين المتصفح محظور."),
  publish: L("Publier une annonce", "Post a listing", "نشر إعلان"),
  title: L("Titre", "Title", "العنوان"),
  desc: L("Description", "Description", "الوصف"),
  price: L("Prix ou salaire (DA)", "Price or salary (DA)", "السعر أو الراتب (دج)"),
  off: L("Remise en % (facultatif)", "Discount in % (optional)", "التخفيض % (اختياري)"),
  meta: L("Horaires, date ou contrat", "Hours, date or contract", "التوقيت أو التاريخ أو العقد"),
  post: L("Publier", "Post", "نشر"),
  mine: L("Mes annonces", "My listings", "إعلاناتي"),
  empty: L("Aucune annonce pour l'instant.", "No listings yet.", "لا توجد إعلانات بعد."),
  del: L("Supprimer", "Delete", "حذف"),
  logout: L("Supprimer ce compte et ses annonces", "Delete this account and its listings", "حذف هذا الحساب وإعلاناته"),
  confirm: L("Supprimer le compte et toutes ses annonces ?", "Delete the account and all its listings?", "حذف الحساب وكل إعلاناته؟"),
  pTitle: L("Mon profil LinkedIn", "My LinkedIn profile", "ملفي على لينكدإن"),
  pSub: L("Crée ton profil professionnel pour les stages et les emplois.", "Create your professional profile for internships and jobs.", "أنشئ ملفك المهني للتربصات والوظائف."),
  full: L("Nom complet", "Full name", "الاسم الكامل"),
  headline: L("Titre", "Headline", "العنوان المهني"),
  headlinePh: L("Étudiant en informatique à l'USTO-MB", "Computer science student at USTO-MB", "طالب إعلام آلي"),
  uni: L("Université", "University", "الجامعة"),
  about: L("À propos", "About", "نبذة"),
  skillsTitle: L("Compétences", "Skills", "المهارات"),
  skills: L("Compétences, séparées par des virgules", "Skills, separated by commas", "المهارات، مفصولة بفواصل"),
  exp: L("Expérience", "Experience", "الخبرة"),
  url: L("Lien LinkedIn (facultatif)", "LinkedIn link (optional)", "رابط لينكدإن (اختياري)"),
  badUrl: L("Le lien doit commencer par https://www.linkedin.com/", "The link must start with https://www.linkedin.com/", "يجب أن يبدأ الرابط بـ https://www.linkedin.com/"),
  save: L("Enregistrer mon profil", "Save my profile", "حفظ ملفي"),
  edit: L("Modifier", "Edit", "تعديل"),
  cv: L("Télécharger mon CV (PDF)", "Download my CV (PDF)", "تحميل سيرتي الذاتية (PDF)"),
  open: L("Voir sur LinkedIn", "View on LinkedIn", "عرض على لينكدإن"),
  make: L("Ouvrir LinkedIn", "Open LinkedIn", "فتح لينكدإن"),
};

const input = "h-12 w-full rounded-2xl border border-ink-300 bg-white px-4 font-normal";
const area = "min-h-28 w-full rounded-2xl border border-ink-300 bg-white p-4 font-normal";
const lab = "flex flex-col gap-1.5 text-sm font-semibold";
const box = "rounded-[28px] bg-white p-5 shadow-e2 sm:p-6";

function Head({ lang, title, sub }: { lang: Lang; title: L3; sub: L3 }) {
  return (
    <header className="rounded-[28px] bg-linear-to-br from-[#015a61] to-[#017a76] p-6 text-white shadow-e3 sm:p-8">
      <a href="#home" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-100"><Icon name="back" size={18} className="rtl:rotate-180" />{T.back[lang]}</a>
      <h1 className="font-display text-3xl font-semibold">{title[lang]}</h1>
      <p className="mt-1 text-brand-100">{sub[lang]}</p>
    </header>
  );
}

export function ProAccountView({ lang, initial }: { lang: Lang; initial?: string }) {
  const [pro, setPro] = useState<Pro | null>(() => read<Pro | null>(KEYS.pro, null));
  const [items, setItems] = useState<Item[]>(loadListings);
  const [type, setType] = useState<ProType>(() => TYPES.find((t) => t.id === initial)?.id ?? "food");
  const [error, setError] = useState(false);

  const create = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next: Pro = { type, name: String(f.get("name")).trim(), city: f.get("city") as City, contact: String(f.get("contact")).trim() };
    if (!next.name || !next.contact) return;
    if (!write(KEYS.pro, next)) { setError(true); return; }
    setError(false);
    setPro(next);
  };

  const post = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pro) return;
    const form = e.currentTarget, f = new FormData(form);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const same = (s: string): L3 => L(s, s, s);
    if (!get("title") || !get("desc")) return;
    const price = get("price") ? Math.max(0, Math.round(Number(get("price")))) : undefined;
    const off = Math.min(90, Math.max(0, Math.round(Number(get("off") || 0))));
    const item: Item = {
      id: `u-${Date.now()}`, kind: pro.type as Kind, city: pro.city, emoji: TYPES.find((t) => t.id === pro.type)!.emoji,
      title: same(get("title")), by: pro.name, desc: same(`${get("desc")}\n${pro.contact}`), meta: same(get("meta")),
      price, off: off || undefined,
    };
    const next = [item, ...items];
    if (!write(KEYS.listings, next)) { setError(true); return; }
    setError(false);
    setItems(next);
    form.reset();
  };

  const remove = (id: string) => {
    const next = items.filter((x) => x.id !== id);
    if (write(KEYS.listings, next)) setItems(next);
  };

  const drop = () => {
    if (!window.confirm(T.confirm[lang])) return;
    write(KEYS.pro, null);
    write(KEYS.listings, null);
    setPro(null);
    setItems([]);
  };

  const citySelect = (
    <label className={lab}>{T.city[lang]}
      <select name="city" className={input}>{CITIES.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}</select>
    </label>
  );

  return (
    <div className="space-y-5">
      <Head lang={lang} title={T.signTitle} sub={T.signSub} />
      {error && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm text-danger-600">{T.storage[lang]}</p>}
      {!pro ? (
        <form onSubmit={create} className={`${box} space-y-4`}>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{T.type[lang]}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TYPES.map((t) => (
                <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)}
                  className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 text-center text-sm font-semibold ${type === t.id ? "border-brand-700 bg-brand-50" : "border-ink-100 hover:border-ink-300"}`}>
                  <span aria-hidden="true" className="text-3xl">{t.emoji}</span>{t.label[lang]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className={lab}>{T.name[lang]}<input name="name" required maxLength={80} className={input} /></label>
          {citySelect}
          <label className={lab}>{T.contact[lang]}<input name="contact" required maxLength={120} className={input} /></label>
          <p className="text-sm text-ink-500">{T.local[lang]}</p>
          <button type="submit" className={btnPrimary}>{T.create[lang]}</button>
        </form>
      ) : (
        <>
          <section className={`${box} flex items-center gap-4`}>
            <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-brand-100 text-4xl">{TYPES.find((t) => t.id === pro.type)?.emoji}</span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold" dir="auto">{pro.name}</h2>
              <p className="text-sm text-ink-700">{TYPES.find((t) => t.id === pro.type)?.label[lang]} · {CITIES.find((c) => c.id === pro.city)?.name[lang]} · <bdi>{pro.contact}</bdi></p>
            </div>
          </section>
          <form onSubmit={post} className={`${box} space-y-4`}>
            <h2 className="font-display text-xl font-semibold">{T.publish[lang]}</h2>
            <label className={lab}>{T.title[lang]}<input name="title" required maxLength={90} className={input} /></label>
            <label className={lab}>{T.desc[lang]}<textarea name="desc" required maxLength={600} className={area} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={lab}>{T.price[lang]}<input name="price" type="number" min={0} className={input} /></label>
              <label className={lab}>{T.off[lang]}<input name="off" type="number" min={0} max={90} className={input} /></label>
            </div>
            <label className={lab}>{T.meta[lang]}<input name="meta" maxLength={90} className={input} /></label>
            <button type="submit" className={btnPrimary}>{T.post[lang]}</button>
          </form>
          <section className={box}>
            <h2 className="font-display text-xl font-semibold">{T.mine[lang]}</h2>
            {items.length === 0 ? <p className="mt-2 text-ink-500">{T.empty[lang]}</p> : (
              <ul className="mt-2 divide-y divide-ink-100">
                {items.map((it) => (
                  <li key={it.id} className="flex items-center gap-3 py-2">
                    <span aria-hidden="true" className="text-2xl">{it.emoji}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{it.title[lang]}</span>
                    <button type="button" className={btnGhost} onClick={() => remove(it.id)}>{T.del[lang]}</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <ReceivedRequests lang={lang} itemIds={items.map((x) => x.id)} />
          <p className="text-sm text-ink-500">{T.local[lang]}</p>
          <button type="button" className={btnSecondary} onClick={drop}>{T.logout[lang]}</button>
        </>
      )}
    </div>
  );
}

interface Profile { name: string; headline: string; city: string; uni: string; about: string; skills: string; exp: string; url: string }
const EMPTY: Profile = { name: "", headline: "", city: "", uni: "", about: "", skills: "", exp: "", url: "" };

const isLinkedIn = (s: string) => {
  try { const u = new URL(s); return u.protocol === "https:" && (u.hostname === "linkedin.com" || u.hostname.endsWith(".linkedin.com")); } catch { return false; }
};

/** Lays the profile out as a CV in a hidden frame and opens the print dialog, where "Save as PDF" is offered. */
function printCv(p: Profile, lang: Lang) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  document.body.append(frame);
  const doc = frame.contentDocument, win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); return; }
  doc.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  doc.title = `CV ${p.name}`;
  const add = (tag: string, text: string, css: string) => {
    if (!text) return;
    const el = doc.createElement(tag);
    el.textContent = text;
    el.style.cssText = css;
    doc.body.append(el);
  };
  doc.body.style.cssText = "font-family:system-ui,sans-serif;color:#1c2b2e;margin:32px;line-height:1.5";
  const h = "font-size:15px;color:#017a76;border-bottom:2px solid #017a76;margin:24px 0 8px;padding-bottom:4px";
  const t = "white-space:pre-line;margin:0";
  add("h1", p.name, "font-size:28px;margin:0");
  add("p", p.headline, "font-size:16px;margin:4px 0 0");
  add("p", [p.uni, p.city, p.url].filter(Boolean).join(" · "), "font-size:12px;color:#5b6b6e;margin:6px 0 0");
  for (const [title, text] of [[T.about, p.about], [T.exp, p.exp], [T.skillsTitle, p.skills]] as const) {
    if (!text) continue;
    add("h2", title[lang], h);
    add("p", text, t);
  }
  win.addEventListener("afterprint", () => frame.remove());
  win.focus();
  win.print();
}

export function LinkedInView({ lang }: { lang: Lang }) {
  const [saved, setSaved] = useState<Profile | null>(() => read<Profile | null>(KEYS.profile, null));
  const [editing, setEditing] = useState(() => !saved);
  const [error, setError] = useState<L3 | null>(null);

  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, String(f.get(k) ?? "").trim()])) as unknown as Profile;
    if (!next.name || !next.headline) return;
    if (next.url && !isLinkedIn(next.url)) { setError(T.badUrl); return; }
    if (!write(KEYS.profile, next)) { setError(T.storage); return; }
    setError(null);
    setSaved(next);
    setEditing(false);
  };

  const v = saved ?? EMPTY;
  const skills = v.skills.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
  return (
    <div className="space-y-5">
      <Head lang={lang} title={T.pTitle} sub={T.pSub} />
      {editing || !saved ? (
        <form onSubmit={save} className={`${box} space-y-4`}>
          <label className={lab}>{T.full[lang]}<input name="name" required maxLength={80} defaultValue={v.name} className={input} /></label>
          <label className={lab}>{T.headline[lang]}<input name="headline" required maxLength={140} defaultValue={v.headline} placeholder={T.headlinePh[lang]} className={input} /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={lab}>{T.uni[lang]}<input name="uni" maxLength={120} defaultValue={v.uni} className={input} /></label>
            <label className={lab}>{T.city[lang]}<input name="city" maxLength={80} defaultValue={v.city} className={input} /></label>
          </div>
          <label className={lab}>{T.about[lang]}<textarea name="about" maxLength={1200} defaultValue={v.about} className={area} /></label>
          <label className={lab}>{T.exp[lang]}<textarea name="exp" maxLength={1200} defaultValue={v.exp} className={area} /></label>
          <label className={lab}>{T.skills[lang]}<input name="skills" maxLength={300} defaultValue={v.skills} placeholder="Python, Excel, Français" className={input} /></label>
          <label className={lab}>{T.url[lang]}<input name="url" type="url" dir="ltr" maxLength={300} defaultValue={v.url} placeholder="https://www.linkedin.com/in/…" className={input} /></label>
          {error && <p role="alert" className="text-sm font-semibold text-danger-600">{error[lang]}</p>}
          <button type="submit" className={btnPrimary}>{T.save[lang]}</button>
        </form>
      ) : (
        <article className="overflow-clip rounded-[28px] bg-white shadow-e2">
          <div className="h-28 bg-linear-to-r from-[#0a66c2] to-[#378fe9]" />
          <div className="p-5 sm:p-6">
            <span aria-hidden="true" className="-mt-20 grid size-28 place-items-center rounded-full border-4 border-white bg-brand-100 font-display text-4xl font-semibold text-brand-700">
              {v.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold" dir="auto">{v.name}</h2>
            <p className="text-ink-900" dir="auto">{v.headline}</p>
            {(v.uni || v.city) && <p className="mt-1 text-sm text-ink-500" dir="auto">{[v.uni, v.city].filter(Boolean).join(" · ")}</p>}
            {[[T.about, v.about], [T.exp, v.exp]].map(([t, text]) => text ? (
              <section key={(t as L3).en} className="mt-6"><h3 className="font-display text-lg font-semibold">{(t as L3)[lang]}</h3><p className="mt-1 whitespace-pre-line text-ink-700" dir="auto">{text as string}</p></section>
            ) : null)}
            {skills.length > 0 && <ul className="mt-6 flex flex-wrap gap-2">{skills.map((s, i) => <li key={i} className="rounded-full bg-[#e8f0fe] px-3 py-1.5 text-sm font-semibold text-[#0a66c2]">{s}</li>)}</ul>}
            <div className="mt-6 flex flex-wrap gap-2">
              <a className={btnPrimary} target="_blank" rel="noopener noreferrer" href={v.url && isLinkedIn(v.url) ? v.url : "https://www.linkedin.com/"}>{(v.url ? T.open : T.make)[lang]}</a>
              <button type="button" className={btnSecondary} onClick={() => printCv(v, lang)}>{T.cv[lang]}</button>
              <button type="button" className={btnSecondary} onClick={() => setEditing(true)}>{T.edit[lang]}</button>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
