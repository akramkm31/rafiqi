/** Shared by the browser and the server: reading a card with Claude, only after the student agrees. */
import { z } from "zod";
import type { CardFields } from "@/features/verification/cardParse";

/** Longest side of the photo that is sent: enough for the small print, light enough for a phone. */
const MAX_SIDE = 2000;
export const MAX_IMAGE_CHARS = 6_000_000;

export const cardRequestSchema = z.object({
  consent: z.literal(true),
  image: z.string().min(100).max(MAX_IMAGE_CHARS).regex(/^[A-Za-z0-9+/]+=*$/),
});

const text = z.string().nullable();
export const cardResultSchema = z.object({
  isStudentCard: z.boolean(),
  lastName: text, firstName: text, lastNameAr: text, firstNameAr: text, matricule: text,
  university: text, field: text, branch: text, level: text,
  birthDate: text,
});
export type CardResult = z.infer<typeof cardResultSchema>;

/** Only what was actually read; a date that is not a real YYYY-MM-DD is left out rather than guessed. */
export function toFields({ isStudentCard, ...read }: CardResult): CardFields {
  if (!isStudentCard) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(read)) {
    const value = v?.trim().slice(0, 80);
    if (value) out[k] = value;
  }
  if (out.birthDate && !/^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(out.birthDate)) delete out.birthDate;
  return out as CardFields;
}

export class CardReadError extends Error {
  constructor(readonly code: "limit" | "unavailable") { super(code); }
}

/** False when the server cannot read cards with Claude, or does not answer: then there is nothing to ask the student. */
export async function cardAiAvailable(signal: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch("/api/card", { signal });
    return res.ok && ((await res.json()) as { available?: unknown }).available === true;
  } catch {
    return false;
  }
}

/** Call only after the student agreed to it for this photo. Sends the photo to Rafiqi's server, which asks Claude. Throws CardReadError when it cannot be read. */
export async function readCardWithAi(picture: HTMLCanvasElement, signal: AbortSignal): Promise<CardFields> {
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const c = document.createElement("canvas");
  c.width = Math.round(picture.width * scale);
  c.height = Math.round(picture.height * scale);
  c.getContext("2d")?.drawImage(picture, 0, 0, c.width, c.height);
  const image = c.toDataURL("image/jpeg", 0.9).split(",")[1];
  const res = await fetch("/api/card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consent: true, image }), signal });
  if (!res.ok) throw new CardReadError(res.status === 429 ? "limit" : "unavailable");
  return toFields(cardResultSchema.parse(await res.json()));
}

/** Same text despite spacing, case, or the Arabic letter variants engines mix up. */
const comparable = (s: string) =>
  s.toUpperCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^A-Z0-9ء-ي]/g, "");

/** The fields where a wrong character matters and the on-device reader is worth comparing with. */
const CROSS_CHECKED = ["lastName", "firstName", "lastNameAr", "firstNameAr", "matricule"] as const;

/**
 * Claude's reading, checked against the on-device OCR. Claude wins; `check` lists what the student should look
 * at: the two readers disagree, or only the OCR could read it.
 */
export function mergeReadings(ai: CardFields, ocr: CardFields): { fields: CardFields; check: (keyof CardFields)[] } {
  const fields: CardFields = { ...ai };
  const check: (keyof CardFields)[] = [];
  for (const k of CROSS_CHECKED) {
    const a = ai[k], o = ocr[k];
    // Without a Latin name the OCR reports the Arabic one in its place: not a second opinion.
    if (!o || (!k.endsWith("Ar") && k !== "matricule" && !/[A-Z]/i.test(o))) continue;
    if (!a) { fields[k] = o; check.push(k); }
    else if (comparable(a) !== comparable(o)) check.push(k);
  }
  return { fields, check };
}
