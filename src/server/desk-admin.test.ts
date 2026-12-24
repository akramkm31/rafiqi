import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it, vi } from "vitest";
vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "raf-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (n: string) => path.join(dir, n);
it("admin: individual account, second factor, closed without configuration, sessions", async () => {
  const { hashCode } = await import("@/server/auth/codes");
  const { codeAt, newSecret, STEP_SECONDS } = await import("@/server/auth/totp");
  const { POST, GET } = await import("@/app/api/desk/admin/route");
  const req = (b: unknown, cookie = "") => new Request("http://x.test/", { method: "POST", body: JSON.stringify(b), headers: { cookie } });
  const get = async (cookie: string) => (await GET(new Request("http://x.test/", { headers: { cookie } }))).status;
  const totp = newSecret(), password = await hashCode("ABCDE-FGHJK");
  const step = () => Math.floor(Date.now() / 1000 / STEP_SECONDS);
  const login = (x = {}, at = step()) => POST(req({ op: "login", id: "amel", password: "ABCDE-FGHJK", otp: codeAt(totp, at), ...x }));
  const cookieOf = (r: Response) => r.headers.get("set-cookie")!.split(";")[0];

  vi.stubEnv("RAFIQI_ADMINS", "");
  expect((await login()).status).toBe(503);
  vi.stubEnv("RAFIQI_ADMINS", JSON.stringify([{ id: "amel", password }])); // no second factor
  expect((await login()).status).toBe(503);

  const config = JSON.stringify([{ id: "amel", password, totp }]);
  vi.stubEnv("RAFIQI_ADMINS", config);
  expect((await login({ password: "wrong" })).status).toBe(401);
  expect((await login({ otp: "" })).status).toBe(401);
  expect((await login({ id: "other" })).status).toBe(401);
  const at = step();
  const first = await login({}, at);
  expect(first.status).toBe(200);
  expect((await login({}, at)).status).toBe(401); // the same code a second time
  const a = cookieOf(first), b = cookieOf(await login({}, at + 1));
  expect(await get(a)).toBe(200);
  expect((await POST(req({ op: "announce", title: "T", body: "SECRET" }, a))).status).toBe(200);
  await POST(req({ op: "logout" }, a));
  expect(await get(a)).toBe(401);
  expect(await get(b)).toBe(200);
  expect(await get(b.replace(".amel.", ".other."))).toBe(401);

  vi.stubEnv("RAFIQI_ADMINS", JSON.stringify([{ id: "amel", password: await hashCode("NEWCODE"), totp }]));
  expect(await get(b)).toBe(401); // a changed code ends the session
  vi.stubEnv("RAFIQI_ADMINS", "");
  expect(await get(b)).toBe(401);
  vi.unstubAllEnvs();

  const log = readFileSync(file("desk-audit.log"), "utf8");
  expect(log).toContain('"admin":"amel"');
  expect(log).toContain("announce");
  expect(log).toContain("logout");
  expect(log).not.toMatch(/SECRET|ABCDE/);
});
