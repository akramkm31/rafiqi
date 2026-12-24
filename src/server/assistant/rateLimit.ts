import { createLimiter } from "@/server/limit";

/**
 * These routes are open to visitors and every call costs money. Chat and card photos have separate
 * budgets, and no single address can use up a whole day. Counters are per server process.
 * `client` runs before the body is read, `total` only once the request is valid, so junk cannot use up everyone's day.
 */
const DAY = 24 * 60 * 60_000;
const budget = (perClient: number, perClientDay: number, perDay: number) => {
  const short = createLimiter(perClient, 5 * 60_000);
  const daily = createLimiter(perClientDay, DAY);
  const total = createLimiter(perDay, DAY);
  return {
    client: (who: string, now = Date.now()) => short.take(who, now) && daily.take(who, now),
    total: (now = Date.now()) => total.take("all", now),
  };
};

export const chatBudget = budget(40, 400, 2000);
export const cardBudget = budget(10, 60, 300);
