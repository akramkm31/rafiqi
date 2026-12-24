import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/server/members/credentials";

vi.mock("next/server", () => ({ connection: async () => {} }));
// Arrival requests are paused in the app; their privacy rules are tested as if they were on.
vi.mock("@/features/companion/pickup", () => ({ PICKUP_ENABLED: true }));

const PASSWORD = "long test password";
const passwordHash = await hashPassword(PASSWORD);
let dir: string;
const members = ["owner", "ali"].map((id) => ({ id, matricule: `M-${id}`.toUpperCase(), birthDate: "2001-02-03" }));
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const form = { op: "create", kind: "rapide", consent: true, city: "Oran", skills: ["SIM"], languages: ["Swahili"], want: "USTO", about: "" };
const json = (name: string) => path.join(dir, name);
const stored = async () => JSON.parse(await readFile(json("amitie.json"), "utf8"));
const store = (all: object[]) => writeFile(json("amitie.json"), JSON.stringify(all));

async function server() {
  vi.resetModules();
  const amitie = await import("./route");
  const login = await import("@/app/api/members/route");
  const friends = await import("@/server/friends/store");
  const call = async (body: object, cookie = "") => {
    const res = await amitie.POST(new Request("http://x.test/api/amitie", { method: "POST", body: JSON.stringify(body), headers: { cookie, "x-forwarded-for": "41.0.0.1" } }));
    return { status: res.status, body: await res.json() };
  };
  const get = async (cookie = "", ip = "41.0.0.1") => {
    const res = await amitie.GET(new Request("http://x.test/api/amitie?kind=rapide", { headers: { cookie, "x-forwarded-for": ip } }));
    return { status: res.status, body: await res.json(), cache: res.headers.get("cache-control") };
  };
  const signIn = async (who: string) => {
    const res = await login.POST(new Request("http://x.test/api/members", { method: "POST", body: JSON.stringify({ matricule: `M-${who}`, password: PASSWORD }), headers: { "x-forwarded-for": "41.9.9.9" } }));
    return res.headers.get("set-cookie")!.split(";")[0];
  };
  return { call, get, signIn, friends };
}
async function published(extra = {}) {
  const s = await server();
  const owner = await s.signIn("owner");
  const post = (await s.call({ ...form, date: day(3), ...extra }, owner)).body as { id: string; token: string };
  return { ...s, owner, post };
}

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "raf07-"));
  vi.stubEnv("RAFIQI_DATA_DIR", dir);
  await writeFile(json("members.json"), JSON.stringify(members.map((m) => ({ ...m, passwordHash }))));
});
afterEach(async () => { vi.unstubAllEnvs(); await rm(dir, { recursive: true, force: true }); });

describe("RAF-07: who can read", { timeout: 30_000 }, () => {
  it("gives a visitor the number of requests and nothing else", async () => {
    const { get } = await published();
    for (const cookie of ["", "rafiqi_student=forged"]) {
      expect(await get(cookie)).toEqual({ status: 401, body: { error: "unauthorized", count: 1 }, cache: "no-store" });
    }
  });

  it("gives a signed-in student a pseudonym, never a name, university, country or date", async () => {
    const { get, signIn } = await published({ name: "Amina Diallo", university: "USTO", country: "Mali" });
    const { body } = await get(await signIn("ali"));
    expect(Object.keys(body.requests[0]).sort()).toEqual(["about", "accepted", "alias", "city", "createdAt", "id", "kind", "languages", "skills", "want"]);
    expect(body.requests[0].alias).toMatch(/^[0-9A-F]{6}$/);
    expect(await readFile(json("amitie.json"), "utf8")).not.toMatch(/Amina|Mali|"university"/);
  });

  it("limits repeated reading, also after a restart", async () => {
    const first = await published();
    const ali = await first.signIn("ali");
    for (let i = 0; i < 60; i++) expect((await first.get(ali, `10.1.0.${i}`)).status).toBe(200);
    expect((await (await server()).get(ali, "41.1.1.1")).status).toBe(429);
  });

  it("limits visitors counting from one address", async () => {
    const { get } = await published();
    for (let i = 0; i < 120; i++) await get();
    expect((await get()).status).toBe(429);
  });
});

