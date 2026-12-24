/* Same format as src/server/crypto/vault.ts. A test checks that the server opens what this writes. */
import { createCipheriv, randomBytes } from "node:crypto";

export function sealTotp(userId, secret, raw = process.env.RAFIQI_TOTP_KEYS ?? "") {
  const [, id, key] = /^\s*([A-Za-z0-9_-]{1,16}):([A-Za-z0-9+/]{43}=)\s*$/.exec(raw.split(",")[0]) ?? [];
  if (!id) throw new Error("RAFIQI_TOTP_KEYS is not set or not valid (npm run keys:new)");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "base64"), nonce).setAAD(Buffer.from(`users.totp:${userId}`));
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", id, nonce.toString("base64url"), body.toString("base64url"), cipher.getAuthTag().toString("base64url")].join(":");
}
