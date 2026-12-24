import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { can, canSeeTicket, isConfidential, PERMISSIONS } from "./permissions";

vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "raf04-"));
process.env.RAFIQI_DATA_DIR = dir;
const account = (id: string, role?: string) => ({ id, role, password: `${"0".repeat(32)}:${"0".repeat(64)}`, totp: "A".repeat(32) });
const ACCOUNTS = [account("boss", "super_admin"), account("modo", "moderator"), account("help", "support"), account("norole"), account("typo", "admin")];
process.env.RAFIQI_ADMINS = JSON.stringify(ACCOUNTS);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const ticket = (id: string, kind: string, category: string, body = "Une question sur mon dossier") =>
  ({ id, tokenHash: "0".repeat(64), kind, category, status: "sent", urgent: false, lang: "fr", createdAt: "2026-12-01", updatedAt: "2026-12-01", thread: [{ fromTeam: false, body, at: "2026-12-01" }] });
const TICKETS = [
  ticket("plain", "help", "housing"),
  ticket("harassment", "harassment", "other", "SECRET-harassment"),
  ticket("health", "help", "health", "SECRET-health"),
  ticket("safety", "help", "safety", "SECRET-safety"),
  ticket("worded", "help", "other", "SECRET: je subis de la discrimination"),
];
const read = (n: string) => JSON.parse(readFileSync(path.join(dir, n), "utf8"));

let auth: typeof import("./auth");
let route: typeof import("@/app/api/desk/admin/route");
const cookie: Record<string, string> = {};

beforeAll(async () => {
  writeFileSync(path.join(dir, "desk.json"), JSON.stringify({ tickets: TICKETS, announcements: [] }));
  writeFileSync(path.join(dir, "members.json"), JSON.stringify([{ id: "m1", matricule: "TEST1234", birthDate: "2005-03-04" }]));
  auth = await import("./auth");
  route = await import("@/app/api/desk/admin/route");
  for (const a of ACCOUNTS) cookie[a.id] = (await auth.sessionCookie(a.id)).split(";")[0];
});

const get = (who: string, query = "") => route.GET(new Request(`http://x.test/api/desk/admin${query}`, { headers: { cookie: cookie[who] ?? "" } }));
const post = (who: string, body: object) => route.POST(new Request("http://x.test/api/desk/admin", { method: "POST", headers: { cookie: cookie[who] ?? "" }, body: JSON.stringify(body) }));

describe("rules", () => {
  it("refuses anything not granted", () => {
    for (const p of PERMISSIONS) {
      expect(can(undefined, p)).toBe(false);
      expect(can("admin", p)).toBe(false);
      expect(can("__proto__", p)).toBe(false);
      expect(can("super_admin", p)).toBe(true);
    }
    expect(PERMISSIONS.filter((p) => can("support", p))).toEqual(["tickets.read"]);
    expect(PERMISSIONS.filter((p) => can("moderator", p))).toEqual(["tickets.read", "tickets.confidential", "publications.moderate"]);
  });
  it("treats sensitive words as confidential, without locking obstacle reports for mentioning a wheelchair", () => {
    expect(isConfidential(ticket("a", "help", "other", "Je suis enceinte") as never)).toBe(true);
    expect(isConfidential(ticket("b", "obstacle", "lift", "Ascenseur en panne, je suis en fauteuil") as never)).toBe(false);
    expect(isConfidential(ticket("c", "obstacle", "door", "Le gardien m'a insulté") as never)).toBe(true);
    expect(canSeeTicket("support", ticket("d", "harassment", "other") as never)).toBe(false);
  });
});

