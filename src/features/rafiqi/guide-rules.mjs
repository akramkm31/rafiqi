/* What a checked answer must have before a student can see it. Plain JavaScript, because the import
   (scripts/import-guides.mjs) and the app must follow exactly the same rules. */
import { z } from "zod";

export const UNIVERSITIES = /** @type {const} */ (["usto", "oran1", "oran2"]);
/** Same for the three universities: "toutes" in the sheet. */
export const EVERYWHERE = "all";
export const QUESTIONS = /** @type {const} */ ([
  "arrivee.documents", "sejour.demande", "sejour.renouvellement", "carte.perdue", "carte.demande", "attestation.obtenir", "attestation.delai",
  "bourse.demande", "bourse.versement", "residence.demande", "residence.probleme", "sante.service", "sante.premiere-fois", "transport.trajet", "transport.abonnement",
]);
/** An answer nobody has checked again for this long is no longer shown. */
export const MAX_AGE_DAYS = 90;

const day = z.iso.date();
/** Words left in a sheet by somebody who meant to come back to it. */
const DRAFT = /\b(todo|tbd|xxx+|lorem ipsum)\b|[àa] (compl[ée]ter|v[ée]rifier|confirmer)|\?\?/i;
const text = (/** @type {number} */ max) => z.string().trim().min(1).max(max).refine((v) => !DRAFT.test(v), "draft");

export const guideSchema = z.strictObject({
  question: z.enum(QUESTIONS),
  university: z.enum([...UNIVERSITIES, EVERYWHERE]),
  lang: z.enum(["fr", "en", "ar"]),
  answer: text(3000).refine((v) => v.length >= 20, "short"),
  place: text(300).optional(),
  hours: text(300).optional(),
  documents: z.array(text(200)).max(20).default([]),
  dates: text(300).optional(),
  source: text(200),
  sourceUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
  verifiedOn: day,
  validUntil: day.optional(),
  /** Two different people. Their names stay in the team's sheet: this file is public. */
  reviewed: z.literal(true),
});

const addDays = (/** @type {string} */ iso, /** @type {number} */ n) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);

/** Checked, not from the future, and still valid on that day (YYYY-MM-DD).
 * @param {{ verifiedOn: string, validUntil?: string }} g @param {string} today */
export const isFresh = (g, today) => g.verifiedOn <= today && today <= addDays(g.verifiedOn, MAX_AGE_DAYS) && (!g.validUntil || today <= g.validUntil);
/** @param {{ question: string, university: string, lang: string }} g */
export const guideKey = (g) => `${g.question}|${g.university}|${g.lang}`;
