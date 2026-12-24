import { bigint, index, mediumtext, mysqlTable, primaryKey, varchar } from "drizzle-orm/mysql-core";

/**
 * Students' requests, accounts and friendship posts when RAFIQI_STORE=mysql (src/server/storage). `data` is one
 * encrypted record: a copy of the database shows only random ids. The row of a collection is also its lock.
 */
export const storedCollections = mysqlTable("stored_collections", {
  name: varchar("name", { length: 40 }).primaryKey(),
  version: bigint("version", { mode: "number" }).notNull(),
});

export const storedRecords = mysqlTable("stored_records", {
  collection: varchar("collection", { length: 40 }).notNull(),
  list: varchar("list", { length: 40 }).notNull(),
  id: varchar("id", { length: 64 }).notNull(),
  seq: bigint("seq", { mode: "number" }).notNull(),
  data: mediumtext("data").notNull(),
}, (t) => [primaryKey({ columns: [t.collection, t.list, t.id] }), index("stored_records_order").on(t.collection, t.seq)]);
