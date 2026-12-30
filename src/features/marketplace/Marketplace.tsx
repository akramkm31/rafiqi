"use client";

import { deviceState, readSaved, record, SAVED_KEY, STATE_EVENT } from "@/features/student/sync";
import { writeKept } from "@/lib/keep";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { btnSecondary } from "@/components/ui";
import { L, type L3 } from "@/features/hub/kit";
import { DemoBadge } from "@/components/shared";
import type { Lang } from "@/lib/types";
import { ItemAction, RequestsView } from "./Actions";
import { LinkedInView, ProAccountView, loadListings } from "./Accounts";
import { CITIES, ITEMS, isSample, hasPhoto, photoUrl, type City, type Group, type Item, type Kind } from "./data";

/** The three doors of the Activités page. */
const GROUPS: { id: Group; emoji: string; label: L3; sub: L3; bg: string }[] = [
  { id: "atelier", emoji: "🎤", label: L("Ateliers", "Workshops", "الورشات"), sub: L("Développement personnel", "Self-development", "تطوير الذات"), bg: "from-[#fef3c7] to-[#fde68a]" },
  { id: "sport", emoji: "⚽", label: L("Sport", "Sport", "الرياضة"), sub: L("Tournois à l'université", "University tournaments", "دورات في الجامعة"), bg: "from-[#dcfce7] to-[#bbf7d0]" },
  { id: "culturel", emoji: "🎭", label: L("Culturel", "Cultural", "الثقافية"), sub: L("Culture, cuisine, traditions", "Culture, food, traditions", "ثقافة، طبخ، تقاليد"), bg: "from-[#fce7f3] to-[#fbcfe8]" },
];
const groupCard = "flex h-full w-full flex-col items-center gap-2 rounded-3xl border-2 bg-white p-3 text-center shadow-e1 transition hover:-translate-y-0.5 sm:p-4";

function GroupFace({ lang, g }: { lang: Lang; g: (typeof GROUPS)[number] }) {
  return (
    <>
      <span aria-hidden="true" className={`grid size-14 place-items-center rounded-2xl bg-linear-to-br text-3xl sm:size-16 ${g.bg}`}>{g.emoji}</span>
      <span className="font-display text-base font-semibold leading-tight sm:text-lg">{g.label[lang]}</span>
      <span className="text-xs text-ink-500 sm:text-sm">{g.sub[lang]}</span>
    </>
  );
}

/** The three categories as links, for pages outside this catalog. */
export function ActivityGroups({ lang }: { lang: Lang }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:gap-3">
      {GROUPS.map((g) => <li key={g.id}><a href={`#loisirs/${g.id}`} className={`${groupCard} border-ink-100 hover:border-brand-500`}><GroupFace lang={lang} g={g} /></a></li>)}
    </ul>
  );
}

/** Each category is its own page: page id (URL hash) → category. */
const SECTIONS: Record<string, Kind> = {
  marketplace: "market", restaurants: "food", emploi: "job", "bons-plans": "offer", loisirs: "activity", evenements: "culture",
};

