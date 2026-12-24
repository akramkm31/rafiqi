import { clientIp } from "@/server/http";
import { admit } from "@/server/intake";

/**
 * Tells a visitor the address the limits count them on: their own, never the headers received.
 * It lets anyone check the proxy from any network (`npm run check:address`), without an administrator.
 */
export async function GET(request: Request) {
  const address = clientIp(request);
  const headers = { "Cache-Control": "no-store" };
  if (!admit("client-address", address)) return Response.json({ error: "rate_limited" }, { status: 429, headers });
  return Response.json({ address }, { headers });
}
