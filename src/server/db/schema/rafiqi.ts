import { bigint, boolean, char, date, index, int, mediumtext, mysqlEnum, mysqlTable, primaryKey, tinyint, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { at, id, ref } from "./common";

/**
 * What Rafiqi keeps (src/server/rafiqi/store). `user_id` is the random id of a member of the administration's list,
 * which is not a table, so there is no foreign key: erasing a student goes through the store. Everything a person
 * wrote is encrypted; ids, dates and counts are not.
 */
export const rafiqiStates = mysqlTable("rafiqi_student_state", {
  userId: ref("user_id").primaryKey(),
  data: mediumtext("data").notNull(),
  updatedAt: at("updated_at").notNull(),
});

export const rafiqiConversations = mysqlTable("rafiqi_conversations", {
  id: id(),
  userId: ref("user_id").notNull(),
  channel: mysqlEnum("channel", ["text", "voice"]).notNull(),
  lang: mysqlEnum("lang", ["fr", "ar", "en"]).notNull(),
  startedAt: at("started_at").notNull(),
  lastAt: at("last_at").notNull(),
}, (t) => [index("rafiqi_conversations_owner").on(t.userId, t.lastAt), index("rafiqi_conversations_age").on(t.lastAt)]);

export const rafiqiMessages = mysqlTable("rafiqi_messages", {
  id: id(),
  conversationId: ref("conversation_id").notNull().references(() => rafiqiConversations.id, { onDelete: "cascade" }),
  /** Place in the conversation, from 1. Two messages of the same second keep their order. */
  seq: int("seq").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  /** Empty when `filtered`: a message about health, violence or danger is never written (rule R06). */
  content: mediumtext("content"),
  filtered: boolean("filtered").notNull().default(false),
  toolsUsed: varchar("tools_used", { length: 400 }).notNull().default(""),
  tokensIn: int("tokens_in").notNull().default(0),
  tokensOut: int("tokens_out").notNull().default(0),
  createdAt: at("created_at").notNull(),
}, (t) => [uniqueIndex("rafiqi_messages_place").on(t.conversationId, t.seq)]);

/** `executing` is ours, the others are in the specification: it shows an action interrupted by a crash. */
export const ACTION_STATUSES = ["pending", "confirmed", "executing", "executed", "refused", "expired", "cancelled"] as const;

export const rafiqiActions = mysqlTable("rafiqi_actions", {
  id: id(),
  userId: ref("user_id").notNull(),
  conversationId: ref("conversation_id").references(() => rafiqiConversations.id, { onDelete: "set null" }),
  /** The same proposal sent twice is one action. */
  sendKey: varchar("send_key", { length: 64 }).notNull(),
  type: varchar("type", { length: 40 }).notNull(),
  level: tinyint("level").notNull(),
  params: mediumtext("params").notNull(),
  status: mysqlEnum("status", ACTION_STATUSES).notNull().default("pending"),
  result: mediumtext("result"),
  createdAt: at("created_at").notNull(),
  expiresAt: at("expires_at").notNull(),
  confirmedAt: at("confirmed_at"),
  executedAt: at("executed_at"),
}, (t) => [uniqueIndex("rafiqi_actions_once").on(t.userId, t.sendKey), index("rafiqi_actions_age").on(t.createdAt)]);

export const rafiqiUsage = mysqlTable("rafiqi_usage", {
  userId: char("user_id", { length: 36 }).notNull(),
  day: date("day", { mode: "string" }).notNull(),
  messages: int("messages").notNull().default(0),
  tokensIn: int("tokens_in").notNull().default(0),
  tokensOut: int("tokens_out").notNull().default(0),
  costMicroUsd: bigint("cost_micro_usd", { mode: "number" }).notNull().default(0),
}, (t) => [primaryKey({ columns: [t.userId, t.day] }), index("rafiqi_usage_day").on(t.day)]);
