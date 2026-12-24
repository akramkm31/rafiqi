/* Runs against a real, disposable database: set TEST_DATABASE_URL (see README). It empties the stored_* tables. */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db/client";
import { storedCollections, storedRecords } from "@/server/db/schema";
import { createStore } from "./store";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

describe.skipIf(!url)("RAF-11: storage in MySQL", () => {
  let dir = "", old = "";
  type D = { people: { id: string; name: string }[] };
  const store = createStore<D>({ name: "people", lists: ["people"], lock: "people-lock" });
  beforeAll(async () => { await migrate(db(), { migrationsFolder: "src/server/db/migrations" }); });
  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "mysql-"));
    old = path.join(dir, "people.json");
    vi.stubEnv("RAFIQI_DATA_DIR", dir); vi.stubEnv("RAFIQI_STORE", "mysql"); vi.stubEnv("RAFIQI_DATA_KEYS", `a:${Buffer.alloc(32, 1).toString("base64")}`);
    await db().delete(storedRecords); await db().delete(storedCollections);
  });
  afterAll(async () => { vi.unstubAllEnvs(); await db().delete(storedRecords); await db().delete(storedCollections); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("imports the files once, encrypted, and loses nothing when changes arrive together", async () => {
    writeFileSync(old, JSON.stringify({ people: [{ id: "1", name: "Amina" }] }));
    await Promise.all(Array.from({ length: 20 }, (_, i) => store.change((d) => { d.people.push({ id: `n${i}`, name: `Name${i}` }); })));
    expect((await store.read()).people).toHaveLength(21);
    expect(existsSync(old)).toBe(false);
    const rows = JSON.stringify(await db().select().from(storedRecords));
    expect(rows).toContain("v1:a:");
    expect(rows).not.toMatch(/Amina|Name1/);
  });

  it("a refused change leaves nothing behind", async () => {
    await store.change((d) => { d.people.push({ id: "1", name: "Amina" }); });
    await expect(store.change((d) => { d.people.push({ id: "2", name: "x" }); throw new Error("no"); })).rejects.toThrow("no");
    expect((await store.read()).people.map((p) => p.id)).toEqual(["1"]);
  });
});
