import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentRun } from "@/server/rafiqi/agent";

const agent = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/server/rafiqi/agent", async (original) => ({ ...(await original<object>()), runAgent: agent.run }));

const dir = mkdtempSync(path.join(tmpdir(), "essai-"));
process.env.RAFIQI_DATA_DIR = dir;
process.env.RAFIQI_ADMINS = JSON.stringify(["super_admin", "moderator", "support"].map((role) =>
  ({ id: role, password: `${"0".repeat(32)}:${"0".repeat(64)}`, totp: "A".repeat(32), role })));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

import { Refused } from "@/server/assistant/budget";
import { sessionCookie } from "@/server/desk/auth";
import { GET, POST } from "./route";

const URL_ = "http://localhost/api/desk/admin/rafiqi-essai";
const cookie = async (id: string) => (await sessionCookie(id)).split(";")[0];
const post = async (body: unknown, id = "super_admin", signal?: AbortSignal) =>
  new Request(URL_, { method: "POST", headers: { cookie: await cookie(id) }, body: typeof body === "string" ? body : JSON.stringify(body), signal });

beforeEach(() => { vi.stubEnv("RAFIQI_ESSAI", "1"); agent.run.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe("Rafiqi test page", () => {
  it("does not exist unless it is switched on", async () => {
    for (const value of ["", "0", "true"]) {
      vi.stubEnv("RAFIQI_ESSAI", value);
      expect((await GET(new Request(URL_, { headers: { cookie: await cookie("super_admin") } }))).status).toBe(404);
      expect((await POST(await post({ mode: "ai", text: "x" }))).status).toBe(404);
    }
  });

  it("is for super administrators only", async () => {
    expect((await GET(new Request(URL_))).status).toBe(401);
    expect((await POST(new Request(URL_, { method: "POST", body: "{}" }))).status).toBe(401);
    for (const id of ["moderator", "support"]) expect((await POST(await post({ mode: "ai", text: "x" }, id))).status).toBe(403);
    expect(agent.run).not.toHaveBeenCalled();
    const page = await GET(new Request(URL_, { headers: { cookie: await cookie("super_admin") } }));
    expect(page.status).toBe(200);
    expect(await page.text()).toContain(`content="default-src 'none'`);
  });

  it("refuses anything but the two modes, before any call", async () => {
    for (const body of ["", "nope", {}, { mode: "ai" }, { mode: "ai", text: "  " }, { mode: "ai", text: "x".repeat(501) }, { mode: "other" }])
      expect((await POST(await post(body))).status).toBe(400);
    expect((await POST(await post("x".repeat(5_000)))).status).toBe(413);
    expect(agent.run).not.toHaveBeenCalled();
  });

  it("sends the answer in pieces, then the measures", async () => {
    agent.run.mockImplementation(async ({ emit }: AgentRun) => {
      emit({ type: "tool", name: "chercher_guides" });
      emit({ type: "text", text: "Salam\n\ndata: faux" });
      return { outcome: "answered", text: "", calls: [] };
    });
    const res = await POST(await post({ mode: "ai", text: "bibliothèque" }));
    expect(res.headers.get("cache-control")).toContain("no-transform");
    const events = (await res.text()).split("\n\n").filter((e) => e.startsWith("event:"));
    expect(events).toEqual([
      'event: tool\ndata: {"name":"chercher_guides"}', 'event: text\ndata: {"text":"Salam\\n\\ndata: faux"}',
      'event: done\ndata: {"outcome":"answered","calls":[]}',
    ]);
  });

  it("says why it stops when a limit is reached, and only 'server' for anything else", async () => {
    agent.run.mockRejectedValueOnce(new Refused("budget")).mockRejectedValueOnce(new Error("sk-ant-secret"));
    expect(await (await POST(await post({ mode: "ai", text: "x" }))).text()).toContain('event: error\ndata: {"error":"budget"}');
    const text = await (await POST(await post({ mode: "ai", text: "x" }))).text();
    expect(text).toContain('event: error\ndata: {"error":"server"}');
    expect(text + JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret");
  });

  it("tells the agent when the reader leaves", async () => {
    let seen: AbortSignal | undefined;
    agent.run.mockImplementation(({ signal, emit }: AgentRun) => { seen = signal; emit({ type: "text", text: "a" }); return new Promise(() => {}); });
    const reader = (await POST(await post({ mode: "ai", text: "x" }))).body!.getReader();
    await reader.read();
    expect(seen!.aborted).toBe(false);
    await reader.cancel();
    expect(seen!.aborted).toBe(true);
  });
});
