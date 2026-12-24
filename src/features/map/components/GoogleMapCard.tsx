"use client";

import { AskConsent } from "@/features/consent/Consent";
import { allows } from "@/lib/consents";
import { useEffect, useMemo, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { th, type HKey } from "@/i18n/copyHub";
import { tc } from "@/i18n/copyCare";
import type { Lang } from "@/lib/types";
import { L, type L3 } from "@/features/hub/kit";
import { WILAYAS } from "@/features/assistant/data";
import { CITY_CENTERS } from "../cities";
import { fmtDist, km, snapBox, type Cat, type Place, type PlacesResponse } from "../places";

/** Optional Maps Embed API key. Without it the keyless Google Maps embed is used. */
const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

const CATS: { id: Cat; icon: IconId; color: string; label: HKey; q: L3 }[] = [
  { id: "campus", icon: "cap", color: "#007A78", label: "c.campus", q: L("université", "university", "جامعة") },
  { id: "housing", icon: "home", color: "#E09A2B", label: "c.housing", q: L("résidence universitaire", "student residence", "إقامة جامعية") },
  { id: "food", icon: "heart", color: "#B3261E", label: "c.food", q: L("restaurant", "restaurant", "مطعم") },
  { id: "library", icon: "doc", color: "#2E4549", label: "c.library", q: L("bibliothèque", "library", "مكتبة") },
  { id: "health", icon: "plus", color: "#1B7F4B", label: "c.health", q: L("pharmacie", "pharmacy", "صيدلية") },
];

type Mode = "walking" | "transit" | "driving";
const MODES: { id: Mode; flag: string; label: L3; icon: IconId }[] = [
  { id: "walking", flag: "w", label: L("À pied", "Walk", "مشياً"), icon: "access" },
  { id: "transit", flag: "r", label: L("Transports", "Transit", "نقل عام"), icon: "path" },
  { id: "driving", flag: "", label: L("Voiture", "Car", "سيارة"), icon: "map" },
];

const T = {
  go: L("Y aller", "Go", "اذهب"),
  from: L("Départ", "From", "الانطلاق"),
  center: L("Centre-ville", "City centre", "وسط المدينة"),
  near: L("À proximité", "Nearby", "بالقرب منك"),
  route: L("Itinéraire", "Route", "المسار"),
  open: L("Ouvrir dans Google Maps", "Open in Google Maps", "فتح في خرائط Google"),
  clear: L("Effacer l'itinéraire", "Clear route", "مسح المسار"),
  to: L("Vers", "To", "إلى"),
  none: L("Aucun lieu trouvé ici pour l'instant.", "No place found here yet.", "لا توجد أماكن هنا حالياً."),
  loading: L("Recherche des lieux…", "Finding places…", "جارٍ البحث عن الأماكن…"),
  ph: L("Ex. : Université d'Alger 1, cité U Ben Aknoun…", "E.g. University of Algiers 1, Ben Aknoun residence…", "مثال: جامعة الجزائر 1، الإقامة الجامعية بن عكنون…"),
};

interface Dest { label: string; q: string }

const USTO: Dest = { label: "USTO-MB", q: "Université des Sciences et de la Technologie d'Oran Mohamed Boudiaf, Oran, Algérie" };

/** Opens the card on one kind of place, with the route already drawn: to the nearest `cat`, or to `query` when there is no category for it. */
export interface MapPreset {
  title: string; query: L3; cat?: Cat;
  mode?: Mode;
  /** Narrows the category to these OpenStreetMap kinds (a language school is tagged as campus too). */
  kinds?: string[];
}

export function GoogleMapCard({ lang, preset }: { lang: Lang; city?: string; preset?: MapPreset }) {
  // Rafiqi is focused on Oran; another city can still be picked, or found with "Locate me".
  const [cityId, setCityId] = useState("oran");
  const [cat, setCat] = useState<Cat>(preset?.cat ?? "campus");
  const [mode, setMode] = useState<Mode>(preset?.mode ?? "walking");
  const [query, setQuery] = useState("");
  const [picked, setDest] = useState<Dest | null>(null);
  const [user, setUser] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  /** True right after "Locate me": the map shows the person's own position. */
  const [showMe, setShowMe] = useState(false);
  const [note, setNote] = useState<HKey | null>(null);
  const [places, setPlaces] = useState<Place[] | null>(null);

  const w = WILAYAS.find((x) => x.id === cityId);
  const cityName = w ? (lang === "ar" ? w.ar : w.fr) : cityId;
  const center = CITY_CENTERS[cityId];
  const origin = user ?? center;
  const originQ = `${origin[0].toFixed(5)},${origin[1].toFixed(5)}`;
  const c = CATS.find((x) => x.id === cat)!;

  /* Nearby places from the app's own data (server-side, snapped area), to pick a destination in one tap. */
  useEffect(() => {
    const ctl = new AbortController();
    const [lat, lon] = origin;
    const b = snapBox({ s: lat - 0.03, w: lon - 0.03, n: lat + 0.03, e: lon + 0.03 });
    fetch(`/api/places?s=${b.s}&w=${b.w}&n=${b.n}&e=${b.e}`, { signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<PlacesResponse>) : Promise.reject(new Error(`places ${r.status}`))))
      .then((d) => setPlaces(d.places))
      .catch(() => { if (!ctl.signal.aborted) setPlaces([]); });
    return () => ctl.abort();
  }, [origin]);

  const kinds = preset?.kinds;
  const nearby = useMemo(
    () => (places ?? []).filter((p) => p.cat === cat && (!kinds || kinds.includes(p.kind)) && (p.name || p.names[lang]))
      .map((p) => ({ p, d: km(origin, [p.lat, p.lon]) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 6),
    [places, cat, origin, lang, kinds],
  );

  const nearest = preset?.cat ? nearby[0] : undefined;
  const dest: Dest | null = picked ?? (!preset || (preset.cat && places === null) ? null
    : nearest ? { label: nearest.p.names[lang] ?? nearest.p.name ?? preset.title, q: `${nearest.p.lat},${nearest.p.lon}` }
    : { label: preset.query[lang], q: `${preset.query[lang]}, ${cityName}, Algérie` });

  const hl = lang === "ar" ? "ar" : lang;
  const m = MODES.find((x) => x.id === mode)!;
  const src = dest
    ? KEY
      ? `https://www.google.com/maps/embed/v1/directions?key=${KEY}&origin=${originQ}&destination=${encodeURIComponent(dest.q)}&mode=${mode}&language=${hl}`
      : `https://maps.google.com/maps?saddr=${originQ}&daddr=${encodeURIComponent(dest.q)}${m.flag ? `&dirflg=${m.flag}` : ""}&hl=${hl}&output=embed`
    : KEY
      ? `https://www.google.com/maps/embed/v1/search?key=${KEY}&q=${showMe && user ? originQ : encodeURIComponent(`${c.q[lang]} ${cityName}`)}&center=${origin[0]},${origin[1]}&zoom=14&language=${hl}`
      : `https://maps.google.com/maps?q=${showMe && user ? originQ : encodeURIComponent(`${c.q[lang]}, ${cityName}, Algérie`)}&ll=${originQ}&z=14&hl=${hl}&output=embed`;

  const openUrl = dest
    ? `https://www.google.com/maps/dir/?api=1&origin=${originQ}&destination=${encodeURIComponent(dest.q)}&travelmode=${mode}`
    : `https://www.google.com/maps/search/?api=1&query=${showMe && user ? originQ : encodeURIComponent(`${c.q[lang]}, ${cityName}`)}`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setDest({ label: q, q: /,\s*alg/i.test(q) ? q : `${q}, ${cityName}, Algérie` });
  };

  /** The position goes to Google with the map, so the consent comes before the browser is even asked. */
  const [askPlace, setAskPlace] = useState(false);
  const locate = () => {
    if (!allows("location")) { setAskPlace(true); return; }
    setAskPlace(false);
    if (!navigator.geolocation) { setNote("map.unavailable"); return; }
    setNote(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating(false); const at: [number, number] = [pos.coords.latitude, pos.coords.longitude]; setUser(at); setCityId(Object.keys(CITY_CENTERS).reduce((best, id) => (km(at, CITY_CENTERS[id]) < km(at, CITY_CENTERS[best]) ? id : best))); setShowMe(true); setPlaces(null); },
      (err) => { setLocating(false); setNote(err.code === err.PERMISSION_DENIED ? "map.denied" : "map.unavailable"); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const goUsto = () => {
    // Without the person's position the route starts from the centre of Oran, not of another city.
    if (!user && cityId !== "oran") { setCityId("oran"); setPlaces(null); }
    setDest(USTO);
  };

  const nameOf = (p: Place) => p.names[lang] ?? p.name ?? "";

  return (
    <section aria-labelledby="gmap-title" className="overflow-clip rounded-[28px] bg-white shadow-e2">
      {/* Header */}
      <div className="relative bg-linear-to-br from-brand-700 to-[#0b4f5c] p-5 text-white sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -end-10 -top-10 size-40 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Icon name="map" size={26} /></span>
            <div>
              <h2 id="gmap-title" className="font-display text-2xl font-semibold">{preset?.title ?? th(lang, "map.title")}</h2>
              {!preset && <p className="mt-0.5 max-w-xl text-sm text-white/85">{th(lang, "map.sub")}</p>}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span className="sr-only">{th(lang, "map.city")}</span>
            <Icon name="pin" size={18} />
            <select value={cityId} onChange={(e) => { setCityId(e.target.value); setUser(null); setShowMe(false); setDest(null); setPlaces(null); }}
              className="h-10 rounded-xl border border-white/30 bg-white/15 px-3 font-semibold text-white [&>option]:text-ink-900">
              {WILAYAS.map((x) => <option key={x.id} value={x.id}>{lang === "ar" ? x.ar : x.fr}</option>)}
            </select>
          </label>
        </div>

        {/* Where to go? */}
        <form onSubmit={submit} className="relative mt-5">
          <label htmlFor="gmap-q" className="mb-1.5 block text-sm font-bold">{tc(lang, "ow.title")}</label>
          <div className="flex gap-2 rounded-2xl bg-white p-1.5 shadow-e3">
            <span className="grid w-9 shrink-0 place-items-center text-brand-700"><Icon name="pin" size={20} /></span>
            <input id="gmap-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={T.ph[lang]}
              className="h-11 min-w-0 flex-1 bg-transparent text-ink-900 outline-none placeholder:text-ink-500" />
            <button type="submit" className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-sun-500 px-4 font-semibold text-ink-900 hover:brightness-95">
              {T.go[lang]}<Icon name="send" size={18} className="rtl:rotate-180" />
            </button>
          </div>
        </form>
        <div className="relative mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={locate} disabled={locating}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-brand-700 shadow-e2 hover:bg-brand-50 disabled:opacity-70">
            <Icon name="pin" size={18} />{locating ? th(lang, "map.locating") : th(lang, "map.locate")}
          </button>
          <button type="button" onClick={goUsto}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25">
            <Icon name="cap" size={18} />USTO-MB
          </button>
        </div>
        {askPlace && <AskConsent lang={lang} purpose="location" className="relative m-4" onAnswer={(yes) => { setAskPlace(false); if (yes) locate(); }} />}
        {note && <p role="status" className="relative mt-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm text-ink-900">{th(lang, note)}</p>}
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {/* Categories */}
        {!preset && <div role="group" aria-label={th(lang, "map.filters")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {CATS.map((x) => {
            const on = x.id === cat && !dest;
            return (
              <button key={x.id} type="button" aria-pressed={on} onClick={() => { setCat(x.id); setDest(null); setShowMe(false); }}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold transition ${on ? "border-transparent text-white shadow-e2" : "border-ink-100 bg-white text-ink-700 hover:border-ink-300"}`}
                style={on ? { background: x.color } : undefined}>
                <Icon name={x.icon} size={16} />{th(lang, x.label)}
              </button>
            );
          })}
        </div>}

        {/* Route bar */}
        <div className="flex flex-wrap items-center gap-2">
          <p className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ${user ? "bg-[#e8f0fe] text-[#1366d6]" : "bg-ink-50 text-ink-700"}`}>
            <span aria-hidden="true" className={`size-2.5 rounded-full ${user ? "bg-[#1366d6] ring-4 ring-[#1366d6]/20" : "bg-ink-300"}`} />
            {T.from[lang]} : {user ? th(lang, "map.you") : T.center[lang]}
          </p>
          <div role="group" aria-label={T.route[lang]} className="ms-auto inline-flex rounded-full bg-ink-50 p-1">
            {MODES.map((x) => (
              <button key={x.id} type="button" aria-pressed={mode === x.id} onClick={() => setMode(x.id)}
                className={`min-h-9 rounded-full px-3 text-sm font-semibold ${mode === x.id ? "bg-white text-brand-700 shadow-e2" : "text-ink-700"}`}>
                {x.label[lang]}
              </button>
            ))}
          </div>
        </div>

        {/* Map + nearby list */}
        <div className={`grid gap-4 ${preset && !preset.cat ? "" : "lg:grid-cols-[1fr_300px]"}`}>
          <div className="overflow-hidden rounded-3xl border border-ink-100 bg-ink-50">
            {dest && (
              <div className="flex items-center gap-2 border-b border-ink-100 bg-white px-3 py-2 text-sm">
                <Icon name="path" size={18} className="text-brand-700" />
                <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{T.to[lang]} : {dest.label}</span>
                {picked && <button type="button" onClick={() => setDest(null)} aria-label={T.clear[lang]} className="grid size-8 place-items-center rounded-full hover:bg-ink-50"><Icon name="x" size={16} /></button>}
              </div>
            )}
            <iframe key={src} title={th(lang, "map.mapLabel")} src={src} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen
              className="block h-[360px] w-full border-0 sm:h-[460px]" />
          </div>

          <div className="flex min-w-0 flex-col">
            {(!preset || preset.cat) && <>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-500">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: c.color }} />
              {th(lang, c.label)} · {T.near[lang]}
            </p>
            {places === null ? (
              <ul aria-busy="true" className="mt-2 space-y-2">{[0, 1, 2].map((i) => <li key={i} className="h-16 animate-pulse rounded-2xl bg-ink-50" />)}</ul>
            ) : nearby.length === 0 ? (
              <p className="mt-2 rounded-2xl bg-ink-50 p-4 text-sm text-ink-700">{T.none[lang]}</p>
            ) : (
              <ul className="mt-2 space-y-2 lg:max-h-[420px] lg:overflow-y-auto">
                {nearby.map(({ p, d }) => {
                  const active = dest?.q === `${p.lat},${p.lon}`;
                  return (
                    <li key={p.id}>
                      <button type="button" onClick={() => setDest({ label: nameOf(p), q: `${p.lat},${p.lon}` })}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition ${active ? "border-brand-500 bg-brand-50" : "border-ink-100 hover:border-brand-300 hover:bg-ink-50"}`}>
                        <span className="grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ background: c.color }}><Icon name={c.icon} size={18} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold" dir="auto">{nameOf(p)}</span>
                          <span className="text-xs text-ink-500" dir="ltr">{fmtDist(d)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700">
                          <Icon name="path" size={14} />{T.route[lang]}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            </>}
            <a href={openUrl} target="_blank" rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-700">
              <Icon name="globe" size={18} />{T.open[lang]}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
