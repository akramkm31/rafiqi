import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/server/members/credentials";

vi.mock("next/server", () => ({ connection: async () => {} }));

const PASSWORD = "long test password";
const passwordHash = await hashPassword(PASSWORD);

let dir: string;
const members = ["owner", "ali", "sara", "omar", "lina"].map((id) => ({ id, matricule: `M-${id}`.toUpperCase(), birthDate: "2001-02-03" }));
const form = { op: "create", kind: "amitie", consent: true, skills: ["Maths"], languages: [] };
const answer = (id: string, x = {}) => ({ op: "accept", id, name: "Typed", whatsapp: "0550 12 34 56", message: "", ...x });

/** A fresh copy of the server, as after a restart or in a second process. */
async function server() {
  vi.resetModules();
  const amitie = await import("./route");
  const login = await import("@/app/api/members/route");
  const call = async (body: object, cookie = "", ip = "10.0.0.1") => {
    const res = await amitie.POST(new Request("http://x.test/api/amitie", { method: "POST", body: JSON.stringify(body), headers: { cookie, "x-forwarded-for": ip } }));
    return { status: res.status, body: await res.json() };
  };
  const signIn = async (who: string, ip = "10.9.9.9") => {
    const res = await login.POST(new Request("http://x.test/api/members", { method: "POST", body: JSON.stringify({ matricule: `M-${who}`, password: PASSWORD }), headers: { "x-forwarded-for": ip } }));
    expect(res.status).toBe(200);
    const set = res.headers.get("set-cookie")!;
    expect(set).toContain("HttpOnly"); expect(set).toContain("SameSite=Strict");
    return set.split(";")[0];
  };
  const signOut = (cookie: string) => login.DELETE(new Request("http://x.test/api/members", { method: "DELETE", headers: { cookie } }));
  const get = async (cookie = "", ip = "10.0.0.1") => {
    const res = await amitie.GET(new Request("http://x.test/api/amitie?kind=amitie", { headers: { cookie, "x-forwarded-for": ip } }));
    return { status: res.status, body: await res.json() };
  };
  const list = async () => (await get(await signIn("lina"))).body.requests;
  return { call, signIn, signOut, list, get };
}
const stored = async () => JSON.parse(await readFile(path.join(dir, "amitie.json"), "utf8"));
async function published() {
  const s = await server();
  const owner = await s.signIn("owner");
  const post = (await s.call(form, owner)).body as { id: string; token: string };
  return { ...s, owner, post };
}

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "raf03-"));
  vi.stubEnv("RAFIQI_DATA_DIR", dir);
  await writeFile(path.join(dir, "members.json"), JSON.stringify(members.map((m) => ({ ...m, passwordHash }))));
});
afterEach(async () => { vi.unstubAllEnvs(); await rm(dir, { recursive: true, force: true }); });

describe("RAF-03: authentication", () => {
  it("answers 401 to anonymous create, accept and report, and changes nothing", async () => {
    const { call, post } = await published();
    const before = await stored();
    for (const body of [form, answer(post.id), { op: "report", id: post.id }]) expect((await call(body)).status).toBe(401);
    expect(await stored()).toEqual(before);
  });

  it("refuses forged, altered, signed-out and removed-student cookies", async () => {
    const { call, signIn, signOut, post } = await published();
    const ali = await signIn("ali");
    const report = async (cookie: string) => (await call({ op: "report", id: post.id }, cookie)).status;
    expect(await report("rafiqi_student=ali")).toBe(401);
    expect(await report(ali.replace(".ali.", ".sara."))).toBe(401);
    expect(await report(ali.replace(/=\d/, "=9"))).toBe(401);
    expect(await report(ali)).toBe(200);
    await signOut(ali);
    expect(await report(ali)).toBe(401);
    const sara = await signIn("sara");
    await writeFile(path.join(dir, "members.json"), JSON.stringify(members.filter((m) => m.id !== "sara")));
    expect(await report(sara)).toBe(401);
  });

  it("takes the identity from the session, not from the body or the address", async () => {
    const { call, signIn, post } = await published();
    const ali = await signIn("ali");
    expect((await call(answer(post.id, { studentId: "sara", by: "sara" }), ali)).status).toBe(200);
    expect((await call(answer(post.id, { whatsapp: "0660 00 00 00" }), ali, "10.0.0.2")).status).toBe(409);
    expect((await stored())[0].acceptances).toMatchObject([{ by: "ali" }]);
  });
});

