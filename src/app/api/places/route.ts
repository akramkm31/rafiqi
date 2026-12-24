import { getPlaces, TooManySearches } from "@/features/map/overpass.server";
import { snapBox, validBox } from "@/features/map/places";
import { clientIp } from "@/server/http";
import { admit } from "@/server/intake";
import { getStudent } from "@/server/members/session";
import { takePlaces } from "@/server/places-limits";

const limited = (seconds: number) =>
  Response.json({ error: "rate_limited" }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(seconds) } });

/** Public read-only search: GET /api/places?s=&w=&n=&e= */
export async function GET(request: Request) {
  const address = clientIp(request);
  if (!admit("places", address)) return limited(300);
  const q = new URL(request.url).searchParams;
  // Plain decimals only: no "1e1", no hexadecimal, no empty value read as 0.
  const num = (k: string) => { const v = q.get(k) ?? ""; return /^-?\d{1,3}(\.\d{1,15})?$/.test(v) ? Number(v) : Number.NaN; };
  const box = snapBox({ s: num("s"), w: num("w"), n: num("n"), e: num("e") });
  if (!validBox(box)) return Response.json({ error: "bad_area" }, { status: 400, headers: { "Cache-Control": "no-store" } });

  try {
    const who = { address, student: (await getStudent(request).catch(() => undefined))?.id };
    const wait = await takePlaces("search", who);
    if (wait) return limited(wait);
    const data = await getPlaces(box, who);
    return Response.json(data, { headers: { "Cache-Control": data.stale || Date.now() - Date.parse(data.fetchedAt) > 86_400_000 ? "no-store" : "public, max-age=3600" } });
  } catch (e) {
    if (e instanceof TooManySearches) return limited(e.seconds);
    // Already logged with the details by getPlaces.
    return Response.json({ error: "map_data_unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
