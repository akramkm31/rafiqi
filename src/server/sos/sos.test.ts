import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendSos, sosStatus } from "@/features/sos/client";

vi.mock("next/server", () => ({ connection: async () => {} }));
const CONFIG = JSON.stringify({ days: [0, 1, 2, 3, 4, 5, 6], from: "00:00", to: "24:00", chat: "on-call", escalation: "second" });
const KEY = `k1:${Buffer.alloc(32, 7).toString("base64")}`;
const input = { phone: "0550 00 00 00", message: "PRIVATE WORDS", position: { lat: 35.7, lon: -0.6 }, lang: "fr" };

let dir = "", sent: { chat: string; text: string }[] = [], down = new Set<string>();
beforeEach(() => {
  vi.resetModules();
  dir = mkdtempSync(path.join(tmpdir(), "sos-"));
  sent = []; down = new Set();
  vi.stubEnv("RAFIQI_DATA_DIR", dir); vi.stubEnv("RAFIQI_DATA_KEYS", KEY);
  vi.stubEnv("RAFIQI_SOS", CONFIG); vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "t");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: { body: string }) => {
    const m = JSON.parse(init.body) as { chat_id: string; text: string };
    if (down.has(m.chat_id)) throw new Error("network down");
    sent.push({ chat: m.chat_id, text: m.text });
    return new Response();
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); rmSync(dir, { recursive: true, force: true }); });
const post = async (op: string, body: unknown) => {
  const { POST } = await import("@/app/api/sos/route");
  const res = await POST(new Request("http://x.test/api/sos", { method: "POST", headers: { "x-forwarded-for": "41.1.1.1" }, body: JSON.stringify({ op, input: body }) }));
  return { status: res.status, body: (await res.json()) as { id: string; token: string; status: string; error?: string; escalated?: boolean } };
};

describe("RAF-20: a status is what really happened", () => {
  it("off by default, off with a mistake in the configuration, and refused outside the hours", async () => {
    for (const [value, code] of [["", "off"], ["{}", "off"], [JSON.stringify({ ...JSON.parse(CONFIG), escalation: "on-call" }), "off"]]) {
      vi.stubEnv("RAFIQI_SOS", value);
      expect(await post("send", input)).toMatchObject({ status: 503, body: { error: code } });
    }
    const { sosService } = await import("./config");
    vi.stubEnv("RAFIQI_SOS", JSON.stringify({ ...JSON.parse(CONFIG), days: [1], from: "08:00", to: "20:00" }));
    expect(sosService(new Date("2026-12-21T07:30:00Z"))).toMatchObject({ enabled: true, open: true }); // Monday 08:30 in Algiers
    expect(sosService(new Date("2026-12-21T06:30:00Z")).open).toBe(false);
    expect(sosService(new Date("2026-12-22T10:00:00Z")).open).toBe(false);
    expect(sent).toEqual([]);
  });
  it("transmitted only when the on-call chat accepted it; nothing personal goes there, nothing is stored in clear", async () => {
    const r = await post("send", input);
    expect(r).toMatchObject({ status: 200, body: { status: "transmitted" } });
    expect(sent.map((m) => m.chat)).toEqual(["on-call"]);
    expect(sent[0].text).not.toMatch(/0550|PRIVATE|35\.7/);
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(path.join(f.parentPath, f.name), "utf8")).join();
    expect(files).not.toMatch(/0550|PRIVATE/);
    // Without the consent for the location, the alert goes and the position does not.
    const [stored] = await (await import("./store")).adminAlerts();
    expect(stored.phone).toBe("0550 00 00 00");
    expect(stored.position).toBeUndefined();
  });
  it("the second chat takes over when the first is down; both down is a failure", async () => {
    down.add("on-call");
    expect(await post("send", input)).toMatchObject({ status: 200, body: { status: "transmitted", escalated: true } });
    down.add("second");
    expect(await post("send", input)).toMatchObject({ status: 502, body: { status: "failed" } });
  });
  it("no answer: the second chat is told once after 3 minutes, the student after 10; taken only when a person says so", async () => {
    const { body } = await post("send", input);
    const s = await import("./store");
    const start = Date.now();
    await s.escalate(body.id, start + 60_000);
    expect(sent).toHaveLength(1);
    down.add("second");
    await s.escalate(body.id, start + 4 * 60_000); // refused by Telegram: not counted as done
    down.clear();
    await s.escalate(body.id, start + 5 * 60_000);
    await s.escalate(body.id, start + 6 * 60_000);
    expect(sent.map((m) => m.chat)).toEqual(["on-call", "second"]);
    const [a] = await s.adminAlerts();
    expect(s.statusOf(a as never, start + 11 * 60_000)).toBe("unanswered");
    expect((await post("status", body)).body.status).toBe("transmitted");
    await s.acknowledge(body.id, "nadia");
    expect((await post("status", body)).body.status).toBe("acknowledged");
    expect((await post("status", { ...body, token: "x".repeat(43) })).status).toBe(404);
  });
});

describe("RAF-20: the screen believes only a clear answer", () => {
  const answer = (fn: () => unknown) => vi.stubGlobal("fetch", vi.fn(async () => fn()));
  it.each([
    ["the network is down", () => { throw new TypeError("Failed to fetch"); }],
    ["the server fails", () => Response.json({ error: "server" }, { status: 500 })],
    ["a proxy answers a page", () => new Response("<html>ok</html>", { status: 200 })],
    ["200 without a transmission", () => Response.json({ id: "1", token: "2", status: "failed" })],
    ["200 with nothing", () => Response.json({ ok: true })],
  ])("failed when %s", async (_, fn) => { answer(fn); expect(await sendSos(input as never)).toEqual({ error: "failed" }); });
  it("a lost status is unknown, never « taken in charge »", async () => {
    answer(() => { throw new Error("offline"); });
    expect(await sosStatus({ id: "1", token: "2" })).toBeUndefined();
  });
});
