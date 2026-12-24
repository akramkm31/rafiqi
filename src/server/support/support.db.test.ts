/* Help requests and the team inbox against a real, disposable database (TEST_DATABASE_URL).
   Creates its own rows and removes them afterwards. */
import { execFileSync } from "node:child_process";
import { eq, inArray, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { myTickets, replyToTicket, sendTicket } from "@/features/support/actions";
import type { Receipt } from "@/features/support/schema";
import { answerTicket, closeTicket, publishOfferAction, teamSignIn } from "@/features/team/actions";
import { codeAt, STEP_SECONDS } from "../auth/totp";
import { getViewer } from "../auth/session";
import { db } from "../db/client";
import { auditLog, loginAttempts, tickets, users } from "../db/schema";
import { addStudentReply, addTeamReply, inbox, ticketForTeam } from "./store";

const next = vi.hoisted(() => ({ jar: new Map<string, string>(), ip: "" }));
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
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
process.env.RAFIQI_TOTP_KEYS = `t:${Buffer.alloc(32, 9).toString("base64")}`; // a test key

const run = Date.now().toString(36);
next.ip = `test-${run}`;
const made: Receipt[] = [];
const staff: string[] = [];

/** Creates a team account with the real command, so the script and the server agree on the formats. */
function addMember(identifier: string, role: string) {
  const out = execFileSync(process.execPath, ["scripts/add-team-member.mjs", identifier, "Test", "Team", role], {
    env: { ...process.env, DATABASE_URL: url }, encoding: "utf8",
  });
  const code = out.match(/Personal code\s+(\S+)/)![1];
  const secret = out.match(/Authenticator key\s+(\S+)/)![1];
  staff.push(identifier.toUpperCase());
  return { identifier, code, secret };
}

async function signIn(who: ReturnType<typeof addMember>, otp = codeAt(who.secret, Math.floor(Date.now() / 1000 / STEP_SECONDS))) {
  next.jar.clear();
  const form = new FormData();
  form.set("identifier", who.identifier);
  form.set("code", who.code);
  form.set("otp", otp);
  return teamSignIn(null, form);
}

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

async function send(input: Parameters<typeof sendTicket>[0]) {
  const res = await sendTicket(input);
  if (!res.ok) throw new Error(res.code);
  made.push(res.receipt);
  return res.receipt;
}

describe.skipIf(!url)("help requests and team inbox against a real database", () => {
  beforeAll(async () => {
    await migrate(db(), { migrationsFolder: "src/server/db/migrations" });
    await db().delete(loginAttempts); // the send limit of an earlier run
  });

  afterAll(async () => {
    if (made.length) await db().delete(tickets).where(inArray(tickets.id, made.map((r) => r.id)));
    if (staff.length) {
      const rows = await db().select({ id: users.id }).from(users).where(inArray(users.matricule, staff));
      if (rows.length) await db().delete(auditLog).where(inArray(auditLog.actorId, rows.map((r) => r.id)));
      await db().delete(users).where(inArray(users.matricule, staff));
    }
  });

  it("stores a message and shows it only to the holder of its token", async () => {
    const receipt = await send({ kind: "help", category: "safety", message: "مساعدة من فضلكم", name: "Amina", lang: "ar" });
    const [mine] = await myTickets([receipt]);
    expect(mine).toMatchObject({ status: "sent", kind: "help", thread: [{ fromTeam: false, body: "مساعدة من فضلكم" }] });
    const [row] = await db().select().from(tickets).where(eq(tickets.id, receipt.id));
    expect(row.urgent).toBe(true);
    expect(row.accessTokenHash).not.toContain(receipt.token);

    const stolenId = { id: receipt.id, token: "x".repeat(43) };
    expect(await myTickets([stolenId])).toEqual([]);
    expect(await replyToTicket({ ...stolenId, message: "not mine" })).toEqual({ ok: false, code: "unknown" });
  });

  it("refuses an empty or oversized message", async () => {
    expect(await sendTicket({ kind: "help", category: "other", message: "  ", lang: "fr" })).toEqual({ ok: false, code: "validation" });
    expect(await sendTicket({ kind: "help", category: "other", message: "a".repeat(2001), lang: "fr" })).toEqual({ ok: false, code: "validation" });
  });

  it("lets a team member sign in once per code, answer and close", async () => {
    const receipt = await send({ kind: "help", category: "housing", message: "Ma résidence ?", lang: "fr" });
    const support = addMember(`SUP-${run}`, "support");
    const step = Math.floor(Date.now() / 1000 / STEP_SECONDS);
    const otp = codeAt(support.secret, step);

    await expect(signIn(support, otp)).rejects.toThrow("redirect:/equipe");
    expect((await getViewer())?.secondFactor).toBe(true);
    expect(await signIn(support, otp)).toBe("Identifiant ou code incorrect."); // the same code again
    expect(await getViewer()).toBeNull();

    await expect(signIn(support, codeAt(support.secret, step + 1))).rejects.toThrow("redirect:/equipe");
    await answerTicket(form({ id: receipt.id, message: "Va au bureau de la résidence." }));
    let [mine] = await myTickets([receipt]);
    expect(mine.status).toBe("answered");
    expect(mine.thread.at(-1)).toMatchObject({ fromTeam: true, body: "Va au bureau de la résidence." });

    expect(await replyToTicket({ ...receipt, message: "Merci" })).toEqual({ ok: true });
    expect((await myTickets([receipt]))[0].status).toBe("sent"); // back in the queue

    await expect(closeTicket(form({ id: receipt.id }))).rejects.toThrow("redirect:/equipe");
    [mine] = await myTickets([receipt]);
    expect(mine.status).toBe("closed");
  });

  it("keeps harassment reports to moderators", async () => {
    const receipt = await send({ kind: "harassment", category: "other", message: "Un incident grave", lang: "fr" });
    const support = addMember(`SUP2-${run}`, "support");
    const moderator = addMember(`MOD-${run}`, "moderator");

    await expect(signIn(support)).rejects.toThrow("redirect:/equipe");
    const asSupport = (await getViewer())!;
    expect((await inbox(asSupport, false)).map((t) => t.id)).not.toContain(receipt.id);
    expect(await ticketForTeam(asSupport, receipt.id)).toBeUndefined();
    await expect(answerTicket(form({ id: receipt.id, message: "no" }))).rejects.toThrow("not allowed");

    await expect(signIn(moderator)).rejects.toThrow("redirect:/equipe");
    expect((await inbox((await getViewer())!, false)).map((t) => t.id)).toContain(receipt.id);
  });

  it("keeps health matters to moderators too, whatever category they were sent under", async () => {
    const health = await send({ kind: "help", category: "health", message: "Un rendez-vous", lang: "fr" });
    const worded = await send({ kind: "help", category: "other", message: "Je suis enceinte", lang: "fr" });
    const support = addMember(`SUP3-${run}`, "support");

    await expect(signIn(support)).rejects.toThrow("redirect:/equipe");
    const viewer = (await getViewer())!;
    const listed = (await inbox(viewer, false)).map((t) => t.id);
    for (const { id } of [health, worded]) {
      expect(listed).not.toContain(id);
      expect(await ticketForTeam(viewer, id)).toBeUndefined();
      await expect(closeTicket(form({ id }))).rejects.toThrow("not allowed");
    }
  });

  it("checks the right again inside the change: a request that became confidential is not touched", async () => {
    const receipt = await send({ kind: "help", category: "housing", message: "Ma chambre", lang: "fr" });
    const support = addMember(`SUP4-${run}`, "support");
    await expect(signIn(support)).rejects.toThrow("redirect:/equipe");
    const viewer = (await getViewer())!;
    expect(await ticketForTeam(viewer, receipt.id)).toBeDefined();
    await addStudentReply(receipt, "Le gardien me harcèle");
    expect(await addTeamReply(viewer, receipt.id, "vu trop tard")).toBe(false);
    expect((await myTickets([receipt]))[0].thread).toHaveLength(2);
  });

  it("undoes the change when its line cannot be written to the audit log", async () => {
    const receipt = await send({ kind: "help", category: "housing", message: "Ma chambre", lang: "fr" });
    const support = addMember(`SUP5-${run}`, "support");
    await expect(signIn(support)).rejects.toThrow("redirect:/equipe");
    await db().execute(sql`rename table audit_log to audit_log_away`);
    try {
      await expect(answerTicket(form({ id: receipt.id, message: "sans trace" }))).rejects.toThrow();
    } finally {
      await db().execute(sql`rename table audit_log_away to audit_log`);
    }
    expect((await myTickets([receipt]))[0]).toMatchObject({ status: "sent", thread: [{ fromTeam: false }] });
  });

  it("keeps publishing offers to super administrators, as in /administration", async () => {
    const receipt = await send({ kind: "help", category: "offer_housing", message: "Une chambre à louer", name: "Agence", contact: "0550 12 34 56", lang: "fr" });
    const offer = { ticketId: receipt.id, category: "offer_housing", title: "Chambre", description: "Une chambre près du campus.", city: "Oran", price: "", contact: "0550 12 34 56", checked: "on", agreed: "on" };
    for (const [id, role] of [[`SUP6-${run}`, "support"], [`MOD2-${run}`, "moderator"]]) {
      await expect(signIn(addMember(id, role))).rejects.toThrow("redirect:/equipe");
      await expect(publishOfferAction(form(offer))).rejects.toThrow("notFound");
    }
    await expect(signIn(addMember(`BOSS-${run}`, "super"))).rejects.toThrow("redirect:/equipe");
    await publishOfferAction(form(offer));
  });

  it("refuses team actions without a session", async () => {
    const receipt = await send({ kind: "obstacle", category: "lift", message: "Bâtiment B, ascenseur", lang: "fr" });
    next.jar.clear();
    await expect(answerTicket(form({ id: receipt.id, message: "intrus" }))).rejects.toThrow("redirect:/connexion");
    expect((await myTickets([receipt]))[0].thread).toHaveLength(1);
  });
});
