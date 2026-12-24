import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { admit } from "./intake";

/** RAF-08: whatever a client writes in its headers, every protected route counts it on the address our proxy saw. */
vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "raf08-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let turn = 0;
/** Another forged identity at each call. */
const forged = (real: string) => {
  const fake = `198.51.${turn >> 8}.${turn++ & 255}`;
  return { "x-forwarded-for": `${fake}, ${real}`, "x-real-ip": fake, "cf-connecting-ip": fake, "true-client-ip": fake, "x-client-ip": fake, forwarded: `for=${fake}` };
};
const send = (body: unknown, real: string) => new Request("http://x.test/", { method: "POST", body: JSON.stringify(body), headers: forged(real) });

const posts = [
  ["account", () => import("@/app/api/account/route"), "account"],
  ["amitie", () => import("@/app/api/amitie/route"), "amitie"],
  ["assistant", () => import("@/app/api/assistant/route"), "assistant"],
  ["card", () => import("@/app/api/card/route"), "card"],
  ["consents", () => import("@/app/api/consents/route"), "consents"],
  ["desk", () => import("@/app/api/desk/route"), "desk"],
  ["desk/admin", () => import("@/app/api/desk/admin/route"), "admin"],
  ["members", () => import("@/app/api/members/route"), "members"],
  ["sos", () => import("@/app/api/sos/route"), "sos"],
] as const;

describe("forged headers", () => {
  it.each(posts)("%s: do not lift the limit", async (_name, load, key) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
    const { POST } = await load();
    while (admit(key, "41.8.0.1"));
    for (let i = 0; i < 3; i++) expect((await POST(send({}, "41.8.0.1"))).status).toBe(429);
    expect((await POST(send({}, "41.8.0.2"))).status).not.toBe(429);
    vi.unstubAllEnvs();
  });

  it("student sign-in: 30 tries per address on disk, over many student numbers", async () => {
    const { POST } = await import("@/app/api/members/route");
    const status = async (n: number, real = "2a01:e0a:1:2::1") => (await POST(send({ matricule: `NOBODY${1000 + n}`, password: "a wrong password" }, real))).status;
    const all = await Promise.all(Array.from({ length: 34 }, (_, i) => status(i)));
    expect(all.filter((s) => s === 401)).toHaveLength(30);
    expect(all.filter((s) => s === 429)).toHaveLength(4);
    expect(await status(40, "2a01:e0a:1:2:ffff::9")).toBe(429); // same /64: same home or phone
    expect(await status(41, "2a01:e0a:1:3::1")).toBe(401);
  }, 20_000); // 36 password checks, slow on purpose

  it("administration sign-in: 10 tries per address on disk, over many accounts", async () => {
    const { hashCode } = await import("@/server/auth/codes");
    const { newSecret } = await import("@/server/auth/totp");
    vi.stubEnv("RAFIQI_ADMINS", JSON.stringify([{ id: "amel", password: await hashCode("ABCDE-FGHJK"), totp: newSecret(), role: "super_admin" }]));
    const { POST } = await import("@/app/api/desk/admin/route");
    const status = async (n: number, real = "41.8.0.3") => (await POST(send({ op: "login", id: `nobody${n}`, password: "wrong", otp: "000000" }, real))).status;
    for (let i = 0; i < 10; i++) expect(await status(i)).toBe(401);
    expect(await status(10)).toBe(429);
    expect(await status(11, "41.8.0.4")).toBe(401);
    vi.unstubAllEnvs();
  });

  it("erasure: 10 per address on disk", async () => {
    const { POST } = await import("@/app/api/account/route");
    const status = async (real: string) => (await POST(send({ op: "erase", account: false, receipts: [], posts: [] }, real))).status;
    for (let i = 0; i < 10; i++) expect(await status("41.8.0.5")).toBe(200);
    expect(await status("41.8.0.5")).toBe(429);
    expect(await status("41.8.0.6")).toBe(200);
  });
});

it("only http.ts reads the headers that carry an address", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
  const readers = files.filter((f) => /["'`](x-forwarded-for|x-real-ip|cf-connecting-ip|true-client-ip|x-client-ip|forwarded)["'`]/i.test(readFileSync(path.join("src", f), "utf8")));
  expect(readers.map((f) => f.replaceAll("\\", "/"))).toEqual(["server/http.ts"]);
});
