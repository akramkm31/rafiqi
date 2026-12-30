/* The same thing sent several times is one record: tickets, friendship posts and SOS alerts. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const told = vi.hoisted(() => ({ answer: async (): Promise<boolean> => true, count: 0 }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/server/desk/alert", () => ({ telegram: async () => { told.count++; return told.answer(); }, alertTeam: async () => {} }));
vi.mock("@/server/sos/config", () => ({ sosConfig: () => ({ chat: "1", escalation: "2" }), sosService: () => ({ enabled: true, open: true, days: [], from: "", to: "" }) }));

const KEY = "3f2b8c1a-9a4e-4a57-9b1f-2a6d5c4e8f10", OTHER = "4f2b8c1a-9a4e-4a57-9b1f-2a6d5c4e8f10";
let dir: string;
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "repeat-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); told.count = 0; told.answer = async () => true; });
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });
const stored = (name: string) => JSON.parse(readFileSync(path.join(dir, `${name}.json`), "utf8"));
const ten = <T>(fn: (i: number) => Promise<T>) => Promise.all(Array.from({ length: 10 }, (_, i) => fn(i)));
/** Two fresh copies of a module share nothing but the disk, like two processes of the host. */
async function twice<T>(load: () => Promise<T>) { vi.resetModules(); const a = await load(); vi.resetModules(); return [a, await load()] as const; }

it("ten sends of one ticket give one ticket, and the same receipt", async () => {
  const both = await twice(() => import("@/app/api/desk/route"));
  const send = async (i: number, key: unknown) => { const r = await both[i % 2].POST(new Request("http://x.test/api/desk", { method: "POST", headers: { "x-forwarded-for": "41.0.0.1" }, body: JSON.stringify({ op: "send", key, input: { kind: "harassment", category: "other", message: "Un signalement", lang: "fr" } }) })); return { status: r.status, body: await r.json() }; };
  const got = await ten((i) => send(i, KEY));
  expect(stored("desk").tickets).toHaveLength(1);
  expect(new Set(got.map((g) => JSON.stringify(g.body.receipt))).size).toBe(1);
  expect(got[0].body.receipt).toEqual({ id: expect.any(String), token: expect.any(String) });
  const { ticketsFor } = await import("@/server/desk/store");
  expect(await ticketsFor([got[0].body.receipt])).toHaveLength(1);
  // The key is not kept anywhere, another key is another ticket, and one without a key is always new.
  expect(JSON.stringify(stored("desk"))).not.toContain(KEY);
  await send(0, OTHER); await send(0, undefined); await send(0, undefined);
  expect(stored("desk").tickets).toHaveLength(4);
  expect((await send(0, "short")).status).toBe(400);
}, 20_000);

it("ten sends of one friendship post give one post; another student's same key is another post", async () => {
  const both = await twice(() => import("@/server/friends/store"));
  const send = (i: number, who = "a") => both[i % 2].createRequest({ kind: "amitie", consent: true, skills: ["x"], languages: [], key: KEY }, { id: who, matricule: who, birthDate: "2001-02-03" });
  const got = await ten((i) => send(i));
  expect(new Set(got.map((g) => g.id)).size).toBe(1);
  expect(stored("amitie")).toHaveLength(1);
  expect((await send(0, "b")).id).not.toBe(got[0].id);
}, 20_000);

const alert = { phone: "0550 12 34 56", lang: "fr" as const };
it("ten sends of one SOS give one alert, told once, and every answer is the true one", async () => {
  told.answer = () => new Promise((r) => setTimeout(() => r(true), 400));
  const both = await twice(() => import("@/server/sos/store"));
  const got = await ten((i) => both[i % 2].sendAlert(alert, KEY));
  expect(stored("sos").alerts).toHaveLength(1);
  expect(told.count).toBe(1);
  expect(got.every((g) => g.status === "transmitted")).toBe(true);
}, 20_000);

it("an SOS nobody received is sent again under the same key, and never announced as transmitted before", async () => {
  const { sendAlert } = await import("@/server/sos/store");
  told.answer = async () => false;
  expect((await sendAlert(alert, KEY)).status).toBe("failed");
  told.answer = async () => true;
  expect((await sendAlert({ ...alert, position: { lat: 35.7, lon: -0.6 } }, KEY)).status).toBe("transmitted");
  expect(stored("sos").alerts).toMatchObject([{ position: { lat: 35.7 } }]);
  expect(stored("sos").alerts[0]).not.toHaveProperty("sendingUntil");
});

it("an SOS left by a process that stopped while sending is taken over", async () => {
  const { sendAlert } = await import("@/server/sos/store");
  told.answer = async () => false;
  await sendAlert(alert, KEY);
  const data = stored("sos");
  data.alerts[0].sendingUntil = new Date(Date.now() + 700).toISOString();
  writeFileSync(path.join(dir, "sos.json"), JSON.stringify(data));
  told.answer = async () => true;
  expect((await sendAlert(alert, KEY)).status).toBe("transmitted");
  expect(stored("sos").alerts).toHaveLength(1);
});
