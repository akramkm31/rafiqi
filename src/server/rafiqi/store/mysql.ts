import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, lt, lte, ne, sql } from "drizzle-orm";
import type { MySqlColumn } from "drizzle-orm/mysql-core";
import { clean, emptyState, stateSchema, type StudentState } from "@/features/student/rules";
import { sweepCounters, take, transaction, type Tx } from "@/server/assistant/store";
import { isSealed, ring, seal, unseal } from "@/server/crypto/vault";
import { db } from "@/server/db/client";
import { rafiqiActions as actions, rafiqiConversations as conversations, rafiqiMessages as messages, rafiqiStates as states, rafiqiUsage as usage } from "@/server/db/schema";
import { encrypting } from "@/server/storage/data";
import { KEEP, type Action, type RafiqiStore } from "./types";

/* What a person wrote is sealed with the key of the rest of students' data. The context names the table and the row,
   so a value copied to another row does not open. JSON never looks like a sealed value: it is clear text only in
   development without a key. */
const wrap = (context: string, value: unknown) => {
  const json = JSON.stringify(value ?? null);
  return encrypting() ? seal("RAFIQI_DATA_KEYS", context, json) : json;
};
const unwrap = (context: string, text: string): unknown => {
  if (!isSealed(text) && process.env.NODE_ENV === "production") throw new Error("rafiqi: unsealed data");
  return JSON.parse(isSealed(text) ? unseal("RAFIQI_DATA_KEYS", context, text) : text);
};
const inState = (owner: string) => `rafiqi_state:${owner}`;
const inMessage = (conversation: string, id: string) => `rafiqi_message:${conversation}:${id}`;
const inParams = (owner: string, id: string) => `rafiqi_params:${owner}:${id}`;
const inResult = (owner: string, id: string) => `rafiqi_result:${owner}:${id}`;

const toState = (owner: string, row: { data: string } | undefined): StudentState => (row ? clean(unwrap(inState(owner), row.data)) : emptyState());

type ActionRow = typeof actions.$inferSelect;
const toAction = (a: ActionRow): Action => ({
  id: a.id, conversationId: a.conversationId, type: a.type, level: a.level, status: a.status,
  params: unwrap(inParams(a.userId, a.id), a.params), result: a.result === null ? null : unwrap(inResult(a.userId, a.id), a.result),
  createdAt: a.createdAt, expiresAt: a.expiresAt, confirmedAt: a.confirmedAt, executedAt: a.executedAt,
});
const mineAction = (owner: string, id: string) => and(eq(actions.userId, owner), eq(actions.id, id));
const mineConversation = (owner: string, id: string) => and(eq(conversations.userId, owner), eq(conversations.id, id));
/** A server that answers in whole seconds must not round an expiry date up. */
const second = (d: Date) => new Date(Math.floor(+d / 1000) * 1000);

async function lockConversation(tx: Tx, owner: string, id: string) {
  const [c] = await tx.select({ id: conversations.id }).from(conversations).where(mineConversation(owner, id)).for("update");
  return !!c;
}

