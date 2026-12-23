import "server-only";

/**
 * Tells the team that something is waiting in the inbox, through a Telegram bot.
 * The message never carries the student's text, name, contact or kind of request:
 * Telegram is an outside service and these can be harassment reports.
 * Off until TEAM_ALERT_TELEGRAM_TOKEN and TEAM_ALERT_TELEGRAM_CHAT_ID are set.
 * Never throws and is not awaited: a failed alert must not fail the student's message.
 */
export function alertTeam(event: "new" | "reply"): Promise<void> {
  const token = process.env.TEAM_ALERT_TELEGRAM_TOKEN;
  const chat = process.env.TEAM_ALERT_TELEGRAM_CHAT_ID;
  if (!token || !chat) return Promise.resolve();
  const what = event === "new" ? "Nouvelle demande" : "Nouvelle réponse d'un étudiant";
  return fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `My Rafiqi : ${what} dans la boîte de l'équipe.\nhttps://rafiqi.gosto.online/administration` }),
    signal: AbortSignal.timeout(5000),
  }).then(
    (res) => { if (!res.ok) console.error("desk alert: Telegram answered", res.status); },
    // The error can contain the URL, and the URL contains the token: log the name only.
    (e: unknown) => { console.error("desk alert: not sent", e instanceof Error ? e.name : "error"); },
  );
}
