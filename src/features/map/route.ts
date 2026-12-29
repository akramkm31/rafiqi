import type { Lang } from "@/lib/types";
import { WILAYAS } from "@/features/assistant/data";

export type Mode = "walking" | "transit" | "driving";

/** `dirflg` values of the keyless Google embed; driving is its default. */
const FLAGS: Record<Mode, string> = { walking: "w", transit: "r", driving: "" };

/** Public landmarks to start from. Every other city starts from its own name, which Google places at its centre. */
const LANDMARKS: Record<string, string> = { oran: "Cathédrale du Sacré-Cœur, Oran, Algérie" };

/**
 * Where a route starts, as sent to Google. Without the person's position this must be a name, never the
 * coordinates of the city centre: Google labels bare coordinates with the nearest business, whoever owns it.
 */
export function routeOrigin(cityId: string, user: [number, number] | null): string {
  if (user) return user.map((v) => v.toFixed(5)).join(",");
  return LANDMARKS[cityId] ?? `${WILAYAS.find((w) => w.id === cityId)?.fr ?? cityId}, Algérie`;
}

interface Route { origin: string; destination: string; mode: Mode }

/** The route drawn inside the page. `key` is the optional Maps Embed API key. */
export function routeEmbedUrl({ origin, destination, mode, lang, key, satellite }: Route & { lang: Lang; key?: string; satellite?: boolean }): string {
  const from = encodeURIComponent(origin);
  const to = encodeURIComponent(destination);
  return key
    ? `https://www.google.com/maps/embed/v1/directions?key=${key}&origin=${from}&destination=${to}&mode=${mode}&language=${lang}${satellite ? "&maptype=satellite" : ""}`
    : `https://maps.google.com/maps?saddr=${from}&daddr=${to}${FLAGS[mode] ? `&dirflg=${FLAGS[mode]}` : ""}&hl=${lang}${satellite ? "&t=k" : ""}&output=embed`;
}

/** The same route, opened in Google Maps. */
export function routeOpenUrl({ origin, destination, mode }: Route): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=${mode}`;
}
