/* Runs against a real, disposable database: set TEST_DATABASE_URL (see README). It empties the rafiqi_* tables, and
   drops and creates them again. */
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { apply } from "@/features/student/rules";
import { db } from "@/server/db/client";
import { aiCounters, rafiqiActions, rafiqiConversations, rafiqiMessages, rafiqiStates, rafiqiUsage } from "@/server/db/schema";
import { contract } from "./contract";
import { mysqlStore } from "./mysql";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const key = (id: string, byte: number) => `${id}:${Buffer.alloc(32, byte).toString("base64")}`;
const A = "11111111-1111-4111-8111-111111111111";
const up = () => migrate(db(), { migrationsFolder: "src/server/db/migrations" });

describe.skipIf(!url)("Rafiqi's store, in MySQL", () => {
  beforeAll(up);
  beforeEach(async () => {
    vi.stubEnv("RAFIQI_DATA_KEYS", key("a", 1));
    for (const t of [rafiqiActions, rafiqiConversations, rafiqiStates, rafiqiUsage, aiCounters]) await db().delete(t);
  });
  afterAll(() => { vi.unstubAllEnvs(); });
  contract(() => mysqlStore);

  const fill = async () => {
    const id = await mysqlStore.conversations.open(A, { lang: "fr" });
    await mysqlStore.conversations.append(A, id, { role: "user", content: "MARQUE message" });
    const a = (await mysqlStore.actions.propose(A, { type: "t", level: 1, params: { t: "MARQUE params" }, sendKey: "k", ttlMs: 60_000 }))!;
    await mysqlStore.actions.claim(A, a.id);
    await mysqlStore.actions.finish(A, a.id, "executed", "MARQUE result");
    await mysqlStore.states.change(A, (s) => apply(s, { op: "profile", profile: { residence: "MARQUE residence" } }));
    return id;
  };
  const raw = async () => JSON.stringify([await db().select().from(rafiqiMessages), await db().select().from(rafiqiActions), await db().select().from(rafiqiStates)]);

  it("writes nothing a person said in clear, and moves to a new key without a loss", async () => {
    const id = await fill();
    expect(await raw()).not.toContain("MARQUE");
    vi.stubEnv("RAFIQI_DATA_KEYS", `${key("A", 2)},${key("a", 1)}`); // differs by a capital letter only
    await mysqlStore.reseal();
    expect(await raw()).not.toContain("v1:a:");
    vi.stubEnv("RAFIQI_DATA_KEYS", key("A", 2));
    expect((await mysqlStore.conversations.read(A, id))![0].content).toBe("MARQUE message");
    expect((await mysqlStore.actions.list(A))[0]).toMatchObject({ params: { t: "MARQUE params" }, result: "MARQUE result" });
    expect((await mysqlStore.states.read(A)).profile.residence).toBe("MARQUE residence");
  });

  it("two server processes, 100 changes at once: none lost, none twice", async () => {
    vi.resetModules();
    const shared = globalThis as unknown as { rafiqiDb?: unknown };
    const first = shared.rafiqiDb;
    shared.rafiqiDb = undefined;
    const other = (await import("./mysql")).mysqlStore; // its own modules and its own connections
    await other.states.read(A);
    const second = shared.rafiqiDb as { $client: { end(): Promise<void> } };
    expect(second).not.toBe(first);
    // `db()` looks the pool up on each call, so hand each store its own as its calls start.
    const both = [first, second], stores = [mysqlStore, other];
    await Promise.all(Array.from({ length: 100 }, (_, i) => { shared.rafiqiDb = both[i % 2]; return stores[i % 2].states.change(A, (s) => apply(s, { op: "favourite", id: `f${i}`, on: true })); }));
    shared.rafiqiDb = first;
    await second.$client.end();
    const got = (await mysqlStore.states.read(A)).favourites;
    expect(got).toHaveLength(100);
    expect(new Set(got).size).toBe(100);
  }, 30_000);

  it("the migration has a way back, and can be applied again", async () => {
    const tables = async () => ((await db().execute(sql`show tables`))[0] as unknown as Record<string, string>[]).map((r) => Object.values(r)[0]);
    const before = await tables();
    expect(before.filter((t) => t.startsWith("rafiqi_"))).toHaveLength(5);
    const down = readFileSync("src/server/db/rollback/0007_rafiqi.sql", "utf8");
    const journal = JSON.parse(readFileSync("src/server/db/migrations/meta/_journal.json", "utf8")) as { entries: { tag: string; when: number }[] };
    expect(down).toContain(String(journal.entries.find((e) => e.tag === "0007_rafiqi")!.when));
    for (const statement of down.split("--> statement-breakpoint")) await db().execute(sql.raw(statement));
    expect(await tables()).toEqual(before.filter((t) => !t.startsWith("rafiqi_")));
    await up();
    expect(await tables()).toEqual(before);
    await fill();
    expect(await mysqlStore.conversations.list(A)).toHaveLength(1);
  }, 30_000);
});
