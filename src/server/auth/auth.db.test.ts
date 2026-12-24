/* Runs against a real, disposable database: set TEST_DATABASE_URL (npm run test:db explains).
   Skipped otherwise. It creates its own rows and removes them afterwards. */
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../db/client";
import { auditLog, loginAttempts, sessions, universities, users } from "../db/schema";
import { requireAccess } from "../guard";
import { audit } from "../audit";
import { sha256 } from "./codes";
import { createSession, destroySession, getViewer } from "./session";
import { loginStore } from "./store";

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

const matricule = `TEST${Date.now()}`;
const arabicName = "جامعة وهران";
let userId = "";
let universityId = "";

describe.skipIf(!url)("sessions and limits against a real database", () => {
  beforeAll(async () => {
    await migrate(db(), { migrationsFolder: "src/server/db/migrations" });
    const [u] = await db().insert(universities).values({ nameFr: "Université test", nameAr: arabicName, nameEn: "Test university" }).$returningId();
    universityId = u.id;
    const [s] = await db().insert(users).values({
      matricule, firstName: "Test", lastName: "Student", universityId, accountStatus: "verified",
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

  it("opens a session, passes the guard, then ends it", async () => {
    await createSession(userId);
    const token = next.jar.get("rq_session")!;
    const [session] = await db().select().from(sessions).where(eq(sessions.userId, userId));
    expect(session.tokenHash).toBe(sha256(token)); // the token itself is never stored

    expect((await requireAccess("verified")).id).toBe(userId);
    await expect(requireAccess("companion")).rejects.toThrow("notFound");
    await expect(requireAccess({ admin: ["editor"] })).rejects.toThrow("notFound");

    await destroySession();
    next.jar.set("rq_session", token); // a copied cookie must be useless after logout
    await expect(requireAccess("signed_in")).rejects.toThrow("redirect:/connexion");
  });

  it("ignores expired sessions and suspended users", async () => {
    await createSession(userId);
    await db().update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.userId, userId));
    expect(await getViewer()).toBeNull();

    await createSession(userId);
    expect(await getViewer()).not.toBeNull();
    await db().update(users).set({ suspendedAt: new Date() }).where(eq(users.id, userId));
    expect(await getViewer()).toBeNull();
    await db().update(users).set({ suspendedAt: null }).where(eq(users.id, userId));
  });

  it("ends a session even when nothing can be written to the audit log", async () => {
    await createSession(userId);
    const token = next.jar.get("rq_session")!;
    await db().execute(sql`rename table audit_log to audit_log_away`);
    try {
      await expect(audit({ actorId: userId, action: "probe" })).rejects.toThrow();
      await destroySession();
    } finally {
      await db().execute(sql`rename table audit_log_away to audit_log`);
    }
    next.jar.set("rq_session", token);
    expect(await getViewer()).toBeNull();
  });

  it("lets only 5 of 20 simultaneous tries through", async () => {
    const key = sha256("db-test");
    const results = await Promise.all(Array.from({ length: 20 }, () => loginStore.hit(key, 5, new Date())));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(await loginStore.hit(key, 5, new Date())).toBe(false);
  });

  it("has a clean connection", async () => {
    await expect(db().execute(sql`select 1`)).resolves.toBeDefined();
  });
});
