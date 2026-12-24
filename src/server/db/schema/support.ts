import { boolean, char, datetime, index, mysqlEnum, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { TICKET_KINDS, TICKET_STATUSES } from "../../../features/support/schema";
import { id, ref, timestamps } from "./common";

/**
 * Help requests and reports. A sender has no account: the device keeps a random token and only its
 * hash is stored here, so a leaked database does not let anyone post as the sender.
 * Name, contact and messages are encrypted (server/support/store.ts).
 */
export const tickets = mysqlTable("tickets", {
  id: id(),
  kind: mysqlEnum("kind", TICKET_KINDS).notNull(),
  category: varchar("category", { length: 24 }).notNull(),
  status: mysqlEnum("status", TICKET_STATUSES).notNull().default("sent"),
  urgent: boolean("urgent").notNull().default(false),
  senderName: varchar("sender_name", { length: 600 }),
  contact: varchar("contact", { length: 800 }),
  lang: mysqlEnum("lang", ["fr", "ar", "en"]).notNull(),
  accessTokenHash: char("access_token_hash", { length: 64 }).notNull(),
  ...timestamps,
}, (t) => [index("tickets_queue").on(t.status, t.urgent, t.createdAt)]);

export const ticketMessages = mysqlTable("ticket_messages", {
  id: id(),
  ticketId: ref("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  fromTeam: boolean("from_team").notNull(),
  authorId: ref("author_id"),
  body: text("body").notNull(),
  ...timestamps,
  /** To the millisecond: it gives the order of the conversation, and an answer can follow within a second. */
  createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
}, (t) => [index("ticket_messages_ticket").on(t.ticketId, t.createdAt)]);
