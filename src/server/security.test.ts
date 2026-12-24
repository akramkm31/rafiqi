import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it, vi } from "vitest";
vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "raf-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (n: string) => path.join(dir, n);
const json = (n: string) => JSON.parse(readFileSync(file(n), "utf8"));
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const input = (x = {}) => ({ kind: "amitie", consent: true, skills: ["x"], languages: [], ...x });

const agreed = async () => (await (await import("@/server/members/consent")).consentCookie({ granted: ["identity", "assistant"], refused: [] })).split(";")[0];
const student = (id: string) => ({ id, matricule: id, birthDate: "2001-02-03" });

it("friends: privacy and expiry", async () => {
  const f = await import("@/server/friends/store");
  const r = await f.createRequest(input(), student("owner"));
  await f.acceptRequest({ id: r.id, name: "B", whatsapp: "0550000000" }, student("b"));
  const got = await f.acceptancesFor(r);
  expect(got).toHaveLength(1); expect(got[0]).not.toHaveProperty("by");
  expect((await f.listRequests("amitie"))[0]).not.toHaveProperty("ownerId");
  const all = json("amitie.json"); writeFileSync(file("amitie.json"), JSON.stringify([{ ...all[0], id: "old", createdAt: daysAgo(181) }, ...all]));
  expect(await f.listRequests("amitie")).toHaveLength(1);
  await f.createRequest(input(), student("owner")); expect(json("amitie.json")).toHaveLength(2);
});
it("friends: reports never hide a post; only the team does, and can undo it", async () => {
  const f = await import("@/server/friends/store");
  writeFileSync(file("amitie.json"), "[]");
  const r = await f.createRequest(input(), student("owner"));
  for (const who of ["1", "2", "3", "4", "5"]) await f.reportRequest({ id: r.id }, student(who));
  expect(await f.listRequests("amitie")).toHaveLength(1);
  expect(await f.adminHideRequest(r.id)).toBe(true); expect(await f.adminHideRequest("no")).toBe(false);
  expect(await f.listRequests("amitie")).toHaveLength(0);
  await expect(f.acceptRequest({ id: r.id, name: "B", whatsapp: "0550000000" }, student("b"))).rejects.toMatchObject({ code: "not_found" });
  expect(await f.adminKeepRequest(r.id)).toBe(true); expect(await f.adminKeepRequest("no")).toBe(false);
  expect(await f.listRequests("amitie")).toHaveLength(1);
});
it("desk: urgent reserve, cache stays right", async () => {
  const t = { id: "", tokenHash: "0".repeat(64), kind: "help", category: "other", status: "sent", lang: "fr", thread: [] };
  writeFileSync(file("desk.json"), JSON.stringify({ tickets: Array.from({ length: 15000 }, (_, i) => ({ ...t, id: String(i) })), announcements: [] }));
  const d = await import("@/server/desk/store");
  await expect(d.createTicket({ kind: "help", category: "other", message: "hello", lang: "fr" })).rejects.toMatchObject({ code: "full" });
  const rec = await d.createTicket({ kind: "harassment", category: "other", message: "hello", lang: "fr" });
  await d.teamReply(rec.id, "yes");
  expect((await d.ticketsFor([rec]))[0].thread).toHaveLength(2);
  await expect(d.teamReply("nope", "x")).rejects.toMatchObject({ code: "unknown" });
  await d.announcements(); 
  const parse = vi.spyOn(JSON, "parse");
  await d.announcements();
  expect(parse).not.toHaveBeenCalled(); // unchanged file: not read again
  parse.mockRestore();
});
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

  const config = JSON.stringify([{ id: "amel", password, totp, role: "super_admin" }]);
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

  vi.stubEnv("RAFIQI_ADMINS", JSON.stringify([{ id: "amel", password: await hashCode("NEWCODE"), totp, role: "super_admin" }]));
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
it("limiter: a full table never lifts a recent lock", async () => {
  const { createLimiter } = await import("@/server/limit");
  const l = createLimiter(1, 1000, 3);
  for (const k of ["x", "a", "b"]) l.take(k, 0);
  expect(l.take("x", 2)).toBe(false);
  l.take("c", 3); // makes room by dropping the oldest key only
  expect(l.take("b", 4)).toBe(false);
  expect(l.take("b", 2000)).toBe(true);
});
it("members: parallel guesses cannot pass the limit", async () => {
  const { hashPassword } = await import("@/server/members/credentials");
  writeFileSync(file("members.json"), JSON.stringify([{ id: "1", matricule: "TEST1234", birthDate: "2005-03-04", firstName: "A", passwordHash: await hashPassword("the right password") }]));
  const { POST } = await import("@/app/api/members/route");
  const guess = (password: string) => POST(new Request("http://x.test/", { method: "POST", body: JSON.stringify({ matricule: "TEST1234", password }) }));
  expect((await guess("the right password")).status).toBe(200);
  const all = await Promise.all(Array.from({ length: 100 }, () => guess("a wrong password")));
  expect(all.filter((r) => r.status === 401)).toHaveLength(8);
});
it("card and chat: over the quota, or without the quota database, nothing is read or sent", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  const quota = vi.spyOn(await import("@/server/assistant/rateLimit"), "takeClientQuota");
  const budget = vi.spyOn(await import("@/server/assistant/budget"), "withBudget");
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const path of ["card", "assistant"] as const) {
    const { POST } = path === "card" ? await import("@/app/api/card/route") : await import("@/app/api/assistant/route");
    for (const [answer, status] of [[() => Promise.resolve(false), 429], [() => Promise.reject(new Error("no database")), 503]] as const) {
      quota.mockImplementation(answer);
      const refused = new Request(`http://localhost/api/${path}`, { method: "POST", headers: { "x-forwarded-for": "9.9.9.9", cookie: await agreed() }, body: "junk" });
      expect((await POST(refused)).status).toBe(status);
      expect(refused.bodyUsed).toBe(false);
    }
  }
  expect(budget).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("card: no photo reaches Claude without the student's consent", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  vi.spyOn(await import("@/server/assistant/rateLimit"), "takeClientQuota").mockResolvedValue(true);
  const claude = await import("@/server/card/claude");
  const read = vi.spyOn(claude, "readCardImage").mockRejectedValue(new Error("must not be called"));
  const { POST } = await import("@/app/api/card/route");
  const image = "/9j/" + "A".repeat(200);
  for (const [i, consent] of [undefined, false, "true", 1].entries()) {
    const res = await POST(new Request("http://localhost/api/card", { method: "POST", headers: { "x-forwarded-for": `7.7.7.${i}`, cookie: await agreed() }, body: JSON.stringify({ consent, image }) }));
    expect(res.status).toBe(400);
  }
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
  vi.unstubAllEnvs();
});
it("chat: a direct call with a sensitive or doubtful message, or without the consent, never reaches Claude", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  vi.spyOn(await import("@/server/assistant/rateLimit"), "takeClientQuota").mockResolvedValue(true);
  const ask = vi.spyOn(await import("@/server/assistant/claude"), "askClaude").mockRejectedValue(new Error("must not be called"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { POST } = await import("@/app/api/assistant/route");
  const send = (body: object, cookie: string) => POST(new Request("http://localhost/api/assistant", { method: "POST", headers: { "x-forwarded-for": "8.8.4.4", cookie }, body: JSON.stringify({ step: "place", lang: "fr", ...body }) }));
  for (const text of ["mon rafiq me harcèle", "je ne vais pas bien", "Oran, 0550 00 00 00", "3endi mochkil m3a wahed"]) expect((await send({ text }, await agreed())).status).toBe(400);
  expect((await send({ text: "Oran" }, "")).status).toBe(403);
  expect((await send({ text: "Oran" }, "rafiqi_consent=2026-12.assistant..1.forged")).status).toBe(403);
  expect(ask).not.toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/harc|0550|mochkil/);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
