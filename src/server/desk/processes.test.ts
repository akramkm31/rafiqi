/* The host runs several server processes at times. Two fresh copies of the modules share nothing but the disk. */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
let dir: string;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), "raf-proc-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); });
afterEach(async () => { vi.unstubAllEnvs(); await rm(dir, { recursive: true, force: true }); });

async function copy() {
  vi.resetModules();
  return { desk: await import("./store"), offers: await import("./offers"), route: await import("@/app/api/desk/route") };
}
const report = { kind: "harassment" as const, category: "other", message: "Un signalement", lang: "fr" as const };
const stored = async (name: string) => JSON.parse(await readFile(path.join(dir, name), "utf8"));

it("keeps every report sent to two processes at once", async () => {
  const both = [await copy(), await copy()];
  const receipts = await Promise.all(Array.from({ length: 60 }, (_, i) => both[i % 2].desk.createTicket(report)));
  expect((await stored("desk.json")).tickets).toHaveLength(60);
  expect(await both[0].desk.ticketsFor(receipts.slice(0, 50))).toHaveLength(50);
}, 30_000);

it("keeps every offer published from two processes at once", async () => {
  const both = [await copy(), await copy()];
  const offer = (i: number) => ({ ticketId: `3f2b8c1a-9a4e-4a57-9b1f-2a6d5c4e8f${10 + i}`, category: "offer", title: "Une offre", description: "Une offre pour les étudiants.", city: "Oran", price: "", contact: "0550 12 34 56", checked: "on", agreed: "on" });
  await Promise.all(Array.from({ length: 20 }, (_, i) => both[i % 2].offers.publishStoredOffer(offer(i))));
  expect(await stored("offers.json")).toHaveLength(20);
}, 30_000);

it("counts messages per address across processes and restarts", async () => {
  const send = async (server: Awaited<ReturnType<typeof copy>>, ip = "41.9.9.9") =>
    (await server.route.POST(new Request("http://x.test/", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ op: "send", input: report }) }))).status;
  const both = [await copy(), await copy()];
  const all = await Promise.all(Array.from({ length: 40 }, (_, i) => send(both[i % 2])));
  expect(all.filter((s) => s === 200)).toHaveLength(30);
  expect(all.filter((s) => s === 429)).toHaveLength(10);
  expect(await send(await copy())).toBe(429);
  expect(await send(both[0], "41.9.9.10")).toBe(200);
}, 30_000);
