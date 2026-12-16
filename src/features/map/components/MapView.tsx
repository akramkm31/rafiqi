"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { th, type HKey } from "@/i18n/copyHub";
import type { Lang } from "@/lib/types";
import { card, PageTitle } from "@/components/shared";

type Cat = "campus" | "housing" | "food" | "library" | "health";
const CATS: { id: Cat; icon: IconId; color: string; label: HKey }[] = [
  { id: "campus", icon: "cap", color: "#007A78", label: "c.campus" },
  { id: "housing", icon: "home", color: "#FFB64A", label: "c.housing" },
  { id: "food", icon: "heart", color: "#B3261E", label: "c.food" },
  { id: "library", icon: "doc", color: "#2E4549", label: "c.library" },
  { id: "health", icon: "plus", color: "#1B7F4B", label: "c.health" },
];

interface Poi { id: string; cat: Cat; name?: string; lat: number; lon: number }

/** Approximate centres for the biggest university cities. Anything else starts on a view of Algeria. */
const CITY_CENTERS: Record<string, [number, number]> = {
  alger: [36.75, 3.06], oran: [35.7, -0.63], constantine: [36.365, 6.615], annaba: [36.9, 7.77], tlemcen: [34.88, -1.32],
  bejaia: [36.75, 5.08], "tizi-ouzou": [36.71, 4.05], setif: [36.19, 5.41], batna: [35.56, 6.17], blida: [36.47, 2.83],
  ghardaia: [32.49, 3.67], ouargla: [31.95, 5.32], mostaganem: [35.93, 0.09], biskra: [34.85, 5.73], "sidi-bel-abbes": [35.19, -0.63],
  jijel: [36.82, 5.77], skikda: [36.88, 6.9], chlef: [36.16, 1.33], djelfa: [34.67, 3.26], laghouat: [33.8, 2.88],
};

