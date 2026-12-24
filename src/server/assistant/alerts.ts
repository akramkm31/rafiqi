import "server-only";
import { limits } from "./config";
import { periods } from "./budget";
import { claim, read } from "./store";

/**
 * Warns once per period when spending (with what is reserved) reaches 70, 90 and 100 %.
 * Goes to the server log, and to the team's Telegram bot when it is set up (see desk/alert.ts).
 * `refused` is the reservation that no longer fitted: that counts as 100 %.
 */
const THRESHOLDS = [70, 90, 100];
const usd = (micro: number) => (micro / 1_000_000).toFixed(2);

async function send(text: string) {
  console.warn(`assistant budget: ${text}`);
  const token = process.env.TEAM_ALERT_TELEGRAM_TOKEN;
  const chat = process.env.TEAM_ALERT_TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: `My Rafiqi : ${text}` }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) console.error("assistant budget alert: Telegram answered", res.status);
  } catch (e) {
    // The error can contain the URL, and the URL contains the token: log the name only.
    console.error("assistant budget alert: not sent", e instanceof Error ? e.name : "error");
  }
}

/** Never throws: an alert must not break a request. */
export async function alertBudget(now: Date, refused = 0) {
  try {
    const max = limits();
    const p = periods(now);
    for (const [name, period, budget] of [["du jour", p.day, max.dailyBudget], ["du mois", p.month, max.monthlyBudget]] as const) {
      if (!budget) continue;
      const spent = await read(period.key);
      const percent = spent + refused > budget ? 100 : (spent / budget) * 100;
      for (const threshold of THRESHOLDS) {
        if (percent < threshold || !(await claim(`alert:${period.id}:${threshold}`, p.kept))) continue;
        const after = threshold === 100 ? " L'assistant répond maintenant sans IA externe." : "";
        await send(`budget IA ${name} à ${threshold} % (${usd(spent)} $ sur ${usd(budget)} $).${after}`);
      }
    }
  } catch (e) {
    console.error("assistant budget alert: failed", e instanceof Error ? e.name : "error");
  }
}
