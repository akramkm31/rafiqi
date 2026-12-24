import { boolean, date, index, int, mysqlEnum, mysqlTable, primaryKey, varchar, char } from "drizzle-orm/mysql-core";
import { ACCOUNT_STATUSES, ROLES } from "../../auth/access";
import { at, id, publication, ref, timestamps } from "./common";

export const universities = mysqlTable("universities", {
  id: id(),
  nameFr: varchar("name_fr", { length: 160 }).notNull(),
  nameAr: varchar("name_ar", { length: 160 }).notNull(),
  nameEn: varchar("name_en", { length: 160 }).notNull(),
  ...publication,
  ...timestamps,
});

export const faculties = mysqlTable("faculties", {
  id: id(),
  universityId: ref("university_id").notNull().references(() => universities.id),
  nameFr: varchar("name_fr", { length: 160 }).notNull(),
  nameAr: varchar("name_ar", { length: 160 }).notNull(),
  nameEn: varchar("name_en", { length: 160 }).notNull(),
  ...publication,
  ...timestamps,
});

export const users = mysqlTable("users", {
  id: id(),
  matricule: varchar("matricule", { length: 32 }).unique(),
  firstName: varchar("first_name", { length: 80 }).notNull(),
  lastName: varchar("last_name", { length: 80 }).notNull(),
  birthDate: date("birth_date", { mode: "string" }),
  universityId: ref("university_id").references(() => universities.id),
  facultyId: ref("faculty_id").references(() => faculties.id),
  level: varchar("level", { length: 16 }),
  lang: mysqlEnum("lang", ["fr", "ar", "en"]).notNull().default("fr"),
  accountStatus: mysqlEnum("account_status", ACCOUNT_STATUSES).notNull().default("unverified"),
  activationCodeHash: varchar("activation_code_hash", { length: 200 }),
  suspendedAt: at("suspended_at"),
  /** Team members only: authenticator secret, always encrypted (auth/totp-vault.ts), and the last time step accepted so a code works once. */
  totpSecret: varchar("totp_secret", { length: 255 }),
  totpLastStep: int("totp_last_step"),
  ...timestamps,
});

const userRef = () => ref("user_id").notNull().references(() => users.id, { onDelete: "cascade" });

export const sessions = mysqlTable("sessions", {
  id: id(),
  userId: userRef(),
  tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  secondFactorAt: at("second_factor_at"),
  deviceLabel: varchar("device_label", { length: 120 }),
  ...timestamps,
}, (t) => [index("sessions_user").on(t.userId)]);

/** One row per rate-limit key (hash of IP + matricule, or of IP alone). */
export const loginAttempts = mysqlTable("login_attempts", {
  key: char("attempt_key", { length: 64 }).primaryKey(),
  count: int("count").notNull().default(0),
  firstAt: at("first_at").notNull(),
  lockedUntil: at("locked_until"),
});

export const userRoles = mysqlTable("user_roles", {
  userId: userRef(),
  role: mysqlEnum("role", ROLES).notNull(),
  grantedBy: ref("granted_by"),
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

export const verifications = mysqlTable("verifications", {
  id: id(),
  userId: userRef(),
  method: mysqlEnum("method", ["card", "letter", "passport"]).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "refused"]).notNull().default("pending"),
  reason: varchar("reason", { length: 500 }),
  decidedBy: ref("decided_by"),
  decidedAt: at("decided_at"),
  ...timestamps,
}, (t) => [index("verifications_queue").on(t.status, t.createdAt)]);

/** Identity files live outside the deployed folder; `path` is relative to that private folder. */
export const documents = mysqlTable("documents", {
  id: id(),
  verificationId: ref("verification_id").notNull().references(() => verifications.id, { onDelete: "cascade" }),
  path: varchar("path", { length: 255 }).notNull(),
  mime: varchar("mime", { length: 80 }).notNull(),
  size: int("size").notNull(),
  deletedAt: at("deleted_at"),
  ...timestamps,
});

export const consents = mysqlTable("consents", {
  id: id(),
  userId: userRef(),
  category: mysqlEnum("category", ["profile", "identity_document", "health", "disability", "mood", "location"]).notNull(),
  policyVersion: varchar("policy_version", { length: 20 }).notNull(),
  grantedAt: at("granted_at").notNull(),
  withdrawnAt: at("withdrawn_at"),
  ...timestamps,
}, (t) => [index("consents_user").on(t.userId, t.category)]);

/* Sensitive answers are kept apart from `users` so ordinary queries never load them. */
export const accessNeeds = mysqlTable("access_needs", {
  userId: userRef(),
  need: mysqlEnum("need", ["mobility", "sight", "hearing", "speech", "invisible", "chronic"]).notNull(),
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.userId, t.need] })]);

export const originAnswers = mysqlTable("origin_answers", {
  userId: userRef().primaryKey(),
  origin: mysqlEnum("origin", ["algerian", "foreign", "undisclosed"]).notNull(),
  country: char("country", { length: 2 }),
  arrivalDate: date("arrival_date", { mode: "string" }),
  ...timestamps,
});

export const profiles = mysqlTable("profiles", {
  userId: userRef().primaryKey(),
  residenceAddressAr: varchar("residence_address_ar", { length: 300 }),
  journeyStage: mysqlEnum("journey_stage", ["prepare", "arrive", "settle", "study", "next"]).notNull().default("prepare"),
  dyslexiaFont: boolean("dyslexia_font").notNull().default(false),
  ...timestamps,
});
