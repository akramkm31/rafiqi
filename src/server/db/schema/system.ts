import { bigint, boolean, index, json, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { at, ref, timestamps } from "./common";

/** Append only: the application never updates or deletes rows here. */
export const auditLog = mysqlTable("audit_log", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  actorId: ref("actor_id"),
  action: varchar("action", { length: 80 }).notNull(),
  targetType: varchar("target_type", { length: 40 }),
  targetId: varchar("target_id", { length: 64 }),
  meta: json("meta"),
  createdAt: at("created_at").notNull().$defaultFn(() => new Date()),
}, (t) => [index("audit_target").on(t.targetType, t.targetId), index("audit_actor").on(t.actorId, t.createdAt)]);

export const settings = mysqlTable("settings", {
  key: varchar("setting_key", { length: 80 }).primaryKey(),
  value: json("value").notNull(),
  ...timestamps,
});

export const featureFlags = mysqlTable("feature_flags", {
  key: varchar("flag_key", { length: 80 }).primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  ...timestamps,
});
