import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyState } from "@/features/student/rules";
import { POLICY_VERSION } from "@/lib/consents";
import { POST as accountPost } from "@/app/api/account/route";
import { POST as consentsPost } from "@/app/api/consents/route";
import { POST as membersPost } from "@/app/api/members/route";
import { listMembers, removeMember } from "@/server/desk/members";
import { hashPassword } from "@/server/members/credentials";
import { contextFor } from "@/server/rafiqi/context";
import { maintainRafiqi } from "@/server/rafiqi/maintain";
import { setStoreForTests, type RafiqiStore } from "@/server/rafiqi/store";
import { memoryStore } from "@/server/rafiqi/store/memory";
import { GET as conversationsGet, DELETE as conversationsDelete } from "./conversations/route";
import { GET as guidesGet } from "./guides/route";
import { POST as messagePost } from "./message/route";
import { GET as openGet } from "./route";
import { GET as stateGet, POST as statePost } from "./state/route";

vi.mock("next/server", () => ({ connection: async () => {} }));
const PASSWORD = "a long test password", passwordHash = await hashPassword(PASSWORD);
const dir = mkdtempSync(path.join(tmpdir(), "rafiqi-api-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
let store: RafiqiStore, ip = 1;

const consent = (granted: boolean) => ({ rafiqi_personnalisation: { granted, at: "2026-12-25", v: POLICY_VERSION } });
beforeEach(() => {
  vi.stubEnv("RAFIQI_DATA_DIR", dir); vi.stubEnv("RAFIQI_AGENT", "1"); vi.stubEnv("DATABASE_URL", "");
  setStoreForTests(store = memoryStore());
  const m = (x: string, extra: object) => ({ id: `id${x}`, matricule: `TEST${x}000`, birthDate: "2004-01-01", passwordHash, ...extra });
  writeFileSync(path.join(dir, "members.json"), JSON.stringify([
    m("A", { verifiedAt: "2026-12-01", consents: consent(true) }), m("B", { verifiedAt: "2026-12-01", consents: consent(true) }),
    m("C", { verifiedAt: "2026-12-01" }), m("D", { consents: consent(true) }),
  ]));
});
afterEach(() => { setStoreForTests(undefined); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

type Handler = (r: Request) => Promise<Response>;
const ours = { "content-type": "application/json", "sec-fetch-site": "same-origin" };
async function ask(handler: Handler, method: string, { body, cookie = "", headers = ours, query = "" }: { body?: unknown; cookie?: string; headers?: Record<string, string>; query?: string } = {}) {
  const res = await handler(new Request(`http://x.test/api${query}`, { method, headers: { ...headers, cookie, "x-forwarded-for": `42.1.${ip >> 8}.${ip++ & 255}` }, body: body === undefined ? undefined : JSON.stringify(body) }));
  return { status: res.status, body: await res.json(), cookie: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}
const signIn = async (x: string) => (await ask(membersPost, "POST", { body: { matricule: `TEST${x}000`, password: PASSWORD } })).cookie;
const fav = (id: string) => ({ op: "apply", ops: [{ op: "favourite", id, on: true }] });

describe("the door", () => {
  it("does not exist while Rafiqi is off or has no database", async () => {
    const cookie = await signIn("A");
    vi.stubEnv("RAFIQI_AGENT", "");
    expect((await ask(openGet, "GET")).body).toEqual({ open: false });
    for (const [h, m] of [[stateGet, "GET"], [statePost, "POST"], [guidesGet, "GET"], [conversationsGet, "GET"], [conversationsDelete, "DELETE"], [messagePost, "POST"]] as [Handler, string][]) expect((await ask(h, m, { cookie })).status).toBe(404);
    vi.stubEnv("RAFIQI_AGENT", "1");
    setStoreForTests(undefined);
    expect((await ask(openGet, "GET")).body).toEqual({ open: false });
  });
  it("401 without a session, 403 for a card nobody checked", async () => {
    const cookie = await signIn("D");
    for (const [h, m] of [[stateGet, "GET"], [statePost, "POST"], [guidesGet, "GET"], [conversationsGet, "GET"], [conversationsDelete, "DELETE"], [messagePost, "POST"]] as [Handler, string][]) {
      expect((await ask(h, m)).status).toBe(401);
      expect(await ask(h, m, { cookie })).toMatchObject({ status: 403, body: { error: "unverified" } });
    }
  });
  it("403 from another site, another subdomain, a form, or without saying where from", async () => {
    const cookie = await signIn("A"), json = { "content-type": "application/json" };
    for (const headers of [{ ...json, "sec-fetch-site": "cross-site" }, { ...json, "sec-fetch-site": "same-site" }, { ...json, origin: "https://evil.gosto.online" }, { ...json, origin: "null" }, json, { "content-type": "text/plain", "sec-fetch-site": "same-origin" }] as Record<string, string>[])
      expect(await ask(statePost, "POST", { cookie, headers, body: fav("a") })).toMatchObject({ status: 403, body: { error: "origin" } });
    expect((await store.states.read("idA")).favourites).toEqual([]);
    expect((await ask(statePost, "POST", { cookie, headers: { ...json, origin: "https://rafiqi.gosto.online" }, body: fav("a") })).status).toBe(200);
  });
  it("429 after 30 messages in an hour; until then 503, and nothing stored", async () => {
    const cookie = await signIn("A"), send = () => ask(messagePost, "POST", { cookie, body: { text: "Où est la bibliothèque ?" } });
    const got = await Promise.all(Array.from({ length: 32 }, send));
    expect(got.filter((r) => r.status === 503)).toHaveLength(30);
    expect(got.filter((r) => r.status === 429)).toHaveLength(2);
    expect((await ask(messagePost, "POST", { cookie: await signIn("B"), body: { text: "Bonjour" } })).status).toBe(503);
    // The limit is reached, the numbers are still shown.
    expect(await ask(messagePost, "POST", { cookie, body: { text: "il me suit" } })).toMatchObject({ status: 200, body: { stop: { kind: "danger" } } });
    expect(await store.conversations.list("idA")).toEqual([]);
  }, 20_000);
});

describe("a message that must stay here", () => {
  it("gets the written screen, and leaves nothing in the database, the logs or an AI", async () => {
    const cookie = await signIn("A"), out = (["log", "warn", "error"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {})), net = vi.spyOn(globalThis, "fetch");
    for (const [text, kind] of [["il me suit MARQUE", "danger"], ["on me harcèle MARQUE", "report"], ["je suis malade MARQUE", "health"], ["je me sens seul MARQUE", "distress"], ["MARQUE", "unsure"]]) {
      const res = await ask(messagePost, "POST", { cookie, body: { text } });
      expect(res).toMatchObject({ status: 200, body: { stop: { kind }, guarded: kind !== "unsure" } });
      expect(JSON.stringify(res.body)).not.toContain("MARQUE");
    }
    expect(await store.owners()).toEqual([]);
    expect(JSON.stringify(out.map((s) => s.mock.calls))).not.toContain("MARQUE");
    expect(net).not.toHaveBeenCalled();
  });
  it("is refused when it is not a message", async () => {
    const cookie = await signIn("A");
    for (const body of [{}, { text: " " }, { text: "a".repeat(1001) }, { text: "Bonjour", owner: "idB" }, { text: "Bonjour", about: "clear" }]) expect((await ask(messagePost, "POST", { cookie, body })).status).toBe(400);
  });
});

describe("one student never reaches another", () => {
  it("state: an id in the request is refused, not used", async () => {
    const a = await signIn("A"), b = await signIn("B");
    await ask(statePost, "POST", { cookie: a, body: fav("only-a") });
    expect((await ask(stateGet, "GET", { cookie: b, query: "?id=idA&user_id=idA" })).body.state.favourites).toEqual([]);
    for (const x of [{ owner: "idA" }, { user_id: "idA" }]) expect((await ask(statePost, "POST", { cookie: b, body: { ...fav("x"), ...x } })).status).toBe(400);
    expect((await store.states.read("idA")).favourites).toEqual(["only-a"]);
  });
  it("conversations: 404 to read or erase, exactly like one that does not exist", async () => {
    const id = await store.conversations.open("idA", { lang: "fr" });
    await store.conversations.append("idA", id, { role: "user", content: "MARQUE" });
    const b = await signIn("B"), none = "33333333-3333-4333-8333-333333333333";
    for (const [h, m] of [[conversationsGet, "GET"], [conversationsDelete, "DELETE"]] as [Handler, string][]) {
      const theirs = await ask(h, m, { cookie: b, query: `?id=${id}` });
      expect(theirs.status).toBe(404);
      expect(theirs.body).toEqual((await ask(h, m, { cookie: b, query: `?id=${none}` })).body);
    }
    expect((await ask(conversationsGet, "GET", { cookie: b })).body).toEqual({ conversations: [] });
    const a = await signIn("A");
    expect((await ask(conversationsGet, "GET", { cookie: a, query: `?id=${id}` })).body.messages).toMatchObject([{ content: "MARQUE" }]);
    expect((await ask(conversationsDelete, "DELETE", { cookie: a, query: `?id=${id}` })).status).toBe(200);
    expect(await store.conversations.list("idA")).toEqual([]);
  });
});

describe("consent", () => {
  it("without it the state is neither kept nor read", async () => {
    const cookie = await signIn("C");
    expect(await ask(statePost, "POST", { cookie, body: { op: "import", state: emptyState() } })).toMatchObject({ status: 403, body: { error: "consent" } });
    expect((await ask(stateGet, "GET", { cookie })).status).toBe(403);
    expect(await store.owners()).toEqual([]);
  });
  it("withdrawn during a session: erased at once, and the next request has nothing personal", async () => {
    const cookie = await signIn("A");
    await ask(statePost, "POST", { cookie, body: fav("a") });
    const me = async () => (await listMembers()).find((m) => m.id === "idA")!;
    expect((await contextFor(await me(), "fr")).favourites).toEqual(["a"]);
    expect((await ask(consentsPost, "POST", { cookie, body: { v: POLICY_VERSION, granted: [], refused: ["rafiqi_personnalisation"] } })).status).toBe(200);
    expect(await contextFor(await me(), "fr")).toEqual({ language: "fr" });
    expect((await ask(stateGet, "GET", { cookie })).status).toBe(403);
    expect(await store.owners()).toEqual([]);
  });
  it("withdrawn while a change was being written: that change does not stay", async () => {
    const cookie = await signIn("A"), real = store.states.change;
    store.states.change = async (owner, fn) => { const s = await real(owner, fn); await ask(consentsPost, "POST", { cookie, body: { v: POLICY_VERSION, granted: [], refused: ["rafiqi_personnalisation"] } }); await real(owner, fn); return s; };
    expect((await ask(statePost, "POST", { cookie, body: fav("a") })).status).toBe(403);
    expect(await store.owners()).toEqual([]);
  });
  it("import adds what the device has and refuses an origin or an access need", async () => {
    const cookie = await signIn("A"), r = { id: "r1", date: "2027-01-01", type: "exam", title: "Examen" };
    await ask(statePost, "POST", { cookie, body: { op: "import", state: { ...emptyState(), reminders: [r], steps: { card: "done" } } } });
    const second = await ask(statePost, "POST", { cookie, body: { op: "import", state: { ...emptyState(), reminders: [{ ...r, id: "r2" }], steps: { card: "later" } } } });
    expect(second.body.state).toMatchObject({ steps: { card: "done" }, reminders: [{ id: "r1" }, { id: "r2" }] });
    for (const profile of [{ origin: "foreign" }, { access: ["vision"] }, { country: "ML" }]) expect((await ask(statePost, "POST", { cookie, body: { op: "import", state: { ...emptyState(), profile } } })).status).toBe(400);
  });
});

const fill = async (id: string) => {
  const c = await store.conversations.open(id, { lang: "fr" });
  await store.conversations.append(id, c, { role: "user", content: `texte de ${id}` });
  await store.actions.propose(id, { type: "t", level: 1, params: { p: `action de ${id}` }, sendKey: "k", conversationId: c, ttlMs: 60_000 });
  await store.usage.reserve(id, new Date().toISOString().slice(0, 10), 5);
  await store.states.change(id, (s) => ({ ...s, favourites: [`favori-${id}`] }));
};

describe("the student's own data", () => {
  it("export has all of it, no secret, and nothing of anyone else", async () => {
    await fill("idA"); await fill("idB");
    const text = JSON.stringify((await ask(accountPost, "POST", { cookie: await signIn("A"), body: { op: "export", receipts: [] } })).body);
    for (const x of ["TESTA000", "texte de idA", "action de idA", "favori-idA", "rafiqi_personnalisation", "usage"]) expect(text).toContain(x);
    for (const x of ["idB", "TESTB000", "passwordHash", passwordHash]) expect(text).not.toContain(x);
    expect((await ask(accountPost, "POST", { body: { op: "export", receipts: [] } })).body).toEqual({ data: { signedIn: false, requests: [] } });
  });
  it("erasing leaves no row of Rafiqi, with or without the account, and leaves the others", async () => {
    for (const account of [false, true]) {
      await fill("idA"); await fill("idB");
      expect((await ask(accountPost, "POST", { cookie: await signIn("A"), body: { op: "erase", account, password: PASSWORD, receipts: [], posts: [] } })).status).toBe(200);
      expect(await store.owners()).toEqual(["idB"]);
    }
  });
  it("is not said to be erased when it could not be, and the account is still there to try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await fill("idA");
    store.eraseOwner = async () => { throw new Error("down"); };
    expect((await ask(accountPost, "POST", { cookie: await signIn("A"), body: { op: "erase", account: true, password: PASSWORD, receipts: [], posts: [] } })).status).toBe(500);
    expect((await listMembers()).some((m) => m.id === "idA")).toBe(true);
  });
  it("the hourly upkeep erases what belongs to nobody, but not everything when the list of students is missing", async () => {
    await fill("idA"); await fill("idB");
    await removeMember("idA");
    await maintainRafiqi();
    expect(await store.owners()).toEqual(["idB"]);
    writeFileSync(path.join(dir, "members.json"), "[]");
    await maintainRafiqi();
    expect(await store.owners()).toEqual(["idB"]);
  });
});

describe("the checked answers", () => {
  it("go to a checked student, and leave nothing behind", async () => {
    const cookie = await signIn("A"), hit = vi.spyOn(store, "hit");
    expect(await ask(guidesGet, "GET", { cookie, query: "?lang=ar" })).toMatchObject({ status: 200, body: { guides: expect.any(Array) } });
    expect(await ask(guidesGet, "GET", { cookie, query: "?lang=xx" })).toMatchObject({ status: 400, body: { error: "validation" } });
    expect(hit.mock.calls.every(([name]) => name.startsWith("rafiqi:guides:") && !name.includes("idA"))).toBe(true);
    expect((await ask(conversationsGet, "GET", { cookie })).body.conversations).toEqual([]);
  });
});