const overpassQuery = (b: Leaflet.LatLngBounds) => {
  const bb = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`;
  return `[out:json][timeout:25];(
nwr["amenity"~"^(university|college)$"](${bb});
nwr["amenity"="library"](${bb});
nwr["amenity"~"^(restaurant|fast_food)$"](${bb});
nwr["building"="dormitory"](${bb});
nwr["amenity"~"^(pharmacy|hospital|clinic)$"](${bb});
);out center 250;`;
};

interface OverpassResponse {
  elements: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[];
}

/** Public Overpass servers are often at capacity: try two independent public instances, 20 s each, then fail loudly. */
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

async function fetchOverpass(query: string): Promise<OverpassResponse> {
  let last: unknown = new Error("no endpoint");
  for (const url of OVERPASS) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20_000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
        signal: ctl.signal,
      });
      if (!res.ok) throw new Error(`Overpass ${url} answered ${res.status}`);
      return (await res.json()) as OverpassResponse;
    } catch (e) {
      last = e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}

const catOf = (t: Record<string, string>): Cat | undefined => {
  if (t.amenity === "university" || t.amenity === "college") return "campus";
  if (t.amenity === "library") return "library";
  if (t.amenity === "restaurant" || t.amenity === "fast_food") return "food";
  if (t.building === "dormitory") return "housing";
  if (["pharmacy", "hospital", "clinic"].includes(t.amenity)) return "health";
  return undefined;
};

const km = (a: [number, number], b: [number, number]) => {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const fmtDist = (d: number) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);

type Status = "idle" | "locating" | "searching" | "error";

export function MapView({ lang, city }: { lang: Lang; city?: string }) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [note, setNote] = useState<HKey | null>(null);
  const [pois, setPois] = useState<Poi[]>([]);
  const [filters, setFilters] = useState<Cat[]>(CATS.map((c) => c.id));
  const [user, setUser] = useState<[number, number] | null>(null);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const userMarker = useRef<Leaflet.Marker | null>(null);

  /* ── create the map once the user agrees to load it ── */
  useEffect(() => {
    if (!enabled || !box.current || map.current) return;
    let cancelled = false;
    (async () => {
      const lf = (await import("leaflet")).default as typeof Leaflet;
      if (cancelled || !box.current) return;
      L.current = lf;
      const start = (city && CITY_CENTERS[city]) || ([28.0, 2.6] as [number, number]);
      const m = lf.map(box.current, { center: start, zoom: city && CITY_CENTERS[city] ? 13 : 5, zoomControl: true });
      lf.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "&copy; OpenStreetMap contributors",
      }).addTo(m);
      layer.current = lf.layerGroup().addTo(m);
      m.on("moveend", () => { const c = m.getCenter(); setCenter([c.lat, c.lng]); });
      const c = m.getCenter();
      setCenter([c.lat, c.lng]);
      map.current = m;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      layer.current = null;
      userMarker.current = null;
    };
  }, [enabled, city]);

  /* ── search the visible area with OpenStreetMap's Overpass API ── */
  const search = useCallback(async () => {
    const m = map.current;
    if (!m) return;
    if (m.getZoom() < 13) { setNote("map.zoomIn"); return; }
    setNote(null);
    setStatus("searching");
    try {
      const json = await fetchOverpass(overpassQuery(m.getBounds()));
      const out: Poi[] = [];
      for (const e of json.elements) {
        const tags = e.tags ?? {};
        const cat = catOf(tags);
        const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
        if (!cat || lat === undefined || lon === undefined) continue;
        out.push({ id: `${e.type}${e.id}`, cat, lat, lon, name: tags[`name:${lang}`] ?? tags.name ?? tags["name:fr"] ?? tags["name:ar"] });
      }
      setPois(out);
      setSelected(null);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }, [lang]);

  /* ── geolocation: only on explicit click, kept in memory only ── */
  const locate = () => {
    if (!navigator.geolocation) { setNote("map.unavailable"); return; }
    setNote(null);
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUser(p);
        const m = map.current, lf = L.current;
        if (m && lf) {
          m.setView(p, 15);
          userMarker.current?.remove();
          userMarker.current = lf.marker(p, {
            icon: lf.divIcon({ className: "", html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:#007A78;border:3px solid #fff;box-shadow:0 0 0 3px rgba(0,122,120,.35)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }),
            title: th(lang, "map.you"),
          }).addTo(m);
        }
        setStatus("idle");
        // Let the map settle, then search around the person.
        setTimeout(() => void search(), 400);
      },
      (err) => {
        setNote(err.code === err.PERMISSION_DENIED ? "map.denied" : "map.unavailable");
        setStatus("idle");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  };

  /* ── draw markers for the active categories ── */
  const origin = user ?? center;
  const visible = useMemo(() => pois.filter((p) => filters.includes(p.cat)), [pois, filters]);
  useEffect(() => {
    const lf = L.current, g = layer.current;
    if (!lf || !g) return;
    g.clearLayers();
    for (const p of visible) {
      const c = CATS.find((x) => x.id === p.cat)!;
      const mk = lf.marker([p.lat, p.lon], {
        icon: lf.divIcon({ className: "", html: `<span style="display:block;width:16px;height:16px;border-radius:50%;background:${c.color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] }),
        title: p.name ?? th(lang, c.label),
        keyboard: true,
      });
      mk.bindPopup(`<strong>${escapeHtml(p.name ?? th(lang, "map.unnamed"))}</strong><br>${escapeHtml(th(lang, c.label))}`);
      mk.on("click", () => setSelected(p.id));
      mk.addTo(g);
    }
  }, [visible, lang]);

  const sorted = useMemo(
    () => (origin ? [...visible].sort((a, b) => km(origin, [a.lat, a.lon]) - km(origin, [b.lat, b.lon])) : visible),
    [visible, origin],
  );
  const nearest = (cat: Cat) => (origin ? sorted.find((p) => p.cat === cat) : undefined);

  const focusPoi = (p: Poi) => {
    setSelected(p.id);
    map.current?.setView([p.lat, p.lon], Math.max(map.current.getZoom(), 16));
  };

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "map.title")} sub={th(lang, "map.sub")} />

      {!enabled ? (
        <section className={card}>
          <span className="grid size-12 place-items-center rounded-full bg-brand-100 text-brand-700"><Icon name="map" size={26} /></span>
          <p className="mt-3 max-w-2xl text-ink-700">{th(lang, "map.privacy")}</p>
          <button type="button" className={`${btnPrimary} mt-4`} onClick={() => setEnabled(true)}>{th(lang, "map.enable")}</button>
        </section>
      ) : (
        <>
          <section className={`${card} space-y-4`}>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={btnPrimary} onClick={locate} disabled={status === "locating"}>
                <Icon name="pin" size={18} />
                {status === "locating" ? th(lang, "map.locating") : th(lang, "map.locate")}
              </button>
              <button type="button" className={btnSecondary} onClick={() => void search()} disabled={status === "searching"}>
                <Icon name="eye" size={18} />
                {status === "searching" ? th(lang, "map.searching") : th(lang, "map.search")}
              </button>
            </div>

            <div role="group" aria-label={th(lang, "map.filters")} className="flex flex-wrap gap-2">
              {CATS.map((c) => {
                const on = filters.includes(c.id);
                return (
                  <button
                    key={c.id} type="button" aria-pressed={on}
                    onClick={() => setFilters((f) => (on ? f.filter((x) => x !== c.id) : [...f, c.id]))}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${on ? "border-ink-900 bg-white" : "border-ink-100 bg-ink-50 text-ink-500"}`}
                  >
                    <span aria-hidden="true" className="size-3 rounded-full" style={{ background: c.color }} />
                    {th(lang, c.label)}
                  </button>
                );
              })}
            </div>

            {note && <p role="status" className="rounded-2xl bg-sun-50 px-4 py-3 text-sm">{th(lang, note)}</p>}
            {status === "error" && (
              <p role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-100 px-4 py-3 text-sm text-danger-600">
                {th(lang, "map.error")}
                <button type="button" className={btnGhost} onClick={() => void search()}>{th(lang, "map.retry")}</button>
              </p>
            )}

            <div ref={box} role="region" aria-label={th(lang, "map.mapLabel")} className="z-0 h-[360px] w-full overflow-hidden rounded-3xl border border-ink-100 sm:h-[440px]" />
            <p className="text-xs text-ink-500">© OpenStreetMap contributors</p>
          </section>

          {origin && pois.length > 0 && (
            <section aria-labelledby="local-title" className={card}>
              <h2 id="local-title" className="font-display text-xl font-semibold">{th(lang, "map.localTitle")}</h2>
              <p className="text-sm text-ink-500">{user ? th(lang, "map.around") : th(lang, "map.aroundCenter")}</p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CATS.map((c) => {
                  const p = nearest(c.id);
                  return (
                    <li key={c.id} className="rounded-3xl border border-ink-100 p-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-500">
                        <span aria-hidden="true" className="size-3 rounded-full" style={{ background: c.color }} />
                        {th(lang, c.label)} · {th(lang, "map.nearest")}
                      </p>
                      {p ? (
                        <button type="button" onClick={() => focusPoi(p)} className="mt-1 text-start font-semibold hover:underline">
                          {p.name ?? th(lang, "map.unnamed")}
                          <span className="block text-sm font-normal text-ink-700">{fmtDist(km(origin, [p.lat, p.lon]))}</span>
                        </button>
                      ) : (
                        <p className="mt-1 text-ink-500">{th(lang, "map.noneOf")}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section aria-labelledby="list-title" className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="list-title" className="font-display text-xl font-semibold">{th(lang, "map.listTitle")}</h2>
              <p className="text-sm text-ink-500">{th(lang, "map.results", { n: visible.length })}</p>
            </div>
            {visible.length === 0 ? (
              <p className="mt-3 text-ink-500">{th(lang, "map.none")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink-100">
                {sorted.slice(0, 40).map((p) => {
                  const c = CATS.find((x) => x.id === p.cat)!;
                  return (
                    <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${selected === p.id ? "bg-brand-50" : ""}`}>
                      <button type="button" onClick={() => focusPoi(p)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-start">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full text-white" style={{ background: c.color }}><Icon name={c.icon} size={18} /></span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{p.name ?? th(lang, "map.unnamed")}</span>
                          <span className="block text-sm text-ink-500">{th(lang, c.label)}{origin ? ` · ${fmtDist(km(origin, [p.lat, p.lon]))}` : ""}</span>
                        </span>
                      </button>
                      <a
                        className={btnGhost} target="_blank" rel="noopener noreferrer"
                        href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`}
                      >
                        {th(lang, "map.open")}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
