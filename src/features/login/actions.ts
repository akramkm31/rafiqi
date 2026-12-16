"use server";

import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { checkCredentials } from "@/server/auth/login";
import { createSession, destroySession } from "@/server/auth/session";
import { loginStore } from "@/server/auth/store";
import { credentialsSchema } from "./schema";

export async function login(input: unknown): Promise<{ ok: true } | { ok: false; code: "validation" | "invalid" | "locked" }> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "validation" };

  const h = await headers();
  // The last entry is the one added by our own proxy; earlier ones can be forged by the client.
  const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";

  const result = await checkCredentials(loginStore, parsed.data, ip);
  if (!result.ok) return result;

  await createSession(result.userId, h.get("user-agent") ?? undefined);
  await audit({ actorId: result.userId, action: "login" });
  return { ok: true };
}

export async function logout() {
  await destroySession();
}
