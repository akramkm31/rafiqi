/** Rules shared by the map screen and the /api/places route. Pure functions only. */

export type Cat = "campus" | "housing" | "food" | "library" | "health";

export interface Place {
  id: string;
  cat: Cat;
  /** OpenStreetMap kind: restaurant, fast_food, cafe, pharmacy… */
  kind: string;
  lat: number;
  lon: number;
  name?: string;
  names: { fr?: string; ar?: string; en?: string };
  cuisine?: string;
  hours?: string;
  phone?: string;
  website?: string;
  address?: string;
}

export interface Box { s: number; w: number; n: number; e: number }

export interface PlacesResponse {
  places: Place[];
  /** When the data was read from OpenStreetMap (ISO date). */
  fetchedAt: string;
  /** True when the refresh failed and an older copy is served. */
  stale: boolean;
  /** True when a group hit the result limit, so some places are missing. */
  truncated: boolean;
}

export interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export const FOOD_LIMIT = 500;
export const OTHER_LIMIT = 300;

/** Grid step in degrees (about 2 km): neighbouring views share one cache entry and the server never gets an exact position. */
const STEP = 0.02;
/** Widest area one search may cover, in degrees (about 35 km). */
export const MAX_SPAN = 0.32;
/** Algeria with a small margin. */
const BOUNDS: Box = { s: 18, w: -9.5, n: 38, e: 12.5 };

export function snapBox(b: Box): Box {
  const down = (v: number) => Number((Math.floor(v / STEP + 1e-9) * STEP).toFixed(2));
  const up = (v: number) => Number((Math.ceil(v / STEP - 1e-9) * STEP).toFixed(2));
  return { s: down(b.s), w: down(b.w), n: up(b.n), e: up(b.e) };
}

export function validBox(b: Box): boolean {
  const all = [b.s, b.w, b.n, b.e];
  return (
    all.every(Number.isFinite) &&
    b.n > b.s && b.e > b.w &&
    b.n - b.s <= MAX_SPAN && b.e - b.w <= MAX_SPAN &&
    b.s >= BOUNDS.s && b.n <= BOUNDS.n && b.w >= BOUNDS.w && b.e <= BOUNDS.e
  );
}

export const covers = (outer: Box, inner: Box) => inner.s >= outer.s && inner.w >= outer.w && inner.n <= outer.n && inner.e <= outer.e;

export function overpassQuery(b: Box): string {
  const bb = `${b.s},${b.w},${b.n},${b.e}`;
  // Two separate outputs so that restaurants can never push universities or pharmacies out of the limit.
  return `[out:json][timeout:30];
nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"](${bb});
out center tags ${FOOD_LIMIT};
(
nwr["amenity"~"^(university|college|library|pharmacy|hospital|clinic|student_accommodation)$"](${bb});
nwr["building"="dormitory"](${bb});
);
out center tags ${OTHER_LIMIT};`;
}

const catOf = (t: Record<string, string>): { cat: Cat; kind: string } | undefined => {
  const a = t.amenity;
  if (a === "restaurant" || a === "fast_food" || a === "cafe" || a === "food_court") return { cat: "food", kind: a };
  if (a === "university" || a === "college") return { cat: "campus", kind: a };
  if (a === "library") return { cat: "library", kind: a };
  if (a === "pharmacy" || a === "hospital" || a === "clinic") return { cat: "health", kind: a };
  if (a === "student_accommodation" || t.building === "dormitory") return { cat: "housing", kind: "dormitory" };
  return undefined;
};

const clean = (v: string | undefined) => v?.trim() || undefined;

/** OpenStreetMap data is written by anyone: only plain web links are kept. */
const webLink = (v: string | undefined) => {
  const s = clean(v);
  if (!s) return undefined;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch {
    return undefined;
  }
};

export function toPlaces(elements: OsmElement[]): Place[] {
  const out = new Map<string, Place>();
  for (const el of elements) {
    const t = el.tags ?? {};
    const found = catOf(t);
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!found || lat === undefined || lon === undefined) continue;
    const names = { fr: clean(t["name:fr"]), ar: clean(t["name:ar"]), en: clean(t["name:en"]) };
    const street = [clean(t["addr:housenumber"]), clean(t["addr:street"])].filter(Boolean).join(" ");
    const id = `${el.type}${el.id}`;
    out.set(id, {
      id, ...found, lat, lon, names,
      name: clean(t.name) ?? names.fr ?? names.ar ?? names.en,
      cuisine: clean(t.cuisine)?.replace(/_/g, " ").replace(/;/g, ", "),
      hours: clean(t.opening_hours),
      phone: clean(t.phone) ?? clean(t["contact:phone"]),
      website: webLink(t.website ?? t["contact:website"]),
      address: [street, clean(t["addr:city"])].filter(Boolean).join(", ") || undefined,
    });
  }
  return [...out.values()];
}

export const km = (a: [number, number], b: [number, number]) => {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const fmtDist = (d: number) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);
