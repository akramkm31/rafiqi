import type { SosInput, SosService, SosView } from "./schema";

/**
 * What the screen may say comes from here. Anything that is not a clear answer of the server is "failed": the person
 * must then believe that nobody was told, and call.
 */
export type Sent = { proof: { id: string; token: string }; view: SosView } | { error: "failed" | "limit" | "validation" | "closed" };
const post = (op: string, input: unknown) =>
  fetch("/api/sos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, input }), signal: AbortSignal.timeout(20_000) });

export async function sosAvailable(): Promise<SosService | undefined> {
  try {
    const res = await fetch("/api/sos", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return res.ok ? ((await res.json()) as SosService) : undefined;
  } catch { return undefined; }
}

export async function sendSos(input: SosInput): Promise<Sent> {
  try {
    const res = await post("send", input);
    const body = (await res.json()) as Partial<SosView> & { id?: string; token?: string; error?: string };
    if (res.ok && body.id && body.token && body.transmittedAt && body.status === "transmitted")
      return { proof: { id: body.id, token: body.token }, view: { status: body.status, transmittedAt: body.transmittedAt, escalated: !!body.escalated } };
    if (body.error === "limit" || body.error === "validation") return { error: body.error };
    return { error: body.error === "closed" || body.error === "off" ? "closed" : "failed" };
  } catch (e) {
    console.error("sos: not sent", e);
    return { error: "failed" };
  }
}

/** Undefined: the server could not be asked. The last known status stays, with a warning. */
export async function sosStatus(proof: { id: string; token: string }): Promise<SosView | undefined> {
  try {
    const res = await post("status", proof);
    return res.ok ? ((await res.json()) as SosView) : undefined;
  } catch { return undefined; }
}