const KINDS: { id: Kind; emoji: string; label: L3; sub: L3; cta: L3; bg: string }[] = [
  { id: "market", emoji: "🛍️", label: L("Marketplace", "Marketplace", "السوق"), sub: L("Achète et vends entre étudiants.", "Buy and sell between students.", "بيع وشراء بين الطلبة."), cta: L("Devenir vendeur", "Become a seller", "كن بائعاً"), bg: "from-[#dbeafe] to-[#bfdbfe]" },
  { id: "food", emoji: "🍽️", label: L("Restaurants", "Restaurants", "المطاعم"), sub: L("Restaurants et cafés avec remise étudiante.", "Restaurants and cafés with a student discount.", "مطاعم ومقاهٍ بتخفيض للطلبة."), cta: L("Inscrire mon restaurant", "Register my restaurant", "سجّل مطعمي"), bg: "from-[#ffedd5] to-[#fed7aa]" },
  { id: "offer", emoji: "🏷️", label: L("Offres", "Offers", "العروض"), sub: L("Remises sur les services du quotidien.", "Discounts on everyday services.", "تخفيضات على الخدمات اليومية."), cta: L("Inscrire mon commerce", "Register my shop", "سجّل متجري"), bg: "from-[#dcfce7] to-[#bbf7d0]" },
  { id: "job", emoji: "💼", label: L("Offres d'emploi", "Jobs", "عروض العمل"), sub: L("Jobs étudiants et stages.", "Student jobs and internships.", "وظائف طلابية وتربصات."), cta: L("Publier une offre d'emploi", "Post a job", "انشر عرض عمل"), bg: "from-[#e0f2fe] to-[#bae6fd]" },
  { id: "activity", emoji: "🎯", label: L("Activités", "Activities", "الأنشطة"), sub: L("Sport, sorties et rencontres.", "Sport, outings and meetups.", "رياضة وخرجات ولقاءات."), cta: L("Inscrire mon club", "Register my club", "سجّل نادِيّ"), bg: "from-[#ede9fe] to-[#ddd6fe]" },
  { id: "culture", emoji: "🎭", label: L("Culture", "Culture", "الثقافة"), sub: L("Concerts, visites et événements.", "Concerts, tours and events.", "حفلات وجولات وفعاليات."), cta: L("Publier un événement", "Post an event", "انشر فعالية"), bg: "from-[#fce7f3] to-[#fbcfe8]" },
];

const T = {
  search: L("Pizza, laptop, randonnée…", "Pizza, laptop, hike…", "بيتزا، حاسوب، خرجة…"),
  searchLabel: L("Rechercher", "Search", "بحث"),
  allCities: L("Toutes les villes", "All cities", "كل المدن"),
  city: L("Ville", "City", "المدينة"),
  saved: L("Favoris", "Saved", "المفضلة"),
  save: L("Ajouter aux favoris", "Save", "أضف إلى المفضلة"),
  unsave: L("Retirer des favoris", "Remove from saved", "إزالة من المفضلة"),
  free: L("Gratuit", "Free", "مجاناً"),
  da: L("DA", "DA", "دج"),
  left: L("places restantes", "places left", "أماكن متبقية"),
  none: L("Rien ne correspond. Essaie une autre recherche.", "Nothing matches. Try another search.", "لا توجد نتائج. جرّب بحثاً آخر."),
  close: L("Fermer", "Close", "إغلاق"),
  see: L("Voir tout", "See all", "عرض الكل"),
  requests: L("Mes demandes", "My requests", "طلباتي"),
  everything: L("Tout pour ta vie étudiante", "Everything for student life", "كل ما تحتاجه في حياتك الجامعية"),
  linkedin: L("Mon profil LinkedIn", "My LinkedIn profile", "ملفي على لينكدإن"),
  sampleTitle: L("Annonces d'exemple", "Sample listings", "إعلانات تجريبية"),
  sampleText: L("Les annonces marquées « Exemple » montrent à quoi ressemblera la page. Ces commerces n'ont rien publié ici et ne reçoivent pas ta demande.", "Listings marked “Sample” show what this page will look like. Those businesses have not posted here and do not receive your request.", "الإعلانات الموسومة «مثال» توضّح شكل الصفحة مستقبلاً. لم تنشر هذه المحلات شيئاً هنا ولا يصلها طلبك."),
  realOffers: L("Voir les offres vérifiées par l'équipe", "See offers checked by the team", "عرض العروض التي تحقق منها الفريق"),
  everywhere: L("Chercher dans toutes les villes", "Search all cities", "ابحث في كل المدن"),
  signup: L("Créer un compte pro", "Create a business account", "إنشاء حساب مهني"),
};

