import "server-only";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { storedCollections, storedRecords } from "@/server/db/schema";
import { withLock } from "@/server/friends/lock";
import { ring } from "@/server/crypto/vault";
import { dataDir, encrypting, exists } from "./data";
import { loadFile, movedMark, parseEntries, retireFile, run, toEntry, type Config, type Entries, type Entry, type Lists, type Snapshot } from "./store";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];
type Seqs = Map<string, number>;
const keyOf = (list: string, id: string) => `${list}:${id}`;
const stampOf = (version: number) => `${version}:${encrypting() ? ring("RAFIQI_DATA_KEYS")!.current : "clear"}`;

/** What this process last read, reused while the version in the database is the same. */
const known = new Map<string, Snapshot<Lists> & { seqs: Seqs }>();

async function rows(from: Tx, c: Config): Promise<{ entries: Entries; seqs: Seqs }> {
  const all = await from.select().from(storedRecords).where(eq(storedRecords.collection, c.name)).orderBy(asc(storedRecords.seq));
  const entries: Entries = Object.fromEntries(c.lists.map((l) => [l, [] as Entry[]]));
  const seqs: Seqs = new Map();
  for (const r of all) {
    entries[r.list]?.push(toEntry(c, r.list, JSON.parse(r.data) as { id: string }));
    seqs.set(keyOf(r.list, r.id), r.seq);
  }
  return { entries, seqs };
}

/** Reads the version first: the records are fetched and decrypted again only when something changed. */
export async function loadMysql<D extends Lists>(c: Config): Promise<Snapshot<D>> {
  const [head] = await db().select().from(storedCollections).where(eq(storedCollections.name, c.name)).limit(1);
  if (!head?.version) {
    await changeMysql<D, void>(c, undefined, () => {}); // first use: imports the file
    return loadMysql(c);
  }
  const cached = known.get(c.name);
  if (cached?.stamp === stampOf(head.version)) return cached as unknown as Snapshot<D>;
  return db().transaction(async (tx) => {
    const [now] = await tx.select().from(storedCollections).where(eq(storedCollections.name, c.name)).limit(1);
    const { entries, seqs } = await rows(tx, c);
    const snapshot = { stamp: stampOf(now.version), entries, seqs, data: parseEntries<D>(entries) };
    known.set(c.name, snapshot);
    return snapshot;
  }, { isolationLevel: "repeatable read" });
}

/** New records go before or after the ones that keep their place, as in the list. */
function place(all: Entry[], list: string, seqs: Seqs): Seqs {
  const out: Seqs = new Map();
  const had = all.map((e) => seqs.get(keyOf(list, e.id)));
  const first = had.findIndex((s) => s !== undefined);
  let last = first < 0 ? 0 : had[first]! - first - 1;
  for (const [i, e] of all.entries()) {
    last = had[i] !== undefined && had[i]! > last ? had[i]! : last + 1;
    out.set(e.id, last);
  }
  return out;
}

async function attempt<D extends Lists, T>(c: Config, prepare: ((d: D) => void) | undefined, fn: (d: D) => T): Promise<{ finish: () => T; imported: boolean }> {
  return db().transaction(async (tx) => {
    // The row is the lock of the whole collection, held until the end of the transaction.
    await tx.insert(storedCollections).values({ name: c.name, version: 0 }).onDuplicateKeyUpdate({ set: { name: sql`name` } });
    const [head] = await tx.select().from(storedCollections).where(eq(storedCollections.name, c.name)).for("update");
    const importing = head.version === 0;
    if (importing && (await exists(movedMark(c)))) throw new Error(`storage: ${c.name} was moved to MySQL but this database is empty`);
    const cached = known.get(c.name);
    const { entries: before, seqs } = !importing && cached?.stamp === stampOf(head.version) ? cached : importing ? { entries: (await loadFile<D>(c)).entries, seqs: new Map() as Seqs } : await rows(tx, c);
    const result = run<D, T>(c, before, prepare, fn);
    if (!result.changed && !importing) return { finish: result.finish, imported: false };
    for (const list of c.lists) {
      const next = result.entries[list];
      const kept = new Set(next.map((e) => e.id));
      const gone = importing ? [] : before[list].filter((e) => !kept.has(e.id)).map((e) => e.id);
      for (let i = 0; i < gone.length; i += 500)
        await tx.delete(storedRecords).where(and(eq(storedRecords.collection, c.name), eq(storedRecords.list, list), inArray(storedRecords.id, gone.slice(i, i + 500))));
      const old = new Map(before[list].map((e) => [e.id, e.row]));
      const places = place(next, list, seqs);
      const write = next
        .filter((e) => importing || old.get(e.id) !== e.row || seqs.get(keyOf(list, e.id)) !== places.get(e.id))
        .map((e) => ({ collection: c.name, list, id: e.id, seq: places.get(e.id)!, data: e.row }));
      for (let i = 0; i < write.length; i += 200)
        await tx.insert(storedRecords).values(write.slice(i, i + 200)).onDuplicateKeyUpdate({ set: { seq: sql`values(seq)`, data: sql`values(data)` } });
    }
    await tx.update(storedCollections).set({ version: head.version + 1 }).where(eq(storedCollections.name, c.name));
    return { finish: result.finish, imported: importing };
  }, { isolationLevel: "read committed" });
}

const isDeadlock = (e: unknown): boolean => {
  const { code, cause } = (e ?? {}) as { code?: string; cause?: unknown };
  return code === "ER_LOCK_DEADLOCK" || (cause !== undefined && isDeadlock(cause));
};

export async function changeMysql<D extends Lists, T>(c: Config, prepare: ((d: D) => void) | undefined, fn: (d: D) => T): Promise<T> {
  const file = path.join(dataDir(), `${c.name}.json`);
  const go = async () => {
    for (let tries = 0; ; tries++) {
      try {
        return await attempt(c, prepare, fn);
      } catch (e) {
        if (tries >= 3 || !isDeadlock(e)) throw e;
      }
    }
  };
  if (await exists(movedMark(c))) return (await go()).finish();
  // First use: no process still on the files may write to them while they are copied.
  return withLock(path.join(dataDir(), c.lock), async () => {
    const { finish } = await go();
    await writeFile(movedMark(c), "", { mode: 0o600 });
    if (await exists(file)) await retireFile(c);
    return finish();
  });
}
