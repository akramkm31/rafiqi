import "server-only";
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { and, count, eq, gt } from "drizzle-orm";
import { aiCalls } from "@/server/db/schema";
import { alertBudget } from "./alerts";
import { limits, maxRetries, type AiKind } from "./config";
import { add, take, transaction } from "./store";

/**
 * Money spent on the Claude API. The worst case of a call is reserved before it is made,
 * then replaced by what the API says it used. Amounts are millionths of a dollar, periods are UTC.
 */

/** Dollars per million tokens, input then output. That is also millionths of a dollar per token. */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20],
  "claude-opus-5-5": [4, 20],
  "claude-opus-5": [5, 25],
  "claude-opus-4-8": [5, 25],
  "claude-sonnet-5-6": [2, 10],
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-sonnet-4-6": [3, 15],
  "claude-haiku-5-5": [0.1, 0.5],
  /** Paid-tier price (29 December 2026): counted even while testing on the free tier. */
  "gemini-3.5-flash-lite": [0.3, 2.5],
  /** The stand-in of tests and development (server/revision/ia.ts): priced like the cheapest model so that the limits can be tried. */
  fake: [0.1, 0.5],
};
/** Claude Haiku 5.5 costs more on a prompt over 100,000 tokens. */
const LONG: Record<string, { over: number; price: [number, number] }> = { "claude-haiku-5-5": { over: 100_000, price: [0.5, 2.5] } };
const priceOf = (model: string, promptTokens: number): [number, number] =>
  LONG[model] && promptTokens > LONG[model].over ? LONG[model].price : PRICES[model] ?? UNKNOWN;
/** No server-side fallback to a dearer model: a reservation can be made at their own price. */
const NO_FALLBACK = new Set(["claude-haiku-5-5", "gemini-3.5-flash-lite", "fake"]);
/** A model missing from the table is counted at the highest price, never as free. */
const UNKNOWN: [number, number] = [10, 50];
/** The server may answer with a fallback model, so a reservation is made at least at this price. */
const RESERVE_FLOOR: [number, number] = [5, 25];

type Tokens = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  model?: string | null;
};
export type Usage = { model: string; usage: Tokens & { iterations?: Tokens[] | null } };

export function costOf({ model, usage }: Usage) {
  // With a fallback, each attempt is listed with its own model and tokens.
  const parts = usage.iterations?.length ? usage.iterations : [usage];
  let cost = 0, inputTokens = 0, outputTokens = 0;
  for (const p of parts) {
    const fresh = p.input_tokens ?? 0, written = p.cache_creation_input_tokens ?? 0, cached = p.cache_read_input_tokens ?? 0;
    const [input, output] = priceOf(p.model ?? model, fresh + written + cached);
    cost += input * (fresh + written * 1.25 + cached * 0.1) + output * (p.output_tokens ?? 0);
    inputTokens += fresh + written + cached;
    outputTokens += p.output_tokens ?? 0;
  }
  return { cost: Math.ceil(cost), inputTokens, outputTokens };
}

export function worstCost(model: string, inputTokens: number, maxTokens: number, attempts: number) {
  const [input, output] = priceOf(model, inputTokens);
  const [minInput, minOutput] = NO_FALLBACK.has(model) ? [0, 0] : RESERVE_FLOOR;
  return Math.ceil(attempts * (inputTokens * Math.max(input, minInput) + maxTokens * Math.max(output, minOutput)));
}

/** The API answered with an error: nothing is billed. For providers other than Claude, whose SDK has its own error. */
export class NotBilled extends Error {}

export class Refused extends Error {
  constructor(public reason: "daily_requests" | "budget" | "feature_budget" | "busy") {
    super(reason);
    this.name = "Refused";
  }
}

/** The chat answers any of these with its local parser, the scanner with on-device reading. */
export const refusedResponse = ({ reason }: Refused) =>
  reason === "budget" || reason === "feature_budget"
    ? Response.json({ error: "budget_exhausted" }, { status: 503 })
    : Response.json({ error: "rate_limited" }, { status: 429 });

export const periods = (now: Date) => {
  const day = now.toISOString().slice(0, 10), month = day.slice(0, 7);
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  return {
    day: { id: day, key: `b:day:${day}` },
    month: { id: month, key: `b:month:${month}` },
    requests: (kind: AiKind) => `n:${kind}:${day}`,
    /** The money counters of one feature that has its own share of the budget. */
    feature: (kind: AiKind) => ({ day: `b:${kind}:day:${day}`, month: `b:${kind}:month:${month}` }),
    endOfDay: new Date(Date.UTC(y, m, now.getUTCDate() + 1)),
    /** Money counters and alert marks are kept a year past their month, as history. */
    kept: new Date(Date.UTC(y + 1, m + 1, 1)),
  };
};

