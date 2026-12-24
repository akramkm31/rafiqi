import { isIP } from "node:net";

/** Small helpers shared by the public API routes. */

/**
 * How many proxies of our own add an address to X-Forwarded-For. On Hostinger (checked on the live site,
 * through the CDN and straight to the origin) a forged header does not change the last entry, so it is one.
 * Entries before it are written by the client and are never read. No other header is read at all.
 * Check this again after any change of host or CDN.
 */
const TRUSTED_PROXY_HOPS = 1;

let warned = false;

/** One spelling per visitor: IPv4 as is, IPv6 by its /64 (one home or phone owns a whole /64). */
function normalize(entry: string) {
  const text = (/^\[([^\]]*)\](?::\d+)?$/.exec(entry)?.[1] ?? /^([\d.]+):\d+$/.exec(entry)?.[1] ?? entry).split("%")[0];
  if (isIP(text) === 4) return text;
  if (isIP(text) !== 6) return undefined;
  const [head, tail] = new URL(`http://[${text}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  if (groups.slice(0, 6).join(":") === "0:0:0:0:0:ffff") {
    const [a, b] = groups.slice(6).map((g) => parseInt(g, 16));
    return `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/**
 * The address used for limits. When the proxy's entry is missing or is not an address, every such request
 * shares the "unknown" allowance: stricter, never a way around a limit. The server log says so once.
 */
export function addressFrom(headers: Pick<Headers, "get">) {
  const entry = headers.get("x-forwarded-for")?.split(",").at(-TRUSTED_PROXY_HOPS)?.trim();
  const address = entry ? normalize(entry) : undefined;
  if (address) return address;
  if (!warned && process.env.NODE_ENV === "production") {
    warned = true;
    console.warn("http: no usable client address in X-Forwarded-For, check the proxy");
  }
  return "unknown";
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
