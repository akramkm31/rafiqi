import { bigint, datetime, index, int, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { at, id } from "./common";

/** Shared quota and budget counters. Keys hold hashes only, never an address or a student id in clear. */
export const aiCounters = mysqlTable("ai_counters", {
  key: varchar("counter_key", { length: 120 }).primaryKey(),
  value: bigint("value", { mode: "number" }).notNull().default(0),
  expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
}, (t) => [index("ai_counters_expiry").on(t.expiresAt)]);

/** One row per call to the Claude API: what it was expected to cost and what it cost. No message, no user. */
export const aiCalls = mysqlTable("ai_calls", {
  id: id(),
  kind: mysqlEnum("kind", ["chat", "card", "agent", "revision"]).notNull(),
  model: varchar("model", { length: 60 }).notNull(),
  /** open: in flight. done: usage known. free: refused by the API, not billed. unknown: no usage, the whole reservation is kept. */
  status: mysqlEnum("status", ["open", "done", "free", "unknown"]).notNull().default("open"),
  reservedMicroUsd: bigint("reserved_micro_usd", { mode: "number" }).notNull(),
  costMicroUsd: bigint("cost_micro_usd", { mode: "number" }),
  inputTokens: int("input_tokens"),
  outputTokens: int("output_tokens"),
  createdAt: at("created_at").notNull(),
  /** Past this date an open call no longer counts as running, for a process that died mid-call. */
  leaseUntil: at("lease_until").notNull(),
}, (t) => [index("ai_calls_running").on(t.status, t.leaseUntil), index("ai_calls_date").on(t.createdAt)]);