function useSaved() {
  const [saved, setSaved] = useState(readSaved);
  // The server's list may arrive after this page opened (features/student/sync.ts).
  useEffect(() => {
    const again = () => setSaved(readSaved());
    window.addEventListener(STATE_EVENT, again);
    return () => window.removeEventListener(STATE_EVENT, again);
  }, []);
  const toggle = (id: string) => {
    const cur = readSaved(), next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    writeKept(SAVED_KEY, JSON.stringify(next));
    record(deviceState(undefined, undefined, cur), deviceState());
    setSaved(next);
  };
  return { saved, toggle };
}

/** Listing photo; the emoji stays behind it and shows if the photo cannot load. */
function Photo({ it, className, width }: { it: Item; className: string; width: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className={`relative grid place-items-center overflow-hidden bg-linear-to-br text-5xl ${kindOf(it.kind).bg} ${className}`}>
      {it.emoji}
      {!failed && hasPhoto(it.id) && (
        // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed by the image CDN
        <img src={photoUrl(it.id, width)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-105" />
      )}
    </span>
  );
}

const money = (lang: Lang, n: number) => (n === 0 ? T.free[lang] : `${n.toLocaleString("fr-FR")} ${T.da[lang]}`);
const kindOf = (k: Kind) => KINDS.find((x) => x.id === k)!;

function ItemCard({ it, lang, open, fav, toggle }: { it: Item; lang: Lang; open: () => void; fav: boolean; toggle: () => void }) {
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-e1 transition hover:-translate-y-0.5 hover:shadow-e2">
      <Photo it={it} width={640} className="h-40" />
      {it.off && <span className="absolute start-3 top-3 z-10 rounded-full bg-danger-600 px-2.5 py-1 text-xs font-bold text-white" dir="ltr">-{it.off}%</span>}
      <button type="button" onClick={toggle} aria-pressed={fav} aria-label={(fav ? T.unsave : T.save)[lang]}
        className={`absolute end-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white shadow-e2 ${fav ? "text-danger-600 [&_path]:fill-current" : "text-ink-700"}`}>
        <Icon name="heart" size={20} />
      </button>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs font-semibold text-ink-500">{it.by} · {CITIES.find((c) => c.id === it.city)!.name[lang]}{isSample(it) && <span className="ms-2 inline-block"><DemoBadge lang={lang} /></span>}</p>
        <h3 className="font-display text-lg font-semibold leading-snug">
          <button type="button" onClick={open} className="text-start after:absolute after:inset-0">{it.title[lang]}</button>
        </h3>
        <p className="text-sm text-ink-700">{it.meta[lang]}</p>
        <div className="mt-auto flex flex-wrap items-baseline gap-2 pt-2">
          {it.price !== undefined && <span className="font-display text-lg font-semibold text-brand-700">{money(lang, it.price)}</span>}
          {it.was && <s className="text-sm text-ink-500">{money(lang, it.was)}</s>}
          {it.left && <span className="ms-auto rounded-full bg-sun-50 px-2.5 py-1 text-xs font-semibold">{it.left} {T.left[lang]}</span>}
        </div>
      </div>
    </li>
  );
}

