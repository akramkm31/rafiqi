import "server-only";
import { z } from "zod";
import { EVERYWHERE, guideSchema, isFresh } from "@/features/rafiqi/guide-rules.mjs";
import type { GuideView } from "@/features/rafiqi/topics";
import type { Lang } from "@/lib/types";
import published from "./published.json";

export type Guide = z.infer<typeof guideSchema>;

/**
 * The checked answers a student may read today, one per question and university, in their language when it exists.
 * The file is checked again here: an answer without a source, a date or a second reader is dropped, never repaired.
 */
export function readyGuides(lang: Lang, today = new Date().toISOString().slice(0, 10), file: unknown[] = published): GuideView[] {
  const rank = (g: Guide) => (g.lang === lang ? 0 : g.lang === "fr" ? 1 : 2);
  const best = new Map<string, Guide>();
  for (const raw of file) {
    const { success, data } = guideSchema.safeParse(raw);
    if (!success || !isFresh(data, today)) continue;
    const key = `${data.question}|${data.university}`, had = best.get(key);
    if (!had || rank(data) < rank(had)) best.set(key, data);
  }
  return [...best.values()].map(({ question, university, lang: written, answer, place, hours, documents, dates, source, sourceUrl, verifiedOn }) =>
    ({ question, university: university === EVERYWHERE ? "all" : university, lang: written, answer, place, hours, documents, dates, source, sourceUrl, verifiedOn }));
}
