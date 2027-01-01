import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", async (real) => ({ ...(await real<object>()), connection: async () => {} }));

let dir: string;
const STUDENT = { id: "s1", matricule: "UNIV2024", birthDate: "2004-05-06", firstName: "Test" };
const PASSWORD = "correct horse battery";

/** A fresh copy of the server, as after a restart or in a second process. */
async function server() {
  vi.resetModules();
  const route = await import("@/app/api/members/route");
  const members = await import("@/server/desk/members");
  const { getStudent } = await import("./session");
  const post = async (body: object, ip = "10.0.0.1", cookie = "") => {
    const res = await route.POST(new Request("http://x.test/api/members", { method: "POST", body: JSON.stringify(body), headers: { "x-forwarded-for": ip, cookie } }));
    const set = res.headers.get("set-cookie") ?? "";
    return { status: res.status, body: await res.json(), set, cookie: set.split(";")[0], device: /rafiqi_device=[^;]+/.exec(set)?.[0], cache: res.headers.get("cache-control") };
  };
  const who = (cookie: string) => getStudent(new Request("http://x.test/api/amitie", { headers: { cookie } }));
  const signOut = (cookie: string) => route.DELETE(new Request("http://x.test/api/members", { method: "DELETE", headers: { cookie } }));
  const login = (password = PASSWORD, matricule = STUDENT.matricule, ip?: string) => post({ matricule, password }, ip);
  const activation = (code: string, x: object = {}) => ({ matricule: STUDENT.matricule, birthDate: STUDENT.birthDate, code, password: PASSWORD, ...x });
  return { post, who, signOut, login, activation, members };
}
const stored = async () => JSON.parse(await readFile(path.join(dir, "members.json"), "utf8"))[0];

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "raf06-"));
  vi.stubEnv("RAFIQI_DATA_DIR", dir);
  await writeFile(path.join(dir, "members.json"), JSON.stringify([STUDENT]));
});
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

