import { expect, it } from "vitest";
import { apply } from "@/features/student/rules";
import type { RafiqiStore } from "./types";

/** What any store must do. Run on the memory one (store.test.ts) and on a real database (store.db.test.ts). */
export function contract(make: () => RafiqiStore) {
  const DAY = 86_400_000;
  const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
  const proposal = (sendKey = "k1", x = {}) => ({ type: "reminder.add", level: 1 as const, params: { title: "Examen" }, sendKey, ttlMs: 600_000, ...x });
  const fav = (id: string, on = true) => ({ op: "favourite" as const, id, on });

  it("keeps each student's state apart, and nothing of a change that throws", async () => {
    const s = make();
    await s.states.change(A, (x) => apply(x, fav("a")));
    expect((await s.states.read(A)).favourites).toEqual(["a"]);
    expect((await s.states.read(B)).favourites).toEqual([]);
    await expect(s.states.change(A, () => { throw new Error("no"); })).rejects.toThrow();
    expect((await s.states.read(A)).favourites).toEqual(["a"]);
    await s.states.erase(A);
    expect((await s.states.read(A)).favourites).toEqual([]);
  });

  it("loses no change made at the same time", async () => {
    const s = make();
    await Promise.all(Array.from({ length: 30 }, (_, i) => s.states.change(A, (x) => apply(x, fav(`f${i}`)))));
    expect((await s.states.read(A)).favourites).toHaveLength(30);
  });

  it("orders messages, and stores nothing of a filtered one", async () => {
    const s = make(), id = await s.conversations.open(A, { lang: "fr" });
    expect(await s.conversations.append(A, id, { role: "user", content: "Bonjour" })).toBe(true);
    // @ts-expect-error the type refuses a text; so does the store
    await s.conversations.append(A, id, { role: "user", filtered: true, content: "SECRET" });
    await Promise.all(Array.from({ length: 10 }, (_, i) => s.conversations.append(A, id, { role: "assistant", content: `m${i}`, toolsUsed: ["guides", "places"], tokensIn: 3 })));
    const got = (await s.conversations.read(A, id))!;
    expect(got.map((m) => m.seq)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(got[0]).toMatchObject({ role: "user", content: "Bonjour", filtered: false });
    expect(got[1]).toMatchObject({ content: null, filtered: true });
    expect(got[2]).toMatchObject({ toolsUsed: ["guides", "places"], tokensIn: 3 });
    expect(JSON.stringify(got)).not.toContain("SECRET");
  });

  it("another student's conversation or action does not exist", async () => {
    const s = make(), id = await s.conversations.open(A, { lang: "fr" });
    const action = (await s.actions.propose(A, proposal()))!;
    expect(await s.conversations.append(B, id, { role: "user", content: "x" })).toBe(false);
    expect(await s.conversations.read(B, id)).toBeUndefined();
    expect(await s.conversations.erase(B, id)).toBe(false);
    expect(await s.conversations.list(B)).toEqual([]);
    expect(await s.actions.claim(B, action.id)).toBeUndefined();
    expect(await s.actions.cancel(B, action.id)).toBe(false);
    expect(await s.actions.propose(B, proposal("k2", { conversationId: id }))).toBeUndefined();
    expect(await s.actions.list(B)).toEqual([]);
    expect(await s.conversations.read(A, id)).toEqual([]);
  });

  it("an action is proposed once per key and executed once", async () => {
    const s = make();
    const made = await Promise.all(Array.from({ length: 10 }, () => s.actions.propose(A, proposal())));
    expect(new Set(made.map((a) => a!.id)).size).toBe(1);
    // The same key of another student is another action.
    expect((await s.actions.propose(B, proposal()))!.id).not.toBe(made[0]!.id);
    const id = made[0]!.id;
    expect(await s.actions.finish(A, id, "executed", {})).toBe(false);
    const claims = await Promise.all(Array.from({ length: 10 }, () => s.actions.claim(A, id)));
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(claims.find(Boolean)).toMatchObject({ status: "executing", params: { title: "Examen" } });
    expect(await s.actions.cancel(A, id)).toBe(false);
    expect(await s.actions.finish(A, id, "executed", { ok: 1 })).toBe(true);
    expect(await s.actions.finish(A, id, "refused", {})).toBe(false);
    expect(await s.actions.list(A)).toMatchObject([{ status: "executed", result: { ok: 1 } }]);
  });

  it("an action too old, or cancelled, is not executed", async () => {
    const s = make(), now = Date.now();
    const old = (await s.actions.propose(A, proposal("old"), new Date(now - 700_000)))!;
    expect(await s.actions.claim(A, old.id)).toBeUndefined();
    const no = (await s.actions.propose(A, proposal("no")))!;
    expect(await s.actions.cancel(A, no.id)).toBe(true);
    expect(await s.actions.claim(A, no.id)).toBeUndefined();
    await s.expire();
    expect((await s.actions.list(A)).map((a) => a.status).sort()).toEqual(["cancelled", "expired"]);
  });

  it("counts messages up to the limit, and what they cost", async () => {
    const s = make(), day = new Date().toISOString().slice(0, 10);
    const taken = await Promise.all(Array.from({ length: 12 }, () => s.usage.reserve(A, day, 5)));
    expect(taken.filter(Boolean)).toHaveLength(5);
    await Promise.all([1, 2, 3].map((n) => s.usage.settle(A, day, { tokensIn: n, tokensOut: 1, costMicroUsd: 10 })));
    expect(await s.usage.read(A, day)).toEqual({ messages: 5, tokensIn: 6, tokensOut: 3, costMicroUsd: 30 });
    expect(await s.usage.list(A)).toHaveLength(1);
    expect((await s.usage.read(B, day)).messages).toBe(0);
    const until = new Date(Date.now() + 60_000);
    const hits = await Promise.all(Array.from({ length: 12 }, () => s.hit("test", 5, until)));
    expect(hits.filter(Boolean)).toHaveLength(5);
  });

  it("forgets a conversation after 30 days and one the student erases, with its messages and actions", async () => {
    const s = make(), id = await s.conversations.open(A, { lang: "ar" });
    await s.actions.propose(A, proposal("k", { conversationId: id }));
    await s.expire(new Date(Date.now() + 29 * DAY));
    expect(await s.conversations.list(A)).toHaveLength(1);
    expect(await s.conversations.erase(A, id)).toBe(true);
    expect(await s.conversations.read(A, id)).toBeUndefined();
    expect(await s.actions.list(A)).toEqual([]);
    await s.conversations.open(A, { lang: "ar" });
    await s.actions.propose(A, proposal("k3"));
    await s.usage.reserve(A, new Date().toISOString().slice(0, 10), 5);
    await s.states.change(A, (x) => apply(x, fav("a")));
    await s.expire(new Date(Date.now() + 33 * DAY));
    expect([await s.conversations.list(A), await s.actions.list(A), await s.usage.list(A)]).toEqual([[], [], []]);
    expect((await s.states.read(A)).favourites).toEqual(["a"]);
  });

  it("erases everything of one student and nothing of another", async () => {
    const s = make();
    for (const who of [A, B]) {
      const id = await s.conversations.open(who, { lang: "en" });
      await s.conversations.append(who, id, { role: "user", content: "hi" });
      await s.actions.propose(who, proposal("k", { conversationId: id }));
      await s.states.change(who, (x) => apply(x, fav("a")));
      await s.usage.reserve(who, "2026-12-25", 5);
    }
    expect((await s.owners()).sort()).toEqual([A, B]);
    await s.eraseOwner(A);
    expect(await s.owners()).toEqual([B]);
    expect(await s.conversations.list(B)).toHaveLength(1);
  });
}