describe("RAF-07: consent", { timeout: 30_000 }, () => {
  it("publishes nothing without it", async () => {
    const { call, signIn } = await server();
    const owner = await signIn("owner");
    for (const consent of [undefined, false, "true"]) expect(await call({ ...form, date: day(3), consent }, owner)).toEqual({ status: 400, body: { error: "consent" } });
    await expect(readFile(json("amitie.json"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("migrates an old post: erases identity, hides it until its author agrees", async () => {
    const { call, get, signIn, post, friends } = await published();
    const [r] = await stored();
    delete r.consentAt; delete r.alias; delete r.city;
    await store([{ ...r, name: "Amina Diallo", country: "Mali", university: "USTO" }]);
    const ali = await signIn("ali");
    expect((await get(ali)).body.requests).toEqual([]);
    expect(await readFile(json("amitie.json"), "utf8")).not.toMatch(/Amina|Mali|"university"/);
    await expect(friends.acceptRequest({ id: post.id, name: "B", whatsapp: "0550000000" }, members[1])).rejects.toMatchObject({ code: "not_found" });
    expect((await call({ op: "consent", id: post.id, token: "wrong", consent: true }, ali)).status).toBe(404);
    expect((await call({ op: "responses", id: post.id, token: post.token })).body).toMatchObject({ needsConsent: true });
    const [old] = await stored();
    delete old.ownerId;
    await store([old]);
    // The token alone reads and deletes, but only a known student can put a post online.
    expect((await call({ op: "consent", id: post.id, token: post.token, consent: true })).status).toBe(401);
    expect((await get(ali)).body.requests).toEqual([]);
    expect((await call({ op: "consent", id: post.id, token: post.token, consent: true }, await signIn("owner"))).status).toBe(200);
    expect((await stored())[0].ownerId).toBe("owner");
    expect((await call({ op: "consent", id: post.id, token: post.token, consent: true }, ali)).status).toBe(404);
    expect((await get(ali)).body.requests).toHaveLength(1);
  });
});

describe("RAF-07: expiry", { timeout: 30_000 }, () => {
  it("ends an arrival request 24 h after the arrival day, and erases it with its replies", async () => {
    const { call, get, signIn, post, friends } = await published();
    const ali = await signIn("ali");
    await call({ op: "accept", id: post.id, name: "B", whatsapp: "0550000000" }, ali);
    const [r] = await stored();
    await store([{ ...r, date: day(-1) }]);
    expect((await get(ali)).body.requests).toHaveLength(1);
    await store([{ ...r, date: day(-2) }]);
    await friends.sweep();
    expect(await stored()).toEqual([]);
    expect((await get(ali)).body.requests).toEqual([]);
    expect((await call({ op: "responses", id: post.id, token: post.token })).status).toBe(404);
    expect((await call({ op: "accept", id: post.id, name: "B", whatsapp: "0550000000" }, ali)).status).toBe(404);
  });

  it("follows the configured delay", async () => {
    const { friends } = await published();
    const [r] = await stored();
    await store([{ ...r, date: day(-2) }]);
    vi.stubEnv("RAFIQI_ARRIVAL_TTL_HOURS", "72");
    expect(await friends.sweep()).toHaveLength(1);
    vi.stubEnv("RAFIQI_ARRIVAL_TTL_HOURS", "nonsense");
    expect(await friends.sweep()).toHaveLength(0);
  });

  it("is also erased when the request that triggers the cleanup is refused", async () => {
    const { call, post } = await published();
    const [r] = await stored();
    await store([{ ...r, date: day(-5) }]);
    expect((await call({ op: "delete", id: post.id, token: post.token })).status).toBe(404);
    expect(await stored()).toEqual([]);
  });
});

describe("RAF-07: free text", { timeout: 30_000 }, () => {
  it("refuses contact details, dates, flights and addresses", async () => {
    const { friends } = await server();
    const create = async (about: string) => friends.createRequest({ ...form, date: day(3), about }, members[0]);
    for (const about of ["0550 12 34 56", "a@b.dz", "insta: amina", "@amina_d", "J'arrive le 12/01/2027", "le 3 janvier", "vol AH1023", "flight 1023", "chambre 214", "bloc B, room 12", "شارع 5"]) {
      await expect(create(about), about).rejects.toMatchObject({ code: "contact_in_public" });
    }
    await expect(create("J'aime le volley, les maths et la cuisine depuis 2 ans.")).resolves.toHaveProperty("token");
  });
});