describe("RAF-03: abuse", () => {
  it("accepts once per student, also when the same number is shared", async () => {
    const { call, signIn, post, list } = await published();
    const ali = await signIn("ali"), sara = await signIn("sara");
    expect((await call(answer(post.id), ali)).status).toBe(200);
    expect(await call(answer(post.id), ali)).toEqual({ status: 409, body: { error: "already" } });
    expect((await call(answer(post.id), sara)).status).toBe(200);
    expect(await list()).toMatchObject([{ accepted: 2 }]);
  });

  it("stores one acceptance when the same student sends many at once to two server copies", async () => {
    const first = await published();
    const ali = await first.signIn("ali");
    const second = await server();
    const all = await Promise.all([first, second, first, second, first, second].map((s) => s.call(answer(first.post.id), ali)));
    expect(all.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409, 409]);
    expect((await stored())[0].acceptances).toHaveLength(1);
  });

  it("refuses the author's own request", async () => {
    const { call, owner, post } = await published();
    expect(await call(answer(post.id), owner)).toEqual({ status: 403, body: { error: "own" } });
    expect((await stored())[0].acceptances).toEqual([]);
  });

  it("counts a student's report once and never hides the post by itself", async () => {
    const { call, signIn, post, list } = await published();
    const ali = await signIn("ali");
    for (let i = 0; i < 4; i++) await call({ op: "report", id: post.id }, ali, `10.0.1.${i}`);
    expect((await stored())[0].reports).toEqual(["ali"]);
    for (const who of ["sara", "omar", "lina"]) await call({ op: "report", id: post.id }, await signIn(who));
    expect((await stored())[0].reports).toHaveLength(4);
    expect(await list()).toHaveLength(1);
  });

  it("limits each account, even from new addresses and after a restart", async () => {
    const first = await published();
    const ali = await first.signIn("ali");
    for (let i = 0; i < 10; i++) expect((await first.call({ op: "report", id: first.post.id }, ali, `10.0.2.${i}`)).status).toBe(200);
    const restarted = await server();
    expect((await restarted.call({ op: "report", id: first.post.id }, ali, "10.0.3.1")).status).toBe(429);
  });

  it("limits each address across accounts, and counts exactly under concurrent load", async () => {
    await server();
    const { take, LIMITS } = await import("@/server/friends/limits");
    const tries = await Promise.all(Array.from({ length: LIMITS.report.address + 15 }, (_, i) => take("report", `s${i}`, "1.2.3.4")));
    expect(tries.filter(Boolean)).toHaveLength(LIMITS.report.address);
    expect(await take("report", "s999", "1.2.3.4")).toBe(false);
    expect(await take("report", "s999", "5.6.7.8")).toBe(true);
  });
});

describe("RAF-03: privacy and regression", () => {
  it("shows private replies only to the token holder, without member ids, marked unverified when anonymous", async () => {
    const { call, signIn, post, list } = await published();
    await call(answer(post.id), await signIn("ali"));
    const [r] = await stored();
    r.acceptances.push({ id: "legacy", at: r.createdAt, name: "Old", whatsapp: "0550000001", message: "" });
    await writeFile(path.join(dir, "amitie.json"), JSON.stringify([r]));
    expect((await call({ op: "responses", id: post.id })).status).toBe(404);
    expect((await call({ op: "responses", id: post.id, token: "wrong" }, await signIn("sara"))).status).toBe(404);
    const mine = (await call({ op: "responses", id: post.id, token: post.token })).body.responses;
    expect(mine).toMatchObject([{ name: "Typed", student: true }, { name: "Old", student: false }]);
    expect(JSON.stringify([mine, await list()])).not.toMatch(/ownerId|"by"|owner"|"ali"/);
  });

  it("records the owner of an older post when they open it signed in", async () => {
    const { call, owner, post } = await published();
    const [r] = await stored();
    delete r.ownerId;
    await writeFile(path.join(dir, "amitie.json"), JSON.stringify([r]));
    await call({ op: "responses", id: post.id, token: post.token }, owner);
    expect((await call(answer(post.id), owner)).status).toBe(403);
  });

  it("lets the author delete with the token alone", async () => {
    const { call, post, list } = await published();
    expect((await call({ op: "delete", id: post.id, token: post.token })).status).toBe(200);
    expect(await list()).toEqual([]);
  });
});
