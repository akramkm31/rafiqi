import { randomUUID } from "node:crypto";
import { emptyState, type StudentState } from "@/features/student/rules";
import { KEEP, type Action, type Conversation, type Message, type RafiqiStore, type Usage } from "./types";

/**
 * For tests only: it is lost with the process, and the host runs several. Every change is made without waiting in
 * the middle, so it is as alone as a transaction. Same rules as mysql.ts, checked by the same tests.
 */
export function memoryStore(): RafiqiStore {
  type Owned<T> = T & { owner: string };
  const states = new Map<string, StudentState>();
  const conversations = new Map<string, Owned<Conversation> & { messages: Message[] }>();
  const actions = new Map<string, Owned<Action> & { sendKey: string }>();
  const usage = new Map<string, Usage>();
  const hits = new Map<string, { n: number; until: number }>();
  const mine = <T extends { owner: string }>(from: Map<string, T>, owner: string, id: string) => { const x = from.get(id); return x?.owner === owner ? x : undefined; };
  const pub = (from: Owned<Action> & { sendKey: string }): Action => {
    const { owner, sendKey, ...a } = structuredClone(from);
    void owner; void sendKey;
    return a;
  };
  const copy = (s: StudentState | undefined) => structuredClone(s ?? emptyState());
  const none = (): Usage => ({ messages: 0, tokensIn: 0, tokensOut: 0, costMicroUsd: 0 });
  const dropConversation = (id: string, withActions: boolean) => {
    conversations.delete(id);
    for (const [k, a] of actions) if (a.conversationId === id) { if (withActions && a.status !== "executing") actions.delete(k); else a.conversationId = null; }
  };

  return {
    states: {
      read: async (owner) => copy(states.get(owner)),
      change: async (owner, fn) => { const next = fn(copy(states.get(owner))); states.set(owner, copy(next)); return copy(next); },
      erase: async (owner) => { states.delete(owner); },
    },
    conversations: {
      async open(owner, { lang, channel = "text" }) {
        const id = randomUUID(), at = new Date();
        conversations.set(id, { id, owner, lang, channel, startedAt: at, lastAt: at, messages: [] });
        return id;
      },
      async append(owner, id, m) {
        const c = mine(conversations, owner, id);
        if (!c) return false;
        const at = new Date();
        c.messages.push({ id: randomUUID(), seq: c.messages.length + 1, role: m.role, content: m.filtered ? null : m.content, filtered: !!m.filtered, toolsUsed: m.toolsUsed ?? [], tokensIn: m.tokensIn ?? 0, tokensOut: m.tokensOut ?? 0, createdAt: at });
        c.lastAt = at;
        return true;
      },
      list: async (owner) => [...conversations.values()].filter((c) => c.owner === owner).map(({ id, channel, lang, startedAt, lastAt }) => ({ id, channel, lang, startedAt, lastAt })).sort((a, b) => +b.lastAt - +a.lastAt),
      read: async (owner, id) => { const c = mine(conversations, owner, id); return c && structuredClone(c.messages); },
      async erase(owner, id) { if (!mine(conversations, owner, id)) return false; dropConversation(id, true); return true; },
    },
    actions: {
      async propose(owner, a, now = new Date()) {
        if (a.conversationId && !mine(conversations, owner, a.conversationId)) return undefined;
        const known = [...actions.values()].find((x) => x.owner === owner && x.sendKey === a.sendKey);
        if (known) return pub(known);
        const made = { id: randomUUID(), owner, sendKey: a.sendKey, conversationId: a.conversationId ?? null, type: a.type, level: a.level, params: structuredClone(a.params), status: "pending" as const, result: null, createdAt: now, expiresAt: new Date(+now + a.ttlMs), confirmedAt: null, executedAt: null };
        actions.set(made.id, made);
        return pub(made);
      },
      async claim(owner, id, now = new Date()) {
        const a = mine(actions, owner, id);
        if (!a || a.status !== "pending" || a.expiresAt <= now) return undefined;
        a.status = "executing"; a.confirmedAt = now;
        return pub(a);
      },
      async finish(owner, id, outcome, result) {
        const a = mine(actions, owner, id);
        if (a?.status !== "executing") return false;
        a.status = outcome; a.result = structuredClone(result); a.executedAt = new Date();
        return true;
      },
      async cancel(owner, id) { const a = mine(actions, owner, id); if (a?.status !== "pending") return false; a.status = "cancelled"; return true; },
      list: async (owner) => [...actions.values()].filter((a) => a.owner === owner).map(pub).sort((a, b) => +b.createdAt - +a.createdAt),
    },
    usage: {
      async reserve(owner, day, max) {
        const u = usage.get(`${owner}|${day}`) ?? none();
        if (u.messages >= max) return false;
        usage.set(`${owner}|${day}`, { ...u, messages: u.messages + 1 });
        return true;
      },
      async settle(owner, day, used) {
        const u = usage.get(`${owner}|${day}`) ?? none();
        usage.set(`${owner}|${day}`, { messages: u.messages, tokensIn: u.tokensIn + used.tokensIn, tokensOut: u.tokensOut + used.tokensOut, costMicroUsd: u.costMicroUsd + used.costMicroUsd });
      },
      read: async (owner, day) => ({ ...(usage.get(`${owner}|${day}`) ?? none()) }),
      list: async (owner) => [...usage].filter(([k]) => k.startsWith(`${owner}|`)).map(([k, u]) => ({ day: k.split("|")[1], ...u })),
    },
    async hit(key, max, until) {
      const h = hits.get(key) ?? { n: 0, until: +until };
      if (h.n >= max) return false;
      hits.set(key, { ...h, n: h.n + 1 });
      return true;
    },
    async eraseOwner(owner) {
      states.delete(owner);
      for (const c of [...conversations.values()]) if (c.owner === owner) conversations.delete(c.id);
      for (const a of [...actions.values()]) if (a.owner === owner) actions.delete(a.id);
      for (const k of [...usage.keys()]) if (k.startsWith(`${owner}|`)) usage.delete(k);
    },
    owners: async () => [...new Set([...states.keys(), ...[...conversations.values(), ...actions.values()].map((x) => x.owner), ...[...usage.keys()].map((k) => k.split("|")[0])])],
    async expire(now = new Date()) {
      for (const c of [...conversations.values()]) if (+c.lastAt < +now - KEEP.conversations) dropConversation(c.id, false);
      for (const a of [...actions.values()]) {
        if (+a.createdAt < +now - KEEP.actions) actions.delete(a.id);
        else if (a.status === "pending" && a.expiresAt <= now) a.status = "expired";
      }
      const oldest = new Date(+now - KEEP.usage).toISOString().slice(0, 10);
      for (const k of [...usage.keys()]) if (k.split("|")[1] < oldest) usage.delete(k);
    },
    async reseal() {},
  };
}
