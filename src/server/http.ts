import { BlockList, isIP } from "node:net";
import { SITE_URL } from "@/lib/site";

/** Small helpers shared by the public API routes. */

/**
 * How many proxies in front of the app each add one address to X-Forwarded-For. On Hostinger it is one, through the
 * CDN and straight to the origin: checked on the live site (docs/SECURITY.md, "Client address"). The entry that many
 * places from the end is the visitor; those before it are written by the client and are never read. No other header is
 * read at all. RAFIQI_PROXY_HOPS changes it for another host. A wrong value trusts nobody rather than the client.
 */
function trustedHops(value = process.env.RAFIQI_PROXY_HOPS) {
  if (!value) return 1;
  return /^[1-5]$/.test(value) ? Number(value) : undefined;
}

/** Never a visitor on the internet. Seen here, it is one of our own machines, so the wrong entry is being read. */
const internal = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]] as const) internal.addSubnet(net, bits);
const publicV4 = (address: string) => (internal.check(address) ? undefined : address);

/** One spelling per visitor: IPv4 as is, IPv6 by its /64 (one home or phone owns a whole /64). */
function normalize(entry: string) {
  const text = /^\[([^\]]*)\](?::\d+)?$/.exec(entry)?.[1] ?? /^([\d.]+):\d+$/.exec(entry)?.[1] ?? entry;
  if (isIP(text) === 4) return publicV4(text);
  if (isIP(text) !== 6 || text.includes("%")) return undefined;
  const [head, tail] = new URL(`http://[${text}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  if (groups.slice(0, 6).join(":") === "0:0:0:0:0:ffff") {
    const [a, b] = groups.slice(6).map((g) => parseInt(g, 16));
    return publicV4(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
  }
  // Public IPv6 is 2000::/3.
  return /^[23][\da-f]{3}$/.test(groups[0]) ? `${groups.slice(0, 4).join(":")}::/64` : undefined;
}

/** Said once per process and per cause, without the address. */
const said = new Set<string>();
function untrusted(cause: string) {
  if (process.env.NODE_ENV === "production" && !said.has(cause)) {
    said.add(cause);
    console.error(`client address: ${cause}. Every visitor concerned shares one allowance. Run npm run check:address`);
  }
  return "unknown";
}

/**
 * The address used for limits. When it cannot be trusted, every such request shares the "unknown" allowance:
 * stricter, never a way around a limit.
 */
export function addressFrom(headers: Pick<Headers, "get">) {
  const hops = trustedHops();
  if (!hops) return untrusted("RAFIQI_PROXY_HOPS is not a number from 1 to 5");
  // The entries of our own proxies after the visitor must be addresses too, or the count of hops is wrong.
  const trusted = headers.get("x-forwarded-for")?.split(",").slice(-hops).map((e) => e.trim()) ?? [];
  if (trusted.length < hops) return untrusted("X-Forwarded-For is missing or shorter than the proxies");
  const address = trusted.slice(1).every((e) => isIP(e)) ? normalize(trusted[0]) : undefined;
  return address ?? untrusted("X-Forwarded-For does not end with a public address");
}

export const clientIp = (request: Request) => addressFrom(request.headers);

/** A body that was not read to the end; `status` is the answer to give. */
export class BodyRefused extends Error {
  readonly status: number = 400;
}
export class TooLarge extends BodyRefused {
  override readonly status = 413;
}
export class TooSlow extends BodyRefused {
  override readonly status = 408;
}

/** Room for a card photo on a slow phone connection. */
export const BODY_TIMEOUT_MS = 30_000;

/** The JSON body, or null when it is not JSON. Stops reading (and throws) past `max` bytes or `timeoutMs` in all. */
export async function readJson(request: Request, max: number, timeoutMs = BODY_TIMEOUT_MS): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > max) throw new TooLarge();
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  // One deadline for the whole body, so a sender cannot stretch it by trickling bytes.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TooSlow()), timeoutMs);
  });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), late]);
      if (done) break;
      size += value.byteLength;
      if (size > max) throw new TooLarge();
      chunks.push(value);
    }
  } catch (error) {
    void reader.cancel().catch(() => {}); // not awaited: a stalled sender must not delay the answer
    throw error;
  } finally {
    clearTimeout(timer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    return null;
  }
}

/** The cookie is SameSite=Strict, but a sibling domain counts as the same "site": the request must come from our page. */
export function fromOurPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try {
    const host = new URL(request.headers.get("origin") ?? "").host;
    return host === new URL(SITE_URL).host || host === request.headers.get("host");
  } catch { return false; }
}
