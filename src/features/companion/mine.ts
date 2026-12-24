import { readKept, writeKept } from "@/lib/keep";
import type { Kind } from "@/server/friends/store";

/** The posts this person published. The token proves it without an account; a signed-in author has none here. */
export interface Mine { id: string; token?: string; kind?: Kind }
const KEY = "rafiqi.amitie.mine";

export function loadMine(): Mine[] {
  try {
    const v: unknown = JSON.parse(readKept(KEY) ?? "[]");
    return Array.isArray(v) ? (v as Mine[]).filter((m) => typeof m?.id === "string") : [];
  } catch { return []; }
}
export const saveMine = (list: Mine[]) => writeKept(KEY, JSON.stringify(list));
