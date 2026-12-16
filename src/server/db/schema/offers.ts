import { index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { id, publication, ref, timestamps } from "./common";
import { tickets } from "./support";

/** A partner offer the team has checked. It comes from a request sent on /partenaires. */
export const offers = mysqlTable("offers", {
  id: id(),
  ticketId: ref("ticket_id").notNull().unique().references(() => tickets.id, { onDelete: "cascade" }),
  category: varchar("category", { length: 24 }).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull(),
  city: varchar("city", { length: 60 }).notNull(),
  price: varchar("price", { length: 60 }),
  /** Shown to students: only ever what the provider agreed to publish. */
  contact: varchar("contact", { length: 120 }).notNull(),
  ...publication,
  ...timestamps,
}, (t) => [index("offers_public").on(t.status, t.recheckAt)]);
