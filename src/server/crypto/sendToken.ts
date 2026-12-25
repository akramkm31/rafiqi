import { createHash, randomBytes } from "node:crypto";

/**
 * The secret given back for something sent. With a key from the page it is always the same for the same key, so a
 * second send finds the first record by its token hash and returns the same receipt. Nothing more is stored.
 */
export const sendToken = (kind: "ticket" | "post" | "sos", key?: string) =>
  key ? createHash("sha256").update(`rafiqi.${kind}:${key}`).digest("base64url") : randomBytes(32).toString("base64url");