describe("/administration", () => {
  it("sends each role only what it may see", async () => {
    const seen = async (who: string) => (await (await get(who)).json()) as { tickets: { id: string }[]; members: unknown[] };
    const support = await seen("help");
    expect(support.tickets.map((t) => t.id)).toEqual(["plain"]);
    expect(support.members).toEqual([]);
    expect(JSON.stringify(support)).not.toMatch(/SECRET|TEST1234/);
    const modo = await seen("modo");
    expect(modo.tickets).toHaveLength(5);
    expect(modo.members).toEqual([]);
    expect((await seen("boss")).members).toHaveLength(1);
  });

  it("gives no access to an account without a known role, or without a session", async () => {
    for (const who of ["norole", "typo", "nobody"]) {
      expect((await get(who)).status).toBe(401);
      expect((await post(who, { op: "status", id: "plain", status: "closed" })).status).toBe(401);
    }
  });

  it("ends a session when the account's role changes", async () => {
    vi.stubEnv("RAFIQI_ADMINS", JSON.stringify([account("help", "super_admin")]));
    expect((await get("help")).status).toBe(401);
    vi.unstubAllEnvs();
  });

  it("hides confidential requests from support even by id", async () => {
    for (const id of ["harassment", "health", "safety", "worded", "missing"]) {
      for (const body of [{ op: "reply", id, message: "intrus" }, { op: "status", id, status: "closed" }]) {
        const res = await post("help", body);
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: "unknown" });
      }
    }
    expect(read("desk.json").tickets).toEqual(TICKETS);
    expect((await post("help", { op: "reply", id: "plain", message: "Bonjour" })).status).toBe(200);
    expect((await post("modo", { op: "status", id: "harassment", status: "read" })).status).toBe(200);
  });

  it("refuses privilege escalation on every operation", async () => {
    const destructive = ["delete", "unannounce", "removeRequest", "memberAdd", "memberRemove", "memberCode", "announce", "offerPublish", "offerUnpublish"];
    for (const who of ["help", "modo"]) {
      for (const op of destructive) expect((await post(who, { op, id: "plain", ticketId: "plain", role: "super_admin" })).status, `${who} ${op}`).toBe(403);
    }
    for (const op of ["hideRequest", "keepRequest"]) expect((await post("help", { op, id: "x" })).status).toBe(403);
    for (const op of ["grantRole", "constructor", "toString"]) expect((await post("boss", { op })).status).toBe(400);
    expect(read("desk.json").tickets).toHaveLength(5);
    expect(read("members.json")).toHaveLength(1);
  });

  it("lets the super administrator delete and manage students", async () => {
    expect((await post("boss", { op: "delete", id: "safety" })).status).toBe(200);
    expect((await post("boss", { op: "memberRemove", id: "m1" })).status).toBe(200);
    expect(read("members.json")).toEqual([]);
  });

  it("keeps a signed log of refusals and results, readable by the super administrator only", async () => {
    for (const who of ["help", "modo"]) expect((await get(who, "?view=journal")).status).toBe(403);
    const journal = async () => (await (await get("boss", "?view=journal")).json()) as { intact: boolean; entries: { admin?: string; role?: string; action: string; outcome: string; target?: string }[] };
    const { intact, entries } = await journal();
    expect(intact).toBe(true);
    expect(entries).toContainEqual(expect.objectContaining({ admin: "help", role: "support", action: "delete", outcome: "denied", target: "plain" }));
    expect(entries).toContainEqual(expect.objectContaining({ admin: "help", action: "reply", outcome: "denied", target: "harassment" }));
    expect(entries).toContainEqual(expect.objectContaining({ admin: "boss", action: "delete", outcome: "ok", target: "safety" }));
    expect(entries).toContainEqual(expect.objectContaining({ admin: "modo", action: "audit.read", outcome: "denied" }));

    const file = path.join(dir, "desk-audit.log");
    const original = readFileSync(file, "utf8");
    expect(original).not.toMatch(/SECRET|intrus|Bonjour|TEST1234/);
    writeFileSync(file, original.replace('"outcome":"denied"', '"outcome":"ok"'));
    expect((await journal()).intact).toBe(false);
    writeFileSync(file, original.split("\n").filter((_, i) => i !== 2).join("\n"));
    expect((await journal()).intact).toBe(false);
  });

  const LOG = () => path.join(dir, "desk-audit.log"), HEAD = () => path.join(dir, "desk-audit.head");
  const fresh = async (lines: number) => {
    for (const f of [LOG(), HEAD()]) rmSync(f, { force: true });
    for (let i = 0; i < lines; i++) await post("help", { op: "delete", id: "plain" });
    expect((await auth.adminLog()).intact).toBe(true);
  };

  it.each([1, 2])("notices that the newest lines were cut (%i), and still does after new entries", async (cut) => {
    await fresh(4);
    writeFileSync(LOG(), `${readFileSync(LOG(), "utf8").trimEnd().split("\n").slice(0, -cut).join("\n")}\n`);
    expect((await auth.adminLog()).intact).toBe(false);
    for (let i = 0; i < 3; i++) await post("help", { op: "delete", id: "plain" });
    expect((await auth.adminLog()).intact).toBe(false);
  });

  it("notices that the whole log was deleted", async () => {
    await fresh(2);
    rmSync(LOG());
    expect((await auth.adminLog()).intact).toBe(false);
    await post("help", { op: "delete", id: "plain" });
    expect((await auth.adminLog()).intact).toBe(false);
  });

  it("accepts a log from before this check, and a crash between the two writes", async () => {
    await fresh(3);
    const head = readFileSync(HEAD(), "utf8");
    await post("help", { op: "delete", id: "plain" });
    writeFileSync(HEAD(), head); // one line behind
    expect((await auth.adminLog()).intact).toBe(true);
    rmSync(HEAD());
    await post("help", { op: "delete", id: "plain" });
    expect((await auth.adminLog()).intact).toBe(true);
  });

  it("logs a read once while the open screen keeps asking, and again when a request changes", async () => {
    await fresh(1);
    const reads = async () => (await auth.adminLog()).entries.filter((e) => e.action === "read").length;
    await post("help", { op: "reply", id: "plain", message: "Encore" });
    for (let i = 0; i < 5; i++) expect((await get("help")).status).toBe(200);
    expect(await reads()).toBe(1);
    await new Promise((r) => setTimeout(r, 5)); // the change needs its own timestamp
    await post("help", { op: "reply", id: "plain", message: "Suite" });
    await get("help");
    expect(await reads()).toBe(2);
  });

  it("changes nothing when the log cannot be written", async () => {
    await fresh(1);
    const before = read("desk.json");
    rmSync(LOG());
    mkdirSync(LOG());
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post("boss", { op: "delete", id: "plain" })).status).toBe(500);
    expect((await get("boss")).status).toBe(500);
    expect(read("desk.json")).toEqual(before);
    rmSync(LOG(), { recursive: true });
    vi.restoreAllMocks();
  });

  it("keeps the chain whole when many actions are logged at once", async () => {
    for (const f of [LOG(), HEAD()]) rmSync(f, { force: true });
    await Promise.all(Array.from({ length: 30 }, () => post("help", { op: "delete", id: "plain" })));
    expect((await auth.adminLog()).intact).toBe(true);
    expect((await auth.adminLog()).entries).toHaveLength(30);
  });
});
