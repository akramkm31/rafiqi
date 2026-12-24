import { stat, unlink } from "node:fs/promises";
import path from "node:path";
import { withLock } from "@/server/friends/lock";
import { ring } from "@/server/crypto/vault";
import { dataDir, decodeRow, encodeRow, encrypting, exists, readJsonFile, writeWhole } from "./data";

/**
 * Where students' data lives. A store is a few named lists of records with an id, changed through one function
 * that runs alone, also between server processes. Two places, the same rules:
 * - JSON files in the data folder (default);
 * - MySQL, with RAFIQI_STORE=mysql and DATABASE_URL. The files are imported once, in the same transaction as the
 *   first change. If the database is down the app says so: it never goes back to the files on its own.
 */
export type Lists = Record<string, { id: string }[]>;
export interface Entry { id: string; json: string; row: string; fresh: boolean }
export type Entries = Record<string, Entry[]>;
export interface Snapshot<D> { stamp: string; entries: Entries; data: D }
export interface Config { name: string; lists: readonly string[]; bare?: boolean; lock: string }

export const onMysql = () => process.env.RAFIQI_STORE === "mysql";
const context = (c: Config, list: string) => `${c.name}.${list}`;

export const parseEntries = <D extends Lists>(entries: Entries) =>
  Object.fromEntries(Object.entries(entries).map(([list, all]) => [list, all.map((e) => JSON.parse(e.json) as { id: string })])) as D;

export const toEntry = (c: Config, list: string, row: { id: string; sealed?: unknown }): Entry =>
  ({ id: row.id, row: JSON.stringify(row), ...decodeRow(context(c, list), row) });

/** The records after a change. Untouched ones keep the line they had, so a file of thousands is not encrypted again. */
export function nextEntries(c: Config, before: Entries, data: Lists): { entries: Entries; changed: boolean } {
  let changed = false;
  const entries: Entries = {};
  for (const list of c.lists) {
    const old = new Map(before[list].map((e) => [e.id, e]));
    entries[list] = data[list].map((record, i) => {
      const json = JSON.stringify(record);
      const was = old.get(record.id);
      if (was?.json === json && was.fresh) {
        if (before[list][i]?.id !== record.id) changed = true;
        return was;
      }
      changed = true;
      return { id: record.id, json, row: encodeRow(context(c, list), record.id, json), fresh: true };
    });
    if (data[list].length !== before[list].length) changed = true;
  }
  return { entries, changed };
}

/** Runs `prepare` then `fn` on a private copy. When `fn` refuses, what `prepare` did (expiry) is still kept. */
export function run<D extends Lists, T>(c: Config, before: Entries, prepare: ((d: D) => void) | undefined, fn: (d: D) => T) {
  let data = parseEntries<D>(before);
  let out: T | undefined, error: unknown, failed = false;
  prepare?.(data);
  try {
    out = fn(data);
  } catch (e) {
    [error, failed] = [e, true];
    data = parseEntries<D>(before);
    prepare?.(data);
  }
  const next = nextEntries(c, before, data);
  return { ...next, data, finish: () => { if (failed) throw error; return out as T; } };
}

const file = (c: Config) => path.join(dataDir(), `${c.name}.json`);
/** Left behind when the data moved to MySQL, so the files are never started again from empty by mistake. */
export const movedMark = (c: Config) => `${file(c)}.moved`;
export const importedCopy = (c: Config) => `${file(c)}.imported`;

const mode = () => (encrypting() ? ring("RAFIQI_DATA_KEYS")!.current : "clear");

export async function loadFile<D extends Lists>(c: Config, cached?: Snapshot<D>): Promise<Snapshot<D>> {
  let stamp: string;
  try {
    const s = await stat(file(c));
    stamp = `${file(c)}:${s.ino}:${s.mtimeMs}:${s.size}:${mode()}`;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    if (!onMysql() && (await exists(movedMark(c)))) throw new Error(`storage: ${c.name} is in MySQL, set RAFIQI_STORE=mysql`);
    const entries = Object.fromEntries(c.lists.map((l) => [l, []]));
    return { stamp: "", entries, data: parseEntries<D>(entries) };
  }
  if (cached?.stamp === stamp) return cached;
  const raw = await readJsonFile<Record<string, { id: string }[]> | { id: string }[]>(file(c), []);
  const lists = Array.isArray(raw) ? { [c.lists[0]]: raw } : raw;
  const entries = Object.fromEntries(c.lists.map((l) => [l, (lists[l] ?? []).map((row) => toEntry(c, l, row))]));
  return { stamp, entries, data: parseEntries<D>(entries) };
}

const lineUp = (all: Entry[]) => `[${all.map((e) => e.row).join(",")}]`;
const fileText = (c: Config, entries: Entries) =>
  c.bare ? lineUp(entries[c.lists[0]]) : `{${c.lists.map((l) => `${JSON.stringify(l)}:${lineUp(entries[l])}`).join(",")}}`;

/** Once the data is in MySQL: the file becomes a safety copy, encrypted like the rest, removed after 30 days. */
export async function retireFile(c: Config) {
  const { entries } = await loadFile(c);
  await writeWhole(importedCopy(c), fileText(c, nextEntries(c, entries, parseEntries(entries)).entries));
  await unlink(file(c));
}

export interface Store<D extends Lists> {
  config: Config;
  /** Do not modify the result: it is shared until the data changes. */
  read(): Promise<D>;
  change<T>(fn: (data: D) => T): Promise<T>;
  /** Rewrites what is still in clear or under an old key, and applies `prepare`. */
  maintain(): Promise<void>;
}

export const stores: Store<Lists>[] = [];

export function createStore<D extends Lists>(config: Config, prepare?: (data: D) => void): Store<D> {
  let cached: Snapshot<D> | undefined;

  const changeFile = <T>(fn: (d: D) => T) => withLock(path.join(dataDir(), config.lock), async () => {
    const before = await loadFile<D>(config, cached);
    const result = run<D, T>(config, before.entries, prepare, fn);
    if (result.changed) {
      cached = undefined;
      await writeWhole(file(config), fileText(config, result.entries));
    }
    return result.finish();
  });

  const store: Store<D> = {
    config,
    async read() {
      if (onMysql()) return (await (await import("./mysql")).loadMysql<D>(config)).data;
      cached = await loadFile<D>(config, cached);
      return cached.data;
    },
    async change<T>(fn: (data: D) => T) {
      if (!onMysql()) return changeFile(fn);
      return (await import("./mysql")).changeMysql<D, T>(config, prepare, fn);
    },
    async maintain() {
      await store.change(() => {});
      // Left over when the server stopped right after the import.
      if (onMysql() && (await exists(file(config)))) await retireFile(config);
    },
  };
  stores.push(store as unknown as Store<Lists>);
  return store;
}