type Call = { kind: AiKind; model: string; inputTokens: number; maxTokens: number; timeoutMs: number; /** Times it can be billed, when the caller does not leave the retries to the SDK. */ attempts?: number };

async function reserve(call: Call, now: Date) {
  const max = limits();
  const p = periods(now);
  const amount = worstCost(call.model, call.inputTokens, call.maxTokens, call.attempts ?? 1 + maxRetries());
  const id = randomUUID();
  const leaseUntil = new Date(now.getTime() + call.timeoutMs * (1 + maxRetries()) + 30_000);
  try {
    // Same order of locks everywhere: requests, day, month.
    await transaction(async (tx) => {
      if (!(await take(tx, p.requests(call.kind), 1, max.daily[call.kind], p.endOfDay))) throw new Refused("daily_requests");
      if (!(await take(tx, p.day.key, amount, max.dailyBudget, p.kept))) throw new Refused("budget");
      if (!(await take(tx, p.month.key, amount, max.monthlyBudget, p.kept))) throw new Refused("budget");
      // "Mes révisions" has its own cap inside the shared budget, so it cannot use up the other features' money.
      if (call.kind === "revision") {
        const own = p.feature(call.kind);
        if (!(await take(tx, own.day, amount, max.revision.dailyBudget, p.kept))) throw new Refused("feature_budget");
        if (!(await take(tx, own.month, amount, max.revision.monthlyBudget, p.kept))) throw new Refused("feature_budget");
      }
      const [{ running }] = await tx.select({ running: count() }).from(aiCalls)
        .where(and(eq(aiCalls.status, "open"), gt(aiCalls.leaseUntil, now)));
      if (running >= max.concurrent) throw new Refused("busy");
      await tx.insert(aiCalls).values({ id, kind: call.kind, model: call.model, reservedMicroUsd: amount, createdAt: now, leaseUntil });
    });
  } catch (error) {
    if (error instanceof Refused && error.reason === "budget") await alertBudget(now, amount);
    throw error;
  }
  await alertBudget(now);
  return { id, amount, kind: call.kind };
}

async function settle(reservation: { id: string; amount: number; kind: AiKind }, now: Date, outcome: "done" | "free" | "unknown", used?: ReturnType<typeof costOf>) {
  const p = periods(now);
  const cost = outcome === "done" ? used!.cost : outcome === "free" ? 0 : reservation.amount;
  await transaction(async (tx) => {
    const [result] = await tx.update(aiCalls)
      .set({ status: outcome, costMicroUsd: cost, inputTokens: used?.inputTokens, outputTokens: used?.outputTokens })
      .where(and(eq(aiCalls.id, reservation.id), eq(aiCalls.status, "open")));
    if (result.affectedRows !== 1 || cost === reservation.amount) return;
    await add(tx, p.day.key, cost - reservation.amount);
    await add(tx, p.month.key, cost - reservation.amount);
    if (reservation.kind === "revision") {
      const own = p.feature(reservation.kind);
      await add(tx, own.day, cost - reservation.amount);
      await add(tx, own.month, cost - reservation.amount);
    }
  });
  await alertBudget(now);
}

/**
 * Runs one Claude call inside the limits. `run` must hand the API response to `report` as soon as it has it.
 * Throws Refused without calling anything when a limit is reached.
 */
export async function withBudget<T>(call: Call, run: (report: (response: Usage) => void) => Promise<T>): Promise<T> {
  const now = new Date();
  const reservation = await reserve(call, now);
  let used: ReturnType<typeof costOf> | undefined;
  let failure: unknown;
  try {
    return await run((response) => { used = costOf(response); });
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    // An HTTP error from the API is not billed. A timeout or a lost connection might be.
    const outcome = used ? "done" : failure instanceof NotBilled || (failure instanceof Anthropic.APIError && failure.status) ? "free" : "unknown";
    // The answer is still good if this write fails: the reservation then stays counted in full.
    await settle(reservation, now, outcome, used).catch((e) => console.error("assistant: cost not recorded:", e instanceof Error ? e.name : "error"));
  }
}
