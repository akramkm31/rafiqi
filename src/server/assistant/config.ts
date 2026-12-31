/** Quotas and spending limits, read from the environment on each request. See .env.example. */

/** A wrong value stops the AI (the caller fails closed) rather than silently lifting a limit. */
function number(name: string, fallback: number, max = Number.MAX_SAFE_INTEGER) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new Error(`${name} must be a number between 0 and ${max}`);
  return n;
}

const count = (name: string, fallback: number, max?: number) => Math.floor(number(name, fallback, max));
const usd = (name: string, fallback: number) => Math.round(number(name, fallback, 1_000_000) * 1_000_000);

/** agent: one call made by Rafiqi. One student message can take several (src/server/rafiqi/agent.ts). */
export type AiKind = "chat" | "card" | "agent" | "revision";

export const limits = () => ({
  /** Per client and per hour. */
  hourly: {
    chat: { visitor: count("AI_VISITOR_HOURLY", 5), student: count("AI_STUDENT_HOURLY", 30) },
    card: { visitor: count("AI_CARD_HOURLY", 5), student: count("AI_CARD_HOURLY", 5) },
    agent: { visitor: 0, student: count("AI_AGENT_HOURLY", 30) },
    revision: { visitor: 0, student: count("AI_REVISION_HOURLY", 10) },
  },
  /** Everyone together, per UTC day. */
  daily: { chat: count("AI_DAILY_REQUESTS", 2000), card: count("AI_CARD_DAILY_REQUESTS", 300), agent: count("AI_AGENT_DAILY_CALLS", 1000), revision: count("AI_REVISION_DAILY_CALLS", 500) },
  /** Millionths of a dollar. 0 turns the external AI off. */
  dailyBudget: usd("AI_DAILY_BUDGET_USD", 5),
  monthlyBudget: usd("AI_MONTHLY_BUDGET_USD", 50),
  /** Explanations of "Mes révisions": answers per student, and this feature's own share of the money above. */
  revision: {
    perStudentDay: count("AI_REVISION_STUDENT_DAILY", 10),
    perStudentMonth: count("AI_REVISION_STUDENT_MONTHLY", 40),
    dailyBudget: usd("AI_REVISION_DAILY_BUDGET_USD", 1),
    monthlyBudget: usd("AI_REVISION_MONTHLY_BUDGET_USD", 15),
  },
  /** The revision assistant on its own page (/revision): per access code and per day. Its money is that of "revision". */
  tutor: { calls: count("AI_TUTOR_CODE_DAILY", 150), readings: count("AI_TUTOR_CODE_READINGS", 40) },
  concurrent: count("AI_MAX_CONCURRENT", 5, 1000),
});

/** Extra attempts the SDK may make for one call. */
export const maxRetries = () => count("AI_MAX_RETRIES", 1, 2);
