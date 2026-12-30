import "server-only";
import type { Usage } from "@/server/assistant/budget";
import { DEFAULT_MODEL, gemini } from "./gemini";

/** The one place that talks to a model for "Mes révisions". A real provider is added here after the model test. */
export interface Question { notion: string; action: "explain" | "simpler" | "example" | "translate"; lang: "fr" | "ar" | "en" }
export interface Provider {
  /** What one call may use at most: the budget reserves it before the call. */
  call: { model: string; inputTokens: number; maxTokens: number; timeoutMs: number };
  /** `report` must get the usage as soon as the provider answered, even if the answer is then refused. */
  ask(question: Question, report: (usage: Usage) => void): Promise<string>;
}

/** Sends nothing anywhere and costs nothing: it says plainly that it is not an AI. */
const fake: Provider = {
  call: { model: "fake", inputTokens: 3_000, maxTokens: 1_500, timeoutMs: 1_000 },
  async ask({ notion, action, lang }, report) {
    report({ model: "fake", usage: { input_tokens: 300, output_tokens: 100 } });
    return `[test, sans IA] ${action} (${lang}) : ${notion}`;
  },
};

/**
 * Undefined keeps the feature closed. Neither the fake one nor Gemini serves students: Gemini is here for tests with
 * made-up data, until a provider is chosen.
 */
export function provider(): Provider | undefined {
  if (process.env.NODE_ENV === "production") return undefined;
  if (process.env.AI_PROVIDER === "fake") return fake;
  const key = process.env.GEMINI_API_KEY?.trim();
  return process.env.AI_PROVIDER === "gemini" && key ? gemini(key, process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL) : undefined;
}
