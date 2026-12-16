import { randomUUID } from "node:crypto";
import { char, datetime, mysqlEnum, varchar } from "drizzle-orm/mysql-core";

export const id = () => char("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID());
export const ref = (name: string) => char(name, { length: 36 });
export const at = (name: string) => datetime(name, { mode: "date" });

/** Dates are set by the app so they are always UTC, whatever the server time zone. */
export const timestamps = {
  createdAt: at("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: at("updated_at").notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
};

/** Required on every published record: nothing goes live without a source and a date. */
export const publication = {
  status: mysqlEnum("status", ["draft", "published", "archived"]).notNull().default("draft"),
  source: varchar("source", { length: 255 }),
  verifiedAt: at("verified_at"),
  verifiedBy: ref("verified_by"),
  recheckAt: at("recheck_at"),
};
