/* Creates a team account and prints its setup once. Run on a trusted machine:
     npm run team:add -- IDENTIFIER "First" "Last" [support|moderator|editor|super]
   The personal code is stored only as a hash, the authenticator key encrypted (RAFIQI_TOTP_KEYS). */
import nextEnv from "@next/env";
import { randomBytes, randomInt, randomUUID, scrypt } from "node:crypto";
import mysql from "mysql2/promise";
import { sealTotp } from "./lib-seal.mjs";

nextEnv.loadEnvConfig(process.cwd());

const [identifier, firstName, lastName, role = "support"] = process.argv.slice(2);
const ROLES = ["support", "moderator", "editor", "super"];
if (!identifier || identifier.length < 4 || !firstName || !lastName || !ROLES.includes(role)) {
  console.error(`Usage: npm run team:add -- IDENTIFIER "First" "Last" [${ROLES.join("|")}]  (identifier: 4 characters or more)`);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (web/.env.local).");
  process.exit(1);
}

// Same alphabet and hash format as src/server/auth/codes.ts.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const pick = (alphabet, n) => Array.from({ length: n }, () => alphabet[randomInt(alphabet.length)]).join("");
const code = pick(ALPHABET, 12);
const salt = randomBytes(16);
const key = await new Promise((ok, no) => scrypt(code, salt, 32, (e, k) => (e ? no(e) : ok(k))));
const secret = pick("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", 32);

const db = await mysql.createConnection({ uri: process.env.DATABASE_URL });
try {
  await db.beginTransaction();
  const id = randomUUID();
  const now = new Date();
  await db.execute(
    "INSERT INTO users (id, matricule, first_name, last_name, lang, account_status, activation_code_hash, totp_secret, created_at, updated_at) VALUES (?, ?, ?, ?, 'fr', 'verified', ?, ?, ?, ?)",
    [id, identifier.toUpperCase(), firstName, lastName, `${salt.toString("hex")}:${key.toString("hex")}`, sealTotp(id, secret), now, now],
  );
  await db.execute("INSERT INTO user_roles (user_id, role, created_at, updated_at) VALUES (?, ?, ?, ?)", [id, role, now, now]);
  await db.commit();
} finally {
  await db.end();
}

const name = identifier.toUpperCase();
console.log(`
Team account created (${role}). Shown once.

  Identifier          ${name}
  Personal code       ${code}
  Authenticator key   ${secret}
  Or as a link        otpauth://totp/Rafiqi:${encodeURIComponent(name)}?secret=${secret}&issuer=Rafiqi

Add the authenticator key to Google Authenticator (or similar), then sign in at /equipe/connexion.
`);
