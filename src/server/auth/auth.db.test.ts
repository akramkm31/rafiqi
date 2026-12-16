/* Runs against a real, disposable database: set TEST_DATABASE_URL (npm run test:db explains).
   Skipped otherwise. It creates its own rows and removes them afterwards. */
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { login, logout } from "@/features/login/actions";
import { db } from "../db/client";
import { auditLog, loginAttempts, sessions, universities, users } from "../db/schema";
import { requireAccess } from "../guard";
import { hashCode, newActivationCode, sha256 } from "./codes";
import { getViewer } from "./session";

const next = vi.hoisted(() => ({ jar: new Map<string, string>(), ip: "10.0.0.1" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": next.ip, "user-agent": "db-test" }),
  cookies: async () => ({
    get: (name: string) => (next.jar.has(name) ? { name, value: next.jar.get(name)! } : undefined),
    set: (name: string, value: string) => void next.jar.set(name, value),
    delete: (name: string) => void next.jar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const code = newActivationCode();
const creds = { matricule: `TEST${Date.now()}`, birthDate: "2004-05-01", code };
const arabicName = "جامعة وهران";
let userId = "";
let universityId = "";

describe.skipIf(!url)("authentication against a real database", () => {
  beforeAll(async () => {
    await migrate(db(), { migrationsFolder: "src/server/db/migrations" });
    const [u] = await db().insert(universities).values({ nameFr: "Université test", nameAr: arabicName, nameEn: "Test university" }).$returningId();
    universityId = u.id;
    const [s] = await db().insert(users).values({
      matricule: creds.matricule, firstName: "Test", lastName: "Student", birthDate: creds.birthDate,
      universityId, accountStatus: "verified", activationCodeHash: await hashCode(code),
    }).$returningId();
    userId = s.id;
  });

  beforeEach(async () => {
    next.jar.clear();
    await db().delete(loginAttempts);
  });

  afterAll(async () => {
    if (userId) {
      await db().delete(auditLog).where(eq(auditLog.actorId, userId));
      await db().delete(users).where(eq(users.id, userId));
    }
    if (universityId) await db().delete(universities).where(eq(universities.id, universityId));
  });

  it("stores Arabic text unchanged", async () => {
    const [row] = await db().select().from(universities).where(eq(universities.id, universityId));
    expect(row.nameAr).toBe(arabicName);
  });

  it("refuses a wrong code and opens no session", async () => {
    expect(await login({ ...creds, code: "WRONGWRG" })).toEqual({ ok: false, code: "invalid" });
    expect(next.jar.size).toBe(0);
  });

  it("signs in, passes the guard, then signs out", async () => {
    expect(await login(creds)).toEqual({ ok: true });
    const token = next.jar.get("rq_session")!;
    const [session] = await db().select().from(sessions).where(eq(sessions.userId, userId));
    expect(session.tokenHash).toBe(sha256(token)); // the token itself is never stored

    expect((await requireAccess("verified")).id).toBe(userId);
    await expect(requireAccess("companion")).rejects.toThrow("notFound");
    await expect(requireAccess({ admin: ["editor"] })).rejects.toThrow("notFound");
    expect(await db().select().from(auditLog).where(eq(auditLog.actorId, userId))).toHaveLength(1);

    await logout();
    next.jar.set("rq_session", token); // a copied cookie must be useless after logout
    await expect(requireAccess("signed_in")).rejects.toThrow("redirect:/connexion");
  });

  it("ignores expired sessions and suspended users", async () => {
    await login(creds);
    await db().update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.userId, userId));
    expect(await getViewer()).toBeNull();

    await login(creds);
    expect(await getViewer()).not.toBeNull();
    await db().update(users).set({ suspendedAt: new Date() }).where(eq(users.id, userId));
    expect(await getViewer()).toBeNull();
    await db().update(users).set({ suspendedAt: null }).where(eq(users.id, userId));
  });

  it("lets only 5 of 20 simultaneous guesses be checked", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => login({ ...creds, code: "WRONGWRG" })));
    expect(results.filter((r) => !r.ok && r.code === "invalid")).toHaveLength(5);
    expect(results.filter((r) => !r.ok && r.code === "locked")).toHaveLength(15);
    expect(await login(creds)).toEqual({ ok: false, code: "locked" });
  });

  it("has a clean connection", async () => {
    await expect(db().execute(sql`select 1`)).resolves.toBeDefined();
  });
});
