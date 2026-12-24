import { getPlaces } from "@/features/map/overpass.server";
import { clientIp } from "@/server/http";
import { admit } from "@/server/intake";
import { snapBox, validBox } from "@/features/map/places";

/** Public read-only search: GET /api/places?s=&w=&n=&e= */
export async function GET(request: Request) {
  const address = clientIp(request);
  if (!admit("places", address)) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Cache-Control": "no-store" } });
  const q = new URL(request.url).searchParams;
  const num = (k: string) => Number(q.get(k) || Number.NaN);
  const box = snapBox({ s: num("s"), w: num("w"), n: num("n"), e: num("e") });
  if (!validBox(box)) return Response.json({ error: "bad_area" }, { status: 400 });

  try {
    const data = await getPlaces(box, address);
    return Response.json(data, { headers: { "Cache-Control": data.stale || Date.now() - Date.parse(data.fetchedAt) > 86_400_000 ? "no-store" : "public, max-age=3600" } });
  } catch {
    // Already logged with the details by getPlaces.
    return Response.json({ error: "map_data_unavailable" }, { status: 502 });
  }
}