function Details({ it, lang, onClose, fav, toggle }: { it: Item | null; lang: Lang; onClose: () => void; fav: boolean; toggle: () => void }) {
  return (
    <Modal open={!!it} onClose={onClose} label={it?.title[lang] ?? ""} variant="drawer">
      {it && (
        <div className="space-y-4 p-5">
          <Photo key={it.id} it={it} width={800} className="h-52 rounded-3xl" />
          <div>
            <p className="text-sm font-semibold text-ink-500">{it.by} · {CITIES.find((c) => c.id === it.city)!.name[lang]}{isSample(it) && <span className="ms-2 inline-block"><DemoBadge lang={lang} /></span>}</p>
            <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">{it.title[lang]}</h2>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            {it.price !== undefined && <span className="font-display text-2xl font-semibold text-brand-700">{money(lang, it.price)}</span>}
            {it.was && <s className="text-ink-500">{money(lang, it.was)}</s>}
            {it.off && <span className="rounded-full bg-danger-600 px-2.5 py-1 text-sm font-bold text-white" dir="ltr">-{it.off}%</span>}
          </div>
          <p className="whitespace-pre-line text-ink-700" dir="auto">{it.desc[lang]}</p>
          <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="clock" size={18} />{it.meta[lang]}</p>
          {it.left && <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="people" size={18} />{it.left} {T.left[lang]}</p>}
          <div className="flex flex-col gap-2 pt-2">
            <ItemAction key={it.id} it={it} lang={lang} />
            <button type="button" className={btnSecondary} onClick={toggle} aria-pressed={fav}>
              <Icon name={fav ? "check" : "heart"} size={18} />{(fav ? T.unsave : T.save)[lang]}
            </button>
            <button type="button" className={btnSecondary} onClick={onClose}>{T.close[lang]}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function MarketplaceView({ lang, page, sub }: { lang: Lang; page: string; sub?: string }) {
  if (page === "mes-demandes") return <RequestsView lang={lang} />;
  if (page === "linkedin") return <LinkedInView lang={lang} />;
  if (page === "compte-pro") return <ProAccountView key={sub} lang={lang} initial={sub} />;
  return <Catalog key={`${page}/${sub ?? ""}`} lang={lang} kind={SECTIONS[page] ?? "market"} sub={sub} />;
}

function Catalog({ lang, kind, sub }: { lang: Lang; kind: Kind; sub?: string }) {
  const [group, setGroup] = useState<Group | null>(() => GROUPS.find((g) => g.id === sub)?.id ?? null);
  const [onlySaved, setOnlySaved] = useState(false);
  const section = kindOf(kind);
  const [all] = useState(() => [...loadListings(), ...ITEMS]);
  const [city, setCity] = useState<City | "all">("oran");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const { saved, toggle } = useSaved();

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return all.filter((it) =>
      it.kind === kind && (!group || it.group === group) && (!onlySaved || saved.includes(it.id)) &&
      (city === "all" || it.city === city) &&
      (!q || [it.by, ...Object.values(it.title), ...Object.values(it.desc)].some((v) => v.toLocaleLowerCase().includes(q))));
  }, [all, kind, group, onlySaved, city, query, saved]);
  const open = all.find((x) => x.id === openId) ?? null;

  return (
    <div className="space-y-5">
      <header className="rounded-[28px] bg-linear-to-br from-[#015a61] to-[#017a76] p-6 text-white shadow-e3 sm:p-8">
        <h1 className="font-display text-3xl font-semibold"><span aria-hidden="true">{section.emoji} </span>{section.label[lang]}</h1>
        <p className="mt-1 text-brand-100">{section.sub[lang]}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`#compte-pro/${kind}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sun-500 px-4 text-sm font-semibold text-ink-900"><Icon name="plus" size={18} />{section.cta[lang]}</a>
          {kind === "job" && <a href="#linkedin" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold"><Icon name="user" size={18} />{T.linkedin[lang]}</a>}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={T.searchLabel[lang]} placeholder={T.search[lang]}
            className="h-12 min-w-0 rounded-2xl bg-white px-4 text-ink-900 placeholder:text-ink-500 sm:flex-1" />
          <select value={city} onChange={(e) => setCity(e.target.value as City | "all")} aria-label={T.city[lang]}
            className="h-12 rounded-2xl bg-white px-4 font-semibold text-ink-900">
            <option value="all">{T.allCities[lang]}</option>
            {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}
          </select>
        </div>
      </header>

      {all.some((it) => it.kind === kind && isSample(it)) && (
        <div role="note" className="rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm">
          <p><strong>{T.sampleTitle[lang]}.</strong> {T.sampleText[lang]}</p>
          <a href="#offres" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-4">{T.realOffers[lang]}</a>
        </div>
      )}

      {kind === "activity" && (
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {GROUPS.map((g) => (
            <li key={g.id}>
              <button type="button" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}
                className={`${groupCard} ${group === g.id ? "border-brand-500 bg-brand-50" : "border-ink-100 hover:border-brand-500"}`}>
                <GroupFace lang={lang} g={g} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" aria-pressed={onlySaved} onClick={() => setOnlySaved((v) => !v)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${onlySaved ? "border-transparent bg-ink-900 text-white" : "border-ink-100 bg-white text-ink-700 hover:border-ink-300"}`}>
        <span aria-hidden="true">❤️</span>{T.saved[lang]}
      </button>

      {list.length === 0 ? (
        <div role="status" className="space-y-3 rounded-3xl bg-white p-6 text-center text-ink-700 shadow-e1">
          <p>{T.none[lang]}</p>
          {city !== "all" && <button type="button" className={btnSecondary} onClick={() => setCity("all")}>{T.everywhere[lang]}</button>}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((it) => <ItemCard key={it.id} it={it} lang={lang} open={() => setOpenId(it.id)} fav={saved.includes(it.id)} toggle={() => toggle(it.id)} />)}
        </ul>
      )}

      <Details it={open} lang={lang} onClose={() => setOpenId(null)} fav={!!open && saved.includes(open.id)} toggle={() => open && toggle(open.id)} />
    </div>
  );
}

