/* Gives new authenticator secrets to team accounts (/equipe), stored encrypted. Run on a trusted machine:
     npm run totp:renew                 every account whose secret is still in clear
     npm run totp:renew -- IDENTIFIER   that account
   A secret that was in clear may be in an old copy of the database, so it is replaced, not just encrypted.
   The new secrets are printed once. The sessions of these accounts end. */
import nextEnv from "@next/env";
import { randomInt } from "node:crypto";
import mysql from "mysql2/promise";
import { sealTotp } from "./lib-seal.mjs";

nextEnv.loadEnvConfig(process.cwd());
const only = process.argv[2]?.toUpperCase();
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (web/.env.local).");
  process.exit(1);
}
const db = await mysql.createConnection({ uri: process.env.DATABASE_URL });
try {
  const [rows] = only
    ? await db.execute("SELECT id, matricule FROM users WHERE matricule = ? AND totp_secret IS NOT NULL", [only])
    : await db.execute("SELECT id, matricule FROM users WHERE totp_secret IS NOT NULL AND totp_secret NOT LIKE 'v1:%'");
  if (!rows.length) console.log(only ? "No such account." : "Every authenticator secret is already encrypted.");
  for (const { id, matricule } of rows) {
    const secret = Array.from({ length: 32 }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[randomInt(32)]).join("");
    await db.beginTransaction();
    await db.execute("UPDATE users SET totp_secret = ?, totp_last_step = NULL, updated_at = ? WHERE id = ?", [sealTotp(id, secret), new Date(), id]);
    await db.execute("DELETE FROM sessions WHERE user_id = ?", [id]);
    await db.commit();
    console.log(`${matricule}\n  Authenticator key  ${secret}\n  Or as a link       otpauth://totp/Rafiqi:${encodeURIComponent(matricule)}?secret=${secret}&issuer=Rafiqi\n`);
  }
} finally {
  await db.end();
}
