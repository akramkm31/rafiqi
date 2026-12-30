import { z } from "zod";

/**
 * One key per thing sent, chosen by the page. Sending again after a lost answer, or tapping twice, uses the same key
 * and gives one record. The key is a secret like the token it leads to (server/crypto/sendToken.ts): never logged.
 */
export const sendKeySchema = z.uuid().optional();

function newKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Not offered on a plain http address (tests on a phone).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Keeps the key of a content until the server has clearly answered. Another content is another thing sent. */
export function createSendKeys() {
  const waiting = new Map<string, string>();
  return {
    of(content: unknown): string {
      const text = JSON.stringify(content);
      const key = waiting.get(text) ?? newKey();
      waiting.set(text, key);
      return key;
    },
    done: (content: unknown) => { waiting.delete(JSON.stringify(content)); },
  };
}
