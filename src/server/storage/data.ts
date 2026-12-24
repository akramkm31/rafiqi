import { access, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { isFresh, isSealed, ring, seal, unseal } from "@/server/crypto/vault";

/** Outside the app folder: every deploy replaces that one. */
export const dataDir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");

const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";

export const exists = (file: string) => access(file).then(() => true, (e) => { if (missing(e)) return false; throw e; });

export async function readJsonFile<T>(file: string, empty: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (e) {
    if (missing(e)) return empty;
    throw e;
  }
}

/** Through a temporary file, so a crash or a full disk can't leave half a file. */
export async function writeWhole(file: string, text: string) {
  await writeFile(`${file}.tmp`, text, { mode: 0o600 });
  await rename(`${file}.tmp`, file);
}

/**
 * Whether records are written encrypted. In clear only when no key is configured (development, or production before
 * the key is set: the administration shows a warning), or on purpose with RAFIQI_DATA_PLAINTEXT=rollback, which
 * rewrites everything in clear so an older version of the app can read it again.
 */
export const encrypting = () => process.env.RAFIQI_DATA_PLAINTEXT !== "rollback" && !!ring("RAFIQI_DATA_KEYS");

/**
 * One stored line for a record. Only its random id stays readable. The two constants say nothing: they stop a
 * process still running the previous version, during a deploy, from taking the record for an expired friendship post.
 */
export function encodeRow(context: string, id: string, json: string): string {
  return encrypting() ? JSON.stringify({ id, kind: "amitie", createdAt: "9999-01-01T00:00:00.000Z", sealed: seal("RAFIQI_DATA_KEYS", `${context}:${id}`, json) }) : json;
}

/** Accepts both forms: records from before encryption are read as they are, then rewritten. */
export function decodeRow(context: string, row: { id: string; sealed?: unknown }): { json: string; fresh: boolean } {
  if (row.sealed === undefined) return { json: JSON.stringify(row), fresh: !encrypting() };
  if (!isSealed(row.sealed)) throw new Error(`storage: damaged record in ${context}`);
  const json = unseal("RAFIQI_DATA_KEYS", `${context}:${row.id}`, row.sealed);
  return { json, fresh: encrypting() && isFresh("RAFIQI_DATA_KEYS", row.sealed) };
}