export const mysqlStore: RafiqiStore = {
  states: {
    async read(owner) {
      const [row] = await db().select().from(states).where(eq(states.userId, owner));
      return toState(owner, row);
    },
    change: (owner, fn) => transaction(async (tx) => {
      // The row is the lock, so it has to exist first.
      await tx.insert(states).values({ userId: owner, data: wrap(inState(owner), emptyState()), updatedAt: new Date() }).onDuplicateKeyUpdate({ set: { userId: sql`${states.userId}` } });
      const [row] = await tx.select().from(states).where(eq(states.userId, owner)).for("update");
      const next = stateSchema.parse(fn(toState(owner, row)));
      await tx.update(states).set({ data: wrap(inState(owner), next), updatedAt: new Date() }).where(eq(states.userId, owner));
      return next;
    }),
    async erase(owner) { await db().delete(states).where(eq(states.userId, owner)); },
  },

  conversations: {
    async open(owner, { lang, channel = "text" }) {
      const id = randomUUID(), at = new Date();
      await db().insert(conversations).values({ id, userId: owner, lang, channel, startedAt: at, lastAt: at });
      return id;
    },
    append: (owner, conversationId, m) => transaction(async (tx) => {
      if (!(await lockConversation(tx, owner, conversationId))) return false;
      const [last] = await tx.select({ seq: sql<number>`coalesce(max(${messages.seq}), 0)`.mapWith(Number) }).from(messages).where(eq(messages.conversationId, conversationId));
      const id = randomUUID(), at = new Date();
      await tx.insert(messages).values({
        id, conversationId, seq: last.seq + 1, role: m.role, filtered: !!m.filtered,
        content: m.filtered ? null : wrap(inMessage(conversationId, id), m.content),
        toolsUsed: (m.toolsUsed ?? []).join(","), tokensIn: m.tokensIn ?? 0, tokensOut: m.tokensOut ?? 0, createdAt: at,
      });
      await tx.update(conversations).set({ lastAt: at }).where(eq(conversations.id, conversationId));
      return true;
    }),
    list: (owner) => db().select({ id: conversations.id, channel: conversations.channel, lang: conversations.lang, startedAt: conversations.startedAt, lastAt: conversations.lastAt })
      .from(conversations).where(eq(conversations.userId, owner)).orderBy(desc(conversations.lastAt)),
    async read(owner, id) {
      const [c] = await db().select({ id: conversations.id }).from(conversations).where(mineConversation(owner, id));
      if (!c) return undefined;
      const rows = await db().select().from(messages).where(eq(messages.conversationId, id)).orderBy(asc(messages.seq));
      return rows.map((m) => ({
        id: m.id, seq: m.seq, role: m.role, filtered: m.filtered, tokensIn: m.tokensIn, tokensOut: m.tokensOut, createdAt: m.createdAt,
        content: m.content === null ? null : (unwrap(inMessage(id, m.id), m.content) as string), toolsUsed: m.toolsUsed ? m.toolsUsed.split(",") : [],
      }));
    },
    erase: (owner, id) => transaction(async (tx) => {
      if (!(await lockConversation(tx, owner, id))) return false;
      // One being executed stays, or its key would be free and it could be done twice.
      await tx.delete(actions).where(and(eq(actions.conversationId, id), ne(actions.status, "executing")));
      await tx.delete(conversations).where(eq(conversations.id, id));
      return true;
    }),
  },

  actions: {
    propose: (owner, a, now = new Date()) => transaction(async (tx) => {
      if (a.conversationId && !(await lockConversation(tx, owner, a.conversationId))) return undefined;
      const id = randomUUID();
      await tx.insert(actions).values({
        id, userId: owner, conversationId: a.conversationId ?? null, sendKey: a.sendKey, type: a.type, level: a.level,
        params: wrap(inParams(owner, id), a.params), createdAt: now, expiresAt: second(new Date(+now + a.ttlMs)),
      }).onDuplicateKeyUpdate({ set: { id: sql`${actions.id}` } });
      const [row] = await tx.select().from(actions).where(and(eq(actions.userId, owner), eq(actions.sendKey, a.sendKey)));
      return toAction(row);
    }),
    async claim(owner, id, now = new Date()) {
      const [done] = await db().update(actions).set({ status: "executing", confirmedAt: now }).where(and(mineAction(owner, id), eq(actions.status, "pending"), gt(actions.expiresAt, now)));
      if (done.affectedRows !== 1) return undefined;
      const [row] = await db().select().from(actions).where(mineAction(owner, id));
      return row && toAction(row);
    },
    async finish(owner, id, outcome, result) {
      const [done] = await db().update(actions).set({ status: outcome, result: wrap(inResult(owner, id), result), executedAt: new Date() }).where(and(mineAction(owner, id), eq(actions.status, "executing")));
      return done.affectedRows === 1;
    },
    async cancel(owner, id) {
      const [done] = await db().update(actions).set({ status: "cancelled" }).where(and(mineAction(owner, id), eq(actions.status, "pending")));
      return done.affectedRows === 1;
    },
    list: async (owner) => (await db().select().from(actions).where(eq(actions.userId, owner)).orderBy(desc(actions.createdAt))).map(toAction),
  },

  usage: {
    reserve: (owner, day, max) => transaction(async (tx) => {
      await tx.insert(usage).values({ userId: owner, day }).onDuplicateKeyUpdate({ set: { userId: sql`${usage.userId}` } });
      const [done] = await tx.update(usage).set({ messages: sql`${usage.messages} + 1` }).where(and(eq(usage.userId, owner), eq(usage.day, day), lt(usage.messages, max)));
      return done.affectedRows === 1;
    }),
    async settle(owner, day, u) {
      await db().insert(usage).values({ userId: owner, day, ...u }).onDuplicateKeyUpdate({ set: {
        tokensIn: sql`${usage.tokensIn} + ${u.tokensIn}`, tokensOut: sql`${usage.tokensOut} + ${u.tokensOut}`, costMicroUsd: sql`${usage.costMicroUsd} + ${u.costMicroUsd}`,
      } });
    },
    async read(owner, day) {
      const [u] = await db().select().from(usage).where(and(eq(usage.userId, owner), eq(usage.day, day)));
      return { messages: u?.messages ?? 0, tokensIn: u?.tokensIn ?? 0, tokensOut: u?.tokensOut ?? 0, costMicroUsd: u?.costMicroUsd ?? 0 };
    },
    list: (owner) => db().select({ day: usage.day, messages: usage.messages, tokensIn: usage.tokensIn, tokensOut: usage.tokensOut, costMicroUsd: usage.costMicroUsd }).from(usage).where(eq(usage.userId, owner)).orderBy(asc(usage.day)),
  },

  async hit(key, max, until) {
    await sweepCounters(new Date());
    return max > 0 && transaction((tx) => take(tx, key, 1, max, until));
  },

  eraseOwner: (owner) => transaction(async (tx) => {
    await tx.delete(actions).where(eq(actions.userId, owner));
    await tx.delete(conversations).where(eq(conversations.userId, owner)); // and their messages
    await tx.delete(states).where(eq(states.userId, owner));
    await tx.delete(usage).where(eq(usage.userId, owner));
  }),

  async owners() {
    const lists = await Promise.all([states.userId, conversations.userId, actions.userId, usage.userId].map((column: MySqlColumn) => db().selectDistinct({ owner: sql<string>`${column}` }).from(column.table)));
    return [...new Set(lists.flat().map((r) => r.owner))];
  },

  async expire(now = new Date()) {
    await db().delete(conversations).where(lt(conversations.lastAt, new Date(+now - KEEP.conversations)));
    await db().delete(actions).where(lt(actions.createdAt, new Date(+now - KEEP.actions)));
    await db().update(actions).set({ status: "expired" }).where(and(eq(actions.status, "pending"), lte(actions.expiresAt, now)));
    await db().delete(usage).where(lt(usage.day, new Date(+now - KEEP.usage).toISOString().slice(0, 10)));
  },

  async reseal() {
    if (!encrypting()) return;
    const prefix = `v1:${ring("RAFIQI_DATA_KEYS")!.current}:`;
    // Binary: two key names may differ only by a capital letter.
    const old = (column: MySqlColumn) => sql`binary left(${column}, ${prefix.length}) <> ${prefix}`;
    const redo = (context: string, text: string) => wrap(context, unwrap(context, text));
    // Written only if the value is still the one that was read: a change made meanwhile is already under the new key.
    for (const r of await db().select().from(states).where(old(states.data)))
      await db().update(states).set({ data: redo(inState(r.userId), r.data) }).where(and(eq(states.userId, r.userId), eq(states.data, r.data)));
    const pages = async <R extends { id: string }>(next: () => Promise<R[]>, write: (r: R) => Promise<unknown>) => {
      for (let rows = await next(); rows.length; rows = await next()) for (const r of rows) await write(r);
    };
    await pages(() => db().select().from(messages).where(old(messages.content)).limit(200),
      (m) => db().update(messages).set({ content: redo(inMessage(m.conversationId, m.id), m.content!) }).where(eq(messages.id, m.id)));
    await pages(() => db().select().from(actions).where(old(actions.params)).limit(200),
      (a) => db().update(actions).set({ params: redo(inParams(a.userId, a.id), a.params) }).where(eq(actions.id, a.id)));
    await pages(() => db().select().from(actions).where(old(actions.result)).limit(200),
      (a) => db().update(actions).set({ result: redo(inResult(a.userId, a.id), a.result!) }).where(eq(actions.id, a.id)));
  },
};
