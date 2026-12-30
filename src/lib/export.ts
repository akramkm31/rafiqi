import { exportDevice } from "@/lib/keep";

/**
 * "Export my data": what this device keeps and what the server holds. `complete` is false when the server could not
 * be asked; the file then says so too, so that nobody takes it for the whole.
 */
export async function exportEverything(receipts: { id: string; token: string }[]): Promise<{ json: string; complete: boolean }> {
  let server: unknown, complete = true;
  try {
    const res = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "export", receipts }), signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`export ${res.status}`);
    server = ((await res.json()) as { data: unknown }).data;
  } catch (e) {
    console.error("account: could not export the server's part", e instanceof Error ? e.message : "error");
    complete = false;
  }
  return { json: JSON.stringify({ exportedAt: new Date().toISOString(), complete, device: exportDevice(), server: server ?? null }, null, 2), complete };
}
