import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { readJson, TooLarge, TooSlow } from "./http";
import { admit, cardGate, createGate } from "./intake";

vi.mock("next/server", () => ({ connection: async () => {} }));
const claude = vi.hoisted(() => ({ card: vi.fn(), chat: vi.fn() }));
vi.mock("@/server/card/claude", () => ({ readCardImage: claude.card, cardCall: vi.fn() }));
vi.mock("@/server/assistant/claude", () => ({ askClaude: claude.chat, chatCall: vi.fn() }));
// The quotas live in the database; here every address has some left.
vi.mock("@/server/assistant/rateLimit", () => ({ takeClientQuota: async () => true }));

const dir = mkdtempSync(path.join(tmpdir(), "raf10-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The signed answers of a visitor who said yes to the assistant and to reading their card. */
const agreed = async () => (await (await import("./members/consent")).consentCookie({ granted: ["identity", "assistant"], refused: [] })).split(";")[0];

/** A request whose body is `chunks`, then ends, or stays open when `stall` is set. */
function upload(chunks: string[], { stall = false, ip = "41.0.0.1", headers = {} } = {}) {
  const state = { pulled: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (state.pulled < chunks.length) c.enqueue(new TextEncoder().encode(chunks[state.pulled++]));
      else if (!stall) c.close();
    },
    cancel() {
      state.cancelled = true;
    },
  }, { highWaterMark: 0 });
  const request = new Request("http://x.test/", { method: "POST", body, headers: { "x-forwarded-for": ip, ...headers }, duplex: "half" } as RequestInit);
  return { request, state };
}

const routes = {
  card: () => import("@/app/api/card/route"),
  assistant: () => import("@/app/api/assistant/route"),
  members: () => import("@/app/api/members/route"),
  amitie: () => import("@/app/api/amitie/route"),
  desk: () => import("@/app/api/desk/route"),
  "desk/admin": () => import("@/app/api/desk/admin/route"),
};

describe("reading a body", () => {
  it("gives up on a body that never ends, and stops reading it", async () => {
    const { request, state } = upload(['{"a":'], { stall: true });
    await expect(readJson(request, 100, 30)).rejects.toBeInstanceOf(TooSlow);
    expect(state.cancelled).toBe(true);
  });
  it("stops at the size limit even when no length is announced", async () => {
    const { request, state } = upload(Array(100).fill("x".repeat(50)));
    await expect(readJson(request, 120)).rejects.toBeInstanceOf(TooLarge);
    expect(state.pulled).toBe(3);
    expect(state.cancelled).toBe(true);
  });
});

it.each(["card", "assistant"] as const)("%s: a flood is refused before the quota database is asked", async (name) => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  while (admit(name, "41.0.0.9"));
  const { request, state } = upload(["{}"], { ip: "41.0.0.9" });
  expect((await (await routes[name]()).POST(request)).status).toBe(429);
  expect(state.pulled).toBe(0);
  vi.unstubAllEnvs();
});

it("places: one address cannot flood the map search", async () => {
  const { GET } = await import("@/app/api/places/route");
  const ask = (ip: string) => GET(new Request("http://x.test/api/places", { headers: { "x-forwarded-for": ip } }));
  while (admit("places", "41.0.0.9"));
  expect((await ask("41.0.0.9")).status).toBe(429);
  expect((await ask("41.0.0.10")).status).toBe(400); // no area given
});

it("gate: a total and a per-address cap, freed places are reused", () => {
  const gate = createGate(3, 2);
  const a = gate("a")!;
  expect(gate("a")).toBeTypeOf("function");
  expect(gate("a")).toBeNull();
  expect(gate("b")).toBeTypeOf("function");
  expect(gate("c")).toBeNull();
  a();
  expect(gate("c")).toBeTypeOf("function");
});

describe("routes", () => {
  it.each(Object.keys(routes) as (keyof typeof routes)[])("%s: an oversized body is answered 413, nothing is sent to Claude", async (name) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
    const { POST } = await routes[name]();
    const { request } = upload(["{}"], { ip: "41.0.0.2", headers: { "content-length": "7000000", cookie: await agreed() } });
    expect((await POST(request)).status).toBe(413);
    expect(claude.card).not.toHaveBeenCalled();
    expect(claude.chat).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it.each([["members", "members"], ["amitie", "amitie"], ["desk", "desk"], ["desk/admin", "admin"]] as const)("%s: a flood is refused before the body is read", async (name, key) => {
    const { POST } = await routes[name]();
    while (admit(key, "41.0.0.3"));
    const { request, state } = upload(["{}"], { ip: "41.0.0.3" });
    expect((await POST(request)).status).toBe(429);
    expect(request.bodyUsed).toBe(false);
    expect(state.pulled).toBe(0);
  });

  it("card: no more photos are read while all places are taken, and a refused one frees its place", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
    const { POST } = await routes.card();
    const held = ["1", "2", "3", "4"].map((who) => cardGate(who)!);
    const { request } = upload(["{}"], { ip: "41.0.0.4", headers: { cookie: await agreed() } });
    const res = await POST(request);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("10");
    expect(request.bodyUsed).toBe(false);
    held.forEach((release) => release());
    for (let i = 0; i < 6; i++) expect((await POST(upload(["junk"], { ip: "41.0.0.5", headers: { cookie: await agreed() } }).request)).status).toBe(400);
    expect(claude.card).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
