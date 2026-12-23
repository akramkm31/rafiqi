/** Small helpers shared by the public API routes. */

/**
 * The address used for limits. The last entry of X-Forwarded-For is the one added by our own proxy;
 * earlier ones are sent by the client and can be forged.
 */
export const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

export class TooLarge extends Error {}

/** The JSON body, or null when it is not JSON. Stops reading (and throws) past `max` bytes. */
export async function readJson(request: Request, max: number): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > max) throw new TooLarge();
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new TooLarge();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    return null;
  }
}
