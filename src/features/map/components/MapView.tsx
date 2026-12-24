"use client";

import { AskConsent } from "@/features/consent/Consent";
import { allows } from "@/lib/consents";
import { useEffect, useMemo, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { th, type HKey } from "@/i18n/copyHub";
import type { Lang } from "@/lib/types";
import { PageTitle } from "@/components/shared";
import { L, type L3 } from "@/features/hub/kit";
import { WILAYAS } from "@/features/assistant/data";
import { CITY_CENTERS } from "../cities";
import { fmtDist, km, snapBox, type Cat, type Place, type PlacesResponse } from "../places";

/** Optional Maps Embed API key. Without it the keyless Google Maps embed is used. */
const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

const CATS: { id: Cat; icon: IconId; color: string; label: HKey }[] = [
  { id: "campus", icon: "cap", color: "#007A78", label: "c.campus" },
  { id: "housing", icon: "home", color: "#E09A2B", label: "c.housing" },
  { id: "food", icon: "heart", color: "#B3261E", label: "c.food" },
  { id: "library", icon: "doc", color: "#2E4549", label: "c.library" },
  { id: "health", icon: "plus", color: "#1B7F4B", label: "c.health" },
];
const catOf = (id: Cat) => CATS.find((c) => c.id === id)!;

const KINDS: Record<string, HKey> = {
  restaurant: "k.restaurant", fast_food: "k.fast_food", cafe: "k.cafe", food_court: "k.restaurant",
  university: "k.university", college: "k.college", library: "k.library", pharmacy: "k.pharmacy",
  hospital: "k.hospital", clinic: "k.clinic", dormitory: "k.dormitory",
};

type Mode = "driving" | "walking" | "transit";
const MODES: { id: Mode; flag: string; emoji: string; label: L3 }[] = [
  { id: "driving", flag: "", emoji: "🚗", label: L("Voiture", "Car", "سيارة") },
  { id: "walking", flag: "w", emoji: "🚶", label: L("À pied", "Walk", "مشياً") },
  { id: "transit", flag: "r", emoji: "🚌", label: L("Transports", "Transit", "نقل عام") },
];

/** Somewhere the map can show or route to. `q` is what Google Maps is given. */
interface Target { label: string; q: string; place?: Place }

/** Places a student arriving in Oran needs first. */
const ESSENTIALS: { emoji: string; label: L3; q: string }[] = [
  { emoji: "✈️", label: L("Aéroport", "Airport", "المطار"), q: "Aéroport d'Oran Ahmed Ben Bella" },
  { emoji: "🎓", label: L("USTO-MB", "USTO-MB", "جامعة USTO"), q: "Université des Sciences et de la Technologie d'Oran Mohamed Boudiaf" },
  { emoji: "🚆", label: L("Gare", "Train station", "محطة القطار"), q: "Gare ferroviaire d'Oran" },
  { emoji: "🏥", label: L("CHU", "University hospital", "المستشفى الجامعي"), q: "CHU d'Oran" },
  { emoji: "🌊", label: L("Front de mer", "Seafront", "واجهة البحر"), q: "Front de mer, Oran" },
];

const T = {
  search: L("Rechercher dans Google Maps", "Search Google Maps", "ابحث في خرائط Google"),
  clearSearch: L("Effacer", "Clear", "مسح"),
  essentials: L("Essentiels à Oran", "Oran essentials", "أهم الأماكن في وهران"),
  all: L("Tout", "All", "الكل"),
  near: L("Autour de toi", "Around you", "من حولك"),
  nearCenter: L("Autour du centre-ville", "Around the city centre", "حول وسط المدينة"),
  none: L("Aucun lieu dans la liste. Valide ta recherche pour chercher dans Google Maps.", "No place in the list. Press search to look on Google Maps.", "لا يوجد مكان في القائمة. اضغط بحث للبحث في خرائط Google."),
  failed: L("La liste des lieux ne charge pas. La carte Google fonctionne quand même.", "The list of places did not load. The Google map still works.", "تعذّر تحميل قائمة الأماكن. خريطة Google تعمل رغم ذلك."),
  more: L("Voir plus", "Show more", "عرض المزيد"),
  back: L("Retour à la liste", "Back to the list", "العودة إلى القائمة"),
  route: L("Itinéraire", "Directions", "المسار"),
  start: L("Démarrer", "Start", "ابدأ"),
  street: L("Street View", "Street View", "التجوّل الافتراضي"),
  share: L("Partager", "Share", "مشاركة"),
  copied: L("Lien copié", "Link copied", "تم نسخ الرابط"),
  noCopy: L("Impossible de partager depuis ce navigateur.", "Sharing is not available in this browser.", "المشاركة غير متاحة في هذا المتصفح."),
  open: L("Ouvrir dans Google Maps", "Open in Google Maps", "فتح في خرائط Google"),
  plan: L("Plan", "Map", "خريطة"),
  satellite: L("Satellite", "Satellite", "قمر صناعي"),
  layer: L("Type de carte", "Map type", "نوع الخريطة"),
  how: L("Mode de trajet", "Travel mode", "وسيلة التنقل"),
  fromYou: L("Départ : ta position", "From: your location", "الانطلاق: موقعك"),
  fromCenter: L("Départ : centre-ville. Touche « Me localiser » pour partir de chez toi.", "From: city centre. Tap “Locate me” to start from where you are.", "الانطلاق: وسط المدينة. اضغط «حدّد موقعي» لتنطلق من مكانك."),
};

const PAGE = 20;
type Loaded = { key: string; places: Place[] | null };

const chip = "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition";
const action = "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-semibold transition";
const soft = `${action} bg-brand-50 text-brand-700 hover:bg-brand-100`;

export function MapView({ lang }: { lang: Lang; city?: string }) {
  const [cityId, setCityId] = useState("oran");
  const [user, setUser] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [cat, setCat] = useState<Cat | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [target, setTarget] = useState<Target | null>(null);
  const [routing, setRouting] = useState(false);
  const [mode, setMode] = useState<Mode>("driving");
  const [satellite, setSatellite] = useState(false);
  /** True right after "Locate me": the map shows the person's own position. */
  const [showMe, setShowMe] = useState(false);

  const w = WILAYAS.find((x) => x.id === cityId);
  const cityName = w ? (lang === "ar" ? w.ar : w.fr) : cityId;
  const origin = user ?? CITY_CENTERS[cityId];
  const originQ = `${origin[0].toFixed(5)},${origin[1].toFixed(5)}`;

  /* The list comes from the app's own places data; the server only receives a snapped area. */
  const b = snapBox({ s: origin[0] - 0.03, w: origin[1] - 0.03, n: origin[0] + 0.03, e: origin[1] + 0.03 });
  const areaKey = `s=${b.s}&w=${b.w}&n=${b.n}&e=${b.e}`;
  useEffect(() => {
    const ctl = new AbortController();
    fetch(`/api/places?${areaKey}`, { signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<PlacesResponse>) : Promise.reject(new Error(`places ${r.status}`))))
      .then((d) => setLoaded({ key: areaKey, places: d.places }))
      .catch(() => { if (!ctl.signal.aborted) setLoaded({ key: areaKey, places: null }); });
    return () => ctl.abort();
  }, [areaKey]);
  const loading = loaded?.key !== areaKey;
  const failed = !loading && loaded?.places === null;

  const nameOf = (p: Place) => p.names[lang] ?? p.name ?? th(lang, KINDS[p.kind]);
  const all = useMemo(() => (loaded?.key === areaKey ? loaded.places ?? [] : []), [loaded, areaKey]);
  const matches = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return all
      .filter((p) => (p.name || p.names[lang]) && (!q || [p.name, p.names.fr, p.names.ar, p.names.en, p.cuisine, p.address, th(lang, KINDS[p.kind])].some((v) => v?.toLocaleLowerCase().includes(q))))
      .map((p) => ({ p, d: km(origin, [p.lat, p.lon]) }))
      .sort((x, y) => x.d - y.d);
  }, [all, query, lang, origin]);
  const list = cat ? matches.filter((x) => x.p.cat === cat) : matches;

  const inCity = (q: string) => (/,\s*(oran|alg)/i.test(q) ? q : `${q}, ${cityName}, Algérie`);
  const show = (t: Target, route = false) => { setTarget(t); setRouting(route); setShowMe(false); setNote(null); };
  const reset = () => { setTarget(null); setRouting(false); };

  const hl = lang;
  const flag = MODES.find((x) => x.id === mode)!.flag;
  const layer = satellite ? "&t=k" : "";
  const viewQ = showMe && user ? originQ : target ? target.q : inCity(cityName);
  const zoom = showMe || target?.place ? 16 : target ? 14 : 12;
  const src = target && routing
    ? KEY
      ? `https://www.google.com/maps/embed/v1/directions?key=${KEY}&origin=${originQ}&destination=${encodeURIComponent(target.q)}&mode=${mode}&language=${hl}${satellite ? "&maptype=satellite" : ""}`
      : `https://maps.google.com/maps?saddr=${originQ}&daddr=${encodeURIComponent(target.q)}${flag ? `&dirflg=${flag}` : ""}&hl=${hl}${layer}&output=embed`
    : KEY
      ? `https://www.google.com/maps/embed/v1/place?key=${KEY}&q=${encodeURIComponent(viewQ)}&zoom=${zoom}&language=${hl}${satellite ? "&maptype=satellite" : ""}`
      : `https://maps.google.com/maps?q=${encodeURIComponent(viewQ)}&z=${zoom}&hl=${hl}${layer}&output=embed`;

  const dirUrl = (t: Target) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(t.q)}&travelmode=${mode}`;
  const placeUrl = (t: Target) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.q)}`;

  /** The position goes to Google with the map, so the consent comes before the browser is even asked. */
  const [askPlace, setAskPlace] = useState(false);
  const locate = () => {
    if (!allows("location")) { setAskPlace(true); return; }
    setAskPlace(false);
    if (!navigator.geolocation) { setNote(th(lang, "map.unavailable")); return; }
    setNote(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const at: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUser(at);
        setCityId(Object.keys(CITY_CENTERS).reduce((best, id) => (km(at, CITY_CENTERS[id]) < km(at, CITY_CENTERS[best]) ? id : best)));
        setShowMe(!routing);
      },
      (err) => { setLocating(false); setNote(th(lang, err.code === err.PERMISSION_DENIED ? "map.denied" : "map.unavailable")); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const share = async (t: Target) => {
    const url = placeUrl(t);
    try {
      if (navigator.share) { await navigator.share({ title: t.label, url }); return; }
      await navigator.clipboard.writeText(url);
      setNote(T.copied[lang]);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote(T.noCopy[lang]);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) show({ label: q, q: inCity(q) });
  };

  const p = target?.place;

  return (
    <div className="space-y-4">
      <PageTitle title={th(lang, "map.title")} sub={th(lang, "map.sub")} />

      <section className="grid overflow-clip rounded-[28px] border border-ink-100 bg-white shadow-e2 lg:h-[max(600px,calc(100dvh-240px))] lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Map */}
        <div className="relative h-[52dvh] min-h-[340px] bg-ink-50 lg:order-2 lg:h-auto lg:min-h-0">
          <iframe key={src} title={th(lang, "map.mapLabel")} src={src} referrerPolicy="no-referrer-when-downgrade" allowFullScreen
            className="absolute inset-0 size-full border-0" />
          <div role="group" aria-label={T.layer[lang]} className="absolute end-3 top-3 inline-flex rounded-full bg-white p-1 shadow-e3">
            {[false, true].map((v) => (
              <button key={String(v)} type="button" aria-pressed={satellite === v} onClick={() => setSatellite(v)}
                className={`min-h-9 rounded-full px-3 text-xs font-bold ${satellite === v ? "bg-brand-700 text-white" : "text-ink-700"}`}>
                {(v ? T.satellite : T.plan)[lang]}
              </button>
            ))}
          </div>
          <button type="button" onClick={locate} disabled={locating}
            className="absolute bottom-7 start-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#1366d6] shadow-e3 hover:bg-[#e8f0fe] disabled:opacity-70">
            <Icon name="pin" size={18} />{th(lang, locating ? "map.locating" : "map.locate")}
          </button>
        </div>

        {/* Panel */}
        <div className="flex min-h-0 min-w-0 flex-col lg:order-1 lg:border-e lg:border-ink-100">
          <div className="space-y-3 border-b border-ink-100 p-4">
            <form onSubmit={submit} role="search" className="flex items-center gap-1 rounded-full border border-ink-100 bg-white p-1 shadow-e2 focus-within:border-brand-500">
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); if (target) reset(); }}
                aria-label={T.search[lang]} placeholder={T.search[lang]}
                className="h-11 min-w-0 flex-1 bg-transparent px-3 text-ink-900 outline-none placeholder:text-ink-500" />
              <button type="submit" aria-label={T.search[lang]} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-700 text-white hover:brightness-110">
                <Icon name="send" size={18} />
              </button>
            </form>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
              <Icon name="pin" size={18} className="text-brand-700" />
              <span className="sr-only">{th(lang, "map.city")}</span>
              <select value={cityId} onChange={(e) => { setCityId(e.target.value); setUser(null); setShowMe(false); reset(); }}
                className="h-10 min-w-0 flex-1 rounded-xl border border-ink-100 bg-ink-50 px-3 font-semibold">
                {WILAYAS.map((x) => <option key={x.id} value={x.id}>{lang === "ar" ? x.ar : x.fr}</option>)}
              </select>
            </label>
            {!target && (
              <div role="group" aria-label={th(lang, "map.filters")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                <button type="button" aria-pressed={cat === null} onClick={() => { setCat(null); setLimit(PAGE); }}
                  className={`${chip} ${cat === null ? "border-transparent bg-ink-900 text-white" : "border-ink-100 bg-white text-ink-700 hover:border-ink-300"}`}>{T.all[lang]}</button>
                {CATS.map((c) => (
                  <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setLimit(PAGE); }}
                    className={`${chip} ${cat === c.id ? "border-transparent text-white" : "border-ink-100 bg-white text-ink-700 hover:border-ink-300"}`}
                    style={cat === c.id ? { background: c.color } : undefined}>
                    <Icon name={c.icon} size={16} />{th(lang, c.label)}
                  </button>
                ))}
              </div>
            )}
          </div>

        {askPlace && <AskConsent lang={lang} purpose="location" className="relative m-4" onAnswer={(yes) => { setAskPlace(false); if (yes) locate(); }} />}
          {note && <p role="status" className="m-4 mb-0 rounded-2xl bg-sun-50 px-4 py-3 text-sm">{note}</p>}

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {target ? (
              <div className="space-y-4">
                <button type="button" onClick={reset} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-700">
                  <Icon name="back" size={18} />{T.back[lang]}
                </button>
                <div>
                  {p && <p className="text-xs font-bold uppercase tracking-wide" style={{ color: catOf(p.cat).color }}>{[th(lang, KINDS[p.kind]), p.cuisine].filter(Boolean).join(" · ")}</p>}
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight" dir="auto">{target.label}</h2>
                  {p && <p className="mt-1 text-sm font-semibold text-ink-500" dir="ltr">{fmtDist(km(origin, [p.lat, p.lon]))}</p>}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => { setRouting(true); setShowMe(false); }} aria-pressed={routing}
                    className={`${action} ${routing ? "bg-brand-700 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"}`}>
                    <Icon name="path" size={20} />{T.route[lang]}
                  </button>
                  <a className={soft} target="_blank" rel="noopener noreferrer" href={`${dirUrl(target)}&dir_action=navigate`}>
                    <Icon name="send" size={20} />{T.start[lang]}
                  </a>
                  <a className={soft} target="_blank" rel="noopener noreferrer"
                    href={p ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat},${p.lon}` : placeUrl(target)}>
                    <Icon name={p ? "eye" : "globe"} size={20} />{p ? T.street[lang] : "Google Maps"}
                  </a>
                  <button type="button" className={soft} onClick={() => void share(target)}>
                    <Icon name="people" size={20} />{T.share[lang]}
                  </button>
                </div>
                {routing && (
                  <div className="space-y-2">
                    <div role="group" aria-label={T.how[lang]} className="grid grid-cols-3 gap-1 rounded-2xl bg-ink-50 p-1">
                      {MODES.map((x) => (
                        <button key={x.id} type="button" aria-pressed={mode === x.id} onClick={() => setMode(x.id)}
                          className={`min-h-11 rounded-xl text-sm font-semibold ${mode === x.id ? "bg-white text-brand-700 shadow-e2" : "text-ink-700"}`}>
                          <span aria-hidden="true">{x.emoji} </span>{x.label[lang]}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-ink-500">{(user ? T.fromYou : T.fromCenter)[lang]}</p>
                  </div>
                )}
                {p && (p.address || p.hours || p.phone || p.website) && (
                  <dl className="divide-y divide-ink-100 rounded-2xl border border-ink-100 text-sm">
                    {p.address && <div className="flex gap-3 p-3"><dt><Icon name="pin" size={18} className="text-brand-700" /><span className="sr-only">{th(lang, "map.address")}</span></dt><dd className="min-w-0 break-words" dir="auto">{p.address}</dd></div>}
                    {p.hours && <div className="flex gap-3 p-3"><dt><Icon name="clock" size={18} className="text-brand-700" /><span className="sr-only">{th(lang, "map.hours")}</span></dt><dd className="min-w-0 break-words" dir="ltr">{p.hours}</dd></div>}
                    {p.phone && <div className="flex gap-3 p-3"><dt><Icon name="chat" size={18} className="text-brand-700" /><span className="sr-only">{th(lang, "map.call")}</span></dt><dd><a className="font-semibold text-brand-700" dir="ltr" href={`tel:${p.phone.split(";")[0].replace(/[^+\d]/g, "")}`}>{p.phone.split(";")[0]}</a></dd></div>}
                    {p.website && <div className="flex gap-3 p-3"><dt><Icon name="globe" size={18} className="text-brand-700" /></dt><dd><a className="font-semibold text-brand-700" target="_blank" rel="noopener noreferrer" href={p.website}>{th(lang, "map.website")}</a></dd></div>}
                  </dl>
                )}
                <a href={routing ? dirUrl(target) : placeUrl(target)} target="_blank" rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-700">
                  <Icon name="map" size={18} />{T.open[lang]}
                </a>
              </div>
            ) : (
              <div className="space-y-5">
                {cityId === "oran" && !query && (
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wide text-ink-500">{T.essentials[lang]}</h2>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {ESSENTIALS.map((x) => (
                        <li key={x.q}>
                          <button type="button" onClick={() => show({ label: x.label[lang], q: `${x.q}, Algérie` }, true)}
                            className={`${chip} border-ink-100 bg-white text-ink-700 hover:border-brand-500`}>
                            <span aria-hidden="true">{x.emoji}</span>{x.label[lang]}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-ink-500">{(user ? T.near : T.nearCenter)[lang]}</h2>
                  {loading ? (
                    <ul aria-busy="true" className="mt-2 space-y-2">{[0, 1, 2, 3].map((i) => <li key={i} className="h-16 animate-pulse rounded-2xl bg-ink-50" />)}</ul>
                  ) : failed || list.length === 0 ? (
                    <p role="status" className="mt-2 rounded-2xl bg-ink-50 p-4 text-sm text-ink-700">{(failed ? T.failed : T.none)[lang]}</p>
                  ) : (
                    <ul className="mt-1 divide-y divide-ink-100">
                      {list.slice(0, limit).map(({ p: x, d }) => {
                        const c = catOf(x.cat);
                        return (
                          <li key={x.id}>
                            <button type="button" onClick={() => show({ label: nameOf(x), q: `${x.lat},${x.lon}`, place: x })}
                              className="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-start transition hover:bg-ink-50">
                              <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-white" style={{ background: c.color }}><Icon name={c.icon} size={20} /></span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold" dir="auto">{nameOf(x)}</span>
                                <span className="block truncate text-xs text-ink-500">{[th(lang, KINDS[x.kind]), x.cuisine, x.address].filter(Boolean).join(" · ")}</span>
                              </span>
                              <span className="shrink-0 text-xs font-bold text-brand-700" dir="ltr">{fmtDist(d)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {list.length > limit && (
                    <button type="button" onClick={() => setLimit((n) => n + PAGE)}
                      className="mt-2 min-h-11 w-full rounded-2xl border border-ink-100 text-sm font-semibold text-brand-700 hover:bg-ink-50">{T.more[lang]}</button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
