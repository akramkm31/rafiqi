/**
 * What the browser and the server exchange for one free-text message.
 * Claude only reads what the student wrote and answers their question;
 * the flow engine (flow.ts) still decides which question comes next.
 */
import { z } from "zod";
import { COUNTRIES, FIELDS, OFFERING, SEEKING, WILAYAS } from "@/features/assistant/data";
import { extractNext } from "@/features/assistant/extract";
import { isSensitive } from "@/features/assistant/sensitive";
import type { Message, StepId } from "@/lib/types";

const ids = (list: { id: string }[]) => z.enum(list.map((x) => x.id) as [string, ...string[]]);

export const factsSchema = z.object({
  name: z.string().nullable(),
  role: z.enum(["newcomer", "rafiq", "explorer"]).nullable(),
  origin: z.enum(["algerian", "foreign", "undisclosed"]).nullable(),
  country: ids(COUNTRIES).nullable(),
  arrival: z.enum(["here", "planned"]).nullable(),
  city: ids(WILAYAS).nullable(),
  university: z.string().nullable(),
  field: ids(FIELDS).nullable(),
  seeking: z.array(ids(SEEKING)),
  offering: z.array(ids(OFFERING)),
  next: z.enum(["match", "guide", "safe", "browse"]).nullable(),
});

export const aiResultSchema = z.object({
  facts: factsSchema,
  /** Short answer to a question or remark, in the student's language. "" when there is nothing to say. */
  reply: z.string(),
});

export type AiFacts = z.infer<typeof factsSchema>;
export type AiResult = z.infer<typeof aiResultSchema>;

export const MAX_TEXT = 500;

const STEPS = ["name", "role", "origin", "country", "arrival", "place", "studyLang", "living", "seeking", "offering", "access", "accessHelp", "recap", "next"] as const;

export const aiRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_TEXT),
  step: z.enum(STEPS),
  lang: z.enum(["fr", "ar", "en"]),
  /** Earlier exchanges that already went through Claude, oldest first. */
  history: z.array(z.object({ student: z.string().max(MAX_TEXT), assistant: z.string().max(2000) })).max(3),
});

export type AiRequest = z.infer<typeof aiRequestSchema>;

/** Sensitive questions, and messages that look like a report or mention health, are not sent to Claude. */
export function staysOnDevice(step: StepId, text: string): boolean {
  return step === "access" || step === "accessHelp" || step === "studyLang" || step === "living" || text.length > MAX_TEXT || isSensitive(text) || extractNext(text) === "safe";
}

export function aiHistory(messages: Message[]): AiRequest["history"] {
  const out: AiRequest["history"] = [];
  messages.forEach((m, i) => {
    const before = messages[i - 1];
    if (m.from !== "assistant" || m.key !== "a.ai") return;
    if (before?.from === "user" && before.kind === "text") out.push({ student: before.text, assistant: (m.vars?.text ?? "").slice(0, 2000) });
  });
  return out.slice(-3);
}

/** Returns undefined when Claude is not reachable or not configured: the local parser then takes over. */
export async function askAssistant(body: AiRequest, signal: AbortSignal): Promise<AiResult | undefined> {
  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    });
    if (!res.ok) throw new Error(`assistant API answered ${res.status}`);
    return aiResultSchema.parse(await res.json());
  } catch (error) {
    if (!signal.aborted) console.error("Claude unavailable, using the local parser:", error);
    return undefined;
  }
}
