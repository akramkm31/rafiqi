import "server-only";
import { isSealed, seal, unseal } from "../crypto/vault";

/**
 * Authenticator secrets of the team are stored encrypted with RAFIQI_TOTP_KEYS, a key used for nothing else.
 * scripts/lib-seal.mjs writes the same format: change both together.
 */
export const sealTotp = (userId: string, secret: string) => seal("RAFIQI_TOTP_KEYS", `users.totp:${userId}`, secret);

/** Opened only to check a code. A secret still in clear is refused: it may have been read in a copy of the database. */
export function openTotp(userId: string, stored: string): string | undefined {
  if (!isSealed(stored)) {
    console.error("team sign-in: an authenticator secret is not encrypted, run `npm run totp:renew`");
    return undefined;
  }
  return unseal("RAFIQI_TOTP_KEYS", `users.totp:${userId}`, stored);
}
