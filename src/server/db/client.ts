import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

/* Use the query builder (select/insert/update). Drizzle's relational `db.query` API needs
   lateral joins, which MariaDB lacks, and shared hosting may run MariaDB. */
function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy web/.env.example to web/.env.local and fill it in.");
  // Fail fast: a slow or missing database must not pile up requests (the AI then falls back to the device).
  return drizzle(mysql.createPool({ uri: url, connectionLimit: 5, queueLimit: 100, connectTimeout: 5_000 }));
}

const cache = globalThis as unknown as { rafiqiDb?: ReturnType<typeof create> };

/** Created on first use, so `next build` works without a database. */
export const db = () => (cache.rafiqiDb ??= create());