describe("RAF-06 student authentication", { timeout: 30_000 }, () => {
  it("the date of birth signs nobody in, with or without a password set", async () => {
    const s = await server();
    const withBirth = { matricule: STUDENT.matricule, birthDate: STUDENT.birthDate };
    expect((await s.post(withBirth)).status).toBe(400);
    expect((await s.login(STUDENT.birthDate)).status).toBe(401);
    await s.post(s.activation(await s.members.issueActivationCode("s1")));
    const res = await s.post(withBirth);
    expect(res.status).toBe(400);
    expect(res.set).toBe("");
  });

  it("activation needs the number, the birth date and the code, then stores only a scrypt hash", async () => {
    const s = await server();
    const code = await s.members.issueActivationCode("s1");
    expect(JSON.stringify(await stored())).not.toContain(code);
    expect((await s.post(s.activation("AAAAAAAA"))).status).toBe(401);
    expect((await s.post(s.activation(code, { birthDate: "2004-05-07" }))).status).toBe(401);
    expect((await s.post(s.activation(code, { matricule: "OTHER999" }))).status).toBe(401);
    expect((await s.post(s.activation(code, { password: "short" }))).body).toEqual({ error: "password" });

    const res = await s.post(s.activation(code));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ member: { id: expect.any(String), matricule: "UNIV2024", firstName: "Test", status: "pending" } });
    expect(res.cache).toBe("no-store");
    for (const flag of ["HttpOnly", "SameSite=Strict"]) expect(res.set).toContain(flag);
    const m = await stored();
    expect(m.passwordHash).toMatch(/^scrypt:32768:8:3:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(m.activationHash).toBeUndefined();
    expect(JSON.stringify(m)).not.toContain(PASSWORD);
    expect((await s.login()).status).toBe(200);
  });

  it("the cookie is Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RAFIQI_DATA_KEYS", `a:${Buffer.alloc(32, 1).toString("base64")}`);
    const s = await server();
    expect((await s.post(s.activation(await s.members.issueActivationCode("s1")))).set).toContain("; Secure");
  });

  it("a code works once, even for two requests sent together, and expires", async () => {
    const s = await server();
    const code = await s.members.issueActivationCode("s1");
    const both = await Promise.all([s.post(s.activation(code)), s.post(s.activation(code, { password: "another password" }))]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
    expect((await s.post(s.activation(code))).status).toBe(401);

    const late = await s.members.issueActivationCode("s1");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 15 * 86_400_000);
    expect((await s.post(s.activation(late))).status).toBe(401);
  });

  it("parallel guesses, also through two servers, get no more than the limit", async () => {
    const a = await server(), b = await server();
    const all = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).login("a wrong password", STUDENT.matricule, `10.1.0.${i}`)));
    expect(all.filter((r) => r.status === 401)).toHaveLength(8);
    expect(all.filter((r) => r.status === 429)).toHaveLength(32);
  });

  it("a stranger's guesses do not lock the student out of a device they already used", async () => {
    const s = await server();
    const { device } = await s.post(s.activation(await s.members.issueActivationCode("s1")));
    expect(device).toBeDefined();
    for (let i = 0; i < 9; i++) await s.login("a wrong password", STUDENT.matricule, `10.2.0.${i}`);
    expect((await s.login()).status).toBe(429); // an unknown device waits
    const mine = await s.post({ matricule: STUDENT.matricule, password: PASSWORD }, "10.3.0.1", device);
    expect(mine.status).toBe(200);
    expect(mine.device).toBeUndefined(); // the same mark is kept
  });

  it("a device mark opens nothing, is limited too, and works for its own student only", async () => {
    await writeFile(path.join(dir, "members.json"), JSON.stringify([STUDENT, { ...STUDENT, id: "s2", matricule: "OTHER2024" }]));
    const s = await server();
    const device = (await s.post(s.activation(await s.members.issueActivationCode("s1")))).device!;
    expect(await s.who(device)).toBeUndefined();
    const guess = (matricule: string, i: number, cookie: string) => s.post({ matricule, password: "a wrong password" }, `10.4.0.${i}`, cookie);
    for (let i = 0; i < 8; i++) expect((await guess(STUDENT.matricule, i, device)).status).toBe(401);
    expect((await guess(STUDENT.matricule, 8, device)).status).toBe(429);
    const forged = (i: number) => `rafiqi_device=${String(i).repeat(32)}.${"0".repeat(64)}`;
    for (let i = 0; i < 8; i++) expect((await guess("OTHER2024", 10 + i, i % 2 ? device : forged(i))).status).toBe(401);
    expect((await guess("OTHER2024", 20, device)).status).toBe(429);
    expect((await guess("OTHER2024", 21, forged(9))).status).toBe(429);
  });

  it("the limit survives a restart, and covers activation", async () => {
    const first = await server();
    for (let i = 0; i < 8; i++) expect((await first.post(first.activation("AAAAAAAA"))).status).toBe(401);
    const restarted = await server();
    expect((await restarted.login()).status).toBe(429);
  });

  it("an unknown number, a student without a password and a wrong password answer the same", async () => {
    const s = await server();
    const noPassword = await s.login();
    const unknown = await s.login(PASSWORD, "NOBODY99");
    await s.post(s.activation(await s.members.issueActivationCode("s1")));
    const wrong = await s.login("a wrong password");
    for (const r of [noPassword, unknown, wrong]) expect([r.status, r.body]).toEqual([401, { error: "unauthorized" }]);
  });

  it("sessions end on sign-out, on an access reset and on removal", async () => {
    const s = await server();
    const code = await s.members.issueActivationCode("s1");
    const one = (await s.post(s.activation(code))).cookie;
    const two = (await s.login()).cookie;
    expect((await s.who(one))?.id).toBe("s1");
    await s.signOut(one);
    expect(await s.who(one)).toBeUndefined();
    expect((await s.who(two))?.id).toBe("s1");

    const next = await s.members.issueActivationCode("s1");
    expect(await s.who(two)).toBeUndefined();
    expect((await s.login()).status).toBe(401);
    const three = (await s.post(s.activation(next, { password: "a new long password" }))).cookie;
    expect((await s.who(three))?.id).toBe("s1");
    await s.members.removeMember("s1");
    expect(await s.who(three)).toBeUndefined();
  });

  it("a student stays signed in for as long as they come back, and sign-out ends every copy", async () => {
    const s = await server();
    const first = (await s.post(s.activation(await s.members.issueActivationCode("s1")))).cookie;
    const { GET } = await import("@/app/api/members/route");
    const visit = async (cookie: string) => {
      const res = await GET(new Request("http://x.test/api/members", { headers: { cookie } }));
      return { status: res.status, set: res.headers.get("set-cookie") };
    };
    expect(await visit(first)).toEqual({ status: 200, set: null }); // made today: nothing to renew
    vi.useFakeTimers({ toFake: ["Date"] });
    let cookie = first;
    for (let i = 0; i < 5; i++) {
      vi.setSystemTime(Date.now() + 300 * 86_400_000);
      const seen = await visit(cookie);
      expect(seen.status).toBe(200);
      for (const flag of ["HttpOnly", "SameSite=Strict", "Max-Age=34560000"]) expect(seen.set).toContain(flag);
      cookie = seen.set!.split(";")[0];
    }
    const older = cookie;
    vi.setSystemTime(Date.now() + 2 * 86_400_000);
    cookie = (await visit(older)).set!.split(";")[0];
    await s.signOut(cookie);
    expect((await visit(cookie)).status).toBe(401);
    expect((await visit(older)).status).toBe(401);
    // Never used again: it ends by itself.
    const left = (await s.login()).cookie;
    vi.setSystemTime(Date.now() + 401 * 86_400_000);
    expect((await visit(left)).status).toBe(401);
  });

  it("existing students keep their record, and no hash reaches the administration screen", async () => {
    const s = await server();
    await s.post(s.activation(await s.members.issueActivationCode("s1")));
    await s.members.addMember({ matricule: STUDENT.matricule, birthDate: STUDENT.birthDate, firstName: "Renamed" });
    expect((await s.login()).status).toBe(200);
    const [row] = await s.members.adminMembers();
    expect(row).toMatchObject({ active: true, pending: false, firstName: "Renamed" });
    expect(JSON.stringify(row)).not.toMatch(/Hash|scrypt/);
  });
});
