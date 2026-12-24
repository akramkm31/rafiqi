import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubBrowser } from "../../test/browser";

beforeEach(() => { vi.resetModules(); stubBrowser(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const load = async () => ({ ...(await import("./keep")), ...(await import("./consents")) });
const lasting = () => JSON.stringify(Object.values(localStorage));

const VALUES: [string, string][] = [
  ["rafiqi.flow.v1", JSON.stringify({ messages: [{ text: "SECRET" }], past: [], profile: { name: "SECRET", access: ["vision"] } })],
  ["rafiqi.tools.v1", '{"note":"SECRET"}'], ["rafiqi.tools.disability.v1", '{"needs":["SECRET"]}'], ["rafiqi.tools.health.v1", '{"x":"SECRET"}'],
  ["rafiqi.safety.v1", '{"addressAr":"SECRET"}'], ["rafiqi.account.v1", '{"lastName":"SECRET"}'],
];

describe("RAF-19 and RAF-21: nothing lasts without its consent", () => {
  it("keeps everything for the tab only until the person agrees", async () => {
    const k = await load();
    for (const [key, raw] of VALUES) { expect(k.writeKept(key, raw)).toBe(true); expect(k.readKept(key)).toBe(raw); }
    expect(lasting()).not.toContain("SECRET");
  });
  it("saving alone does not cover health, disability, the address or the identity", async () => {
    const k = await load();
    await k.setConsent("save", true);
    for (const [key, raw] of VALUES) k.writeKept(key, raw);
    for (const key of ["rafiqi.tools.disability.v1", "rafiqi.tools.health.v1", "rafiqi.safety.v1", "rafiqi.account.v1"]) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem("rafiqi.tools.v1")).toContain("SECRET");
    expect(localStorage.getItem("rafiqi.flow.v1")).not.toContain("vision");
  });
  it("withdrawing one consent erases its data and leaves the rest", async () => {
    const k = await load();
    for (const p of k.PURPOSES) await k.setConsent(p, true);
    for (const [key, raw] of VALUES) k.writeKept(key, raw);
    expect(localStorage.getItem("rafiqi.safety.v1")).toContain("SECRET");
    await k.setConsent("location", false);
    await k.setConsent("disability", false);
    expect(k.readKept("rafiqi.safety.v1")).toBeNull();
    expect(k.readKept("rafiqi.tools.disability.v1")).toBeNull();
    expect(k.readKept("rafiqi.flow.v1")).not.toContain("vision");
    expect(localStorage.getItem("rafiqi.tools.health.v1")).toContain("SECRET");
    await k.setConsent("save", false);
    expect(lasting()).not.toContain("SECRET");
  });
  it("erases what older versions kept: whole profiles to reopen, addresses out of date, data without a yes", async () => {
    localStorage.setItem("rafiqi.saved.v1", '[{"name":"SECRET"}]');
    localStorage.setItem("rafiqi.account.v1", '{"lastName":"SECRET"}');
    localStorage.setItem("rafiqi.demo.v1", '{"safety":{"addressAr":"SECRET"},"tickets":[{"message":"SECRET"}]}');
    const k = await load();
    k.prepareStorage();
    expect(lasting()).not.toContain("SECRET");
    expect(k.readKept("rafiqi.saved.v1")).toBeNull();
    expect(k.readKept("rafiqi.demo.v1")).not.toContain("SECRET");
  });
  it("an address is dropped after six months", async () => {
    sessionStorage.setItem("rafiqi.safety.v1", JSON.stringify({ addressAr: "SECRET", savedAt: new Date(Date.now() - 181 * 86_400_000).toISOString() }));
    const k = await load();
    k.prepareStorage();
    expect(k.readKept("rafiqi.safety.v1")).toBeNull();
  });
  it("an answer given for an older text is asked again", async () => {
    localStorage.setItem("rafiqi.consents.v1", JSON.stringify({ choices: { save: { granted: true, at: "2025-01-01", v: "2025-01" } }, synced: true }));
    const k = await load();
    expect(k.allows("save")).toBe(false);
    expect(k.answered("save")).toBe(false);
  });
  it("RAF-14: wiping the device leaves nothing about the person", async () => {
    const k = await load();
    for (const p of k.PURPOSES) await k.setConsent(p, true);
    for (const [key, raw] of VALUES) k.writeKept(key, raw);
    k.wipeDevice();
    expect(lasting() + JSON.stringify(Object.values(sessionStorage))).not.toContain("SECRET");
    expect(k.allows("save")).toBe(false);
  });
});

describe("RAF-14 and RAF-17: the server first", () => {
  const erase = async (status: number, body: object) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(body, { status })));
    sessionStorage.setItem("rafiqi.tools.v1", '{"receipts":"TOKEN"}');
    const { eraseEverything } = await import("./session");
    return eraseEverything({ account: false, receipts: [], posts: [] });
  };
  it("a refused erasure keeps the tokens, so it can be asked again", async () => {
    await erase(500, { error: "server" });
    expect(sessionStorage.getItem("rafiqi.tools.v1")).toContain("TOKEN");
  });
  it("a confirmed one removes them", async () => {
    await erase(200, { ok: true });
    expect(sessionStorage.getItem("rafiqi.tools.v1")).toBeNull();
  });
  it("after signing out nothing of the profile is left, even when the server cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    sessionStorage.setItem("rafiqi.account.v1", '{"lastName":"SECRET"}');
    localStorage.setItem("rafiqi.flow.v1", '{"profile":{"name":"SECRET"}}');
    const { logout, signOutPending } = await import("./session");
    expect(await logout()).toBe(false);
    expect(lasting() + JSON.stringify(Object.values(sessionStorage))).not.toContain("SECRET");
    expect(signOutPending()).toBe(true);
  });
});