const PAGE_IDS = Object.keys(SECTIONS);

/** Everything, on the accueil: one tile per page, then a separate section for each category. */
export function MarketplaceTeaser({ lang }: { lang: Lang }) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="market-all">
        <h2 id="market-all" className="mb-2 px-1 font-display text-xl font-semibold">{T.everything[lang]}</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {[
            ...PAGE_IDS.map((id) => { const { emoji, label, bg } = kindOf(SECTIONS[id]); return { id, emoji, label, bg }; }),
            { id: "linkedin", emoji: "👤", label: T.linkedin, bg: "from-[#e8f0fe] to-[#cfe0fc]" },
            { id: "compte-pro", emoji: "➕", label: T.signup, bg: "from-[#fef3c7] to-[#fde68a]" },
            { id: "mes-demandes", emoji: "📋", label: T.requests, bg: "from-[#ccfbf1] to-[#99f6e4]" },
          ].map((x) => (
            <li key={x.id}>
              <a href={`#${x.id}`} className="flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-ink-100 bg-white p-3 text-center text-sm font-semibold leading-tight shadow-e1 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-e2">
                <span aria-hidden="true" className={`grid size-12 place-items-center rounded-2xl bg-linear-to-br text-2xl ${x.bg}`}>{x.emoji}</span>
                {x.label[lang]}
              </a>
            </li>
          ))}
        </ul>
      </section>
      {PAGE_IDS.map((id) => {
        const k = kindOf(SECTIONS[id]);
        return (
          <section key={id} aria-labelledby={`home-${id}`}>
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <h2 id={`home-${id}`} className="font-display text-xl font-semibold"><span aria-hidden="true">{k.emoji} </span>{k.label[lang]}</h2>
              <a href={`#${id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline-offset-4 hover:underline">{T.see[lang]}</a>
            </div>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {ITEMS.filter((x) => x.kind === k.id).sort((a, b) => Number(b.city === "oran") - Number(a.city === "oran")).slice(0, 4).map((it) => (
                <li key={it.id}>
                  <a href={`#${id}`} className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-e1 transition hover:-translate-y-0.5 hover:shadow-e2">
                    <Photo it={it} width={480} className="h-28" />
                    {it.off && <span className="absolute start-2 top-2 z-10 rounded-full bg-danger-600 px-2 py-0.5 text-xs font-bold text-white" dir="ltr">-{it.off}%</span>}
                    <span className="flex flex-1 flex-col gap-1 p-3">
                      <span><DemoBadge lang={lang} /></span>
                      <span className="text-sm font-semibold leading-snug">{it.title[lang]}</span>
                      {it.price !== undefined && <span className="mt-auto font-display font-semibold text-brand-700">{money(lang, it.price)}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
