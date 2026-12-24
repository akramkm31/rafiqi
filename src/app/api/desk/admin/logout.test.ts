import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "raf05-"));
process.env.RAFIQI_DATA_DIR = dir;
process.env.RAFIQI_ADMINS = JSON.stringify([{ id: "test-admin", password: `${"0".repeat(32)}:${"0".repeat(64)}`, totp: "A".repeat(32), role: "support" }]);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A server that has just started: nothing kept in memory, only what is on disk. */
async function start() {
  vi.resetModules();
  return { auth: await import("@/server/desk/auth"), route: await import("./route") };
}
const signedIn = async (auth: Awaited<ReturnType<typeof start>>["auth"]) => (await auth.sessionCookie("test-admin")).split(";")[0];
const post = (cookie: string, body: object) =>
  new Request("http://localhost/api/desk/admin", { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) });

it("a copied cookie stays ended after a server restart, and other sessions stay open", async () => {
  const first = await start();
  const ended = await signedIn(first.auth), other = await signedIn(first.auth);
  expect((await first.route.POST(post(ended, { op: "logout" }))).status).toBe(200);

  const second = await start();
  expect(await second.auth.isAdmin(post(ended, {}))).toBe(false);
  expect(await second.auth.isAdmin(post(other, {}))).toBe(true);
});

it("logout ends the session even when the audit log cannot be written", async () => {
  const { auth, route } = await start();
  const cookie = await signedIn(auth);
  rmSync(path.join(dir, "desk-audit.log"), { force: true });
  mkdirSync(path.join(dir, "desk-audit.log")); // appending to a folder fails
  vi.spyOn(console, "error").mockImplementation(() => {});

  const res = await route.POST(post(cookie, { op: "logout" }));

  expect(res.status).toBe(200);
  expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(await auth.isAdmin(post(cookie, {}))).toBe(false);
});
