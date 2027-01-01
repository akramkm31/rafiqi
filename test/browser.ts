import { vi } from "vitest";

/** Browser storage for a test, without a browser. `Object.keys` lists the values, as in a real one. */
function storage(): Storage {
  const data: Record<string, string> = {};
  const api = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = String(v); }, removeItem: (k: string) => { delete data[k]; }, clear: () => { for (const k of Object.keys(data)) delete data[k]; } };
  return new Proxy(data, {
    get: (t, k: string) => (api as Record<string, unknown>)[k] ?? t[k],
  }) as unknown as Storage;
}

export function stubBrowser() {
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true });
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true })));
}
