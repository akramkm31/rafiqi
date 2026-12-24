import "server-only";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { withLock } from "@/server/friends/lock";
import { dataDir, readJsonFile, writeWhole } from "@/server/storage/data";

/**
 * Tells the team that something is waiting in the inbox, through a Telegram bot.
 * The message never carries the student's text, name, contact or kind of request:
 * Telegram is an outside service and these can be harassment reports.
 * Off until TEAM_ALERT_TELEGRAM_TOKEN and TEAM_ALERT_TELEGRAM_CHAT_ID are set.
 * Never throws: a failed alert must not fail the student's message.
 *
 * The first message is announced at once, the next ones together: at most one alert every 3 minutes, then every
 * 15 once 20 were sent in the day. The count is on disk, so several processes share it.
 */
const MINUTE = 60_000;
const gap = (sentToday: number) => (sentToday < 20 ? 3 : 15) * MINUTE;
const LINK = "https://rafiqi.gosto.online/administration";

interface State { day: string; sent: number; last: number; news: number; replies: number; diskDay?: string }
const EMPTY: State = { day: "", sent: 0, last: 0, news: 0, replies: 0 };
const dir = () => path.join(dataDir(), "alerts");

async function update<T>(fn: (s: State) => T): Promise<T> {
  await mkdir(dir(), { recursive: true });
  return withLock(dir(), async () => {
    const file = path.join(dir(), "state.json");
    const s = { ...EMPTY, ...(await readJsonFile<Partial<State>>(file, {})) };
    const out = fn(s);
    await writeWhole(file, JSON.stringify(s));
    return out;
  });
}

/** True only when Telegram accepted the message. */
export async function telegram(text: string, chat = process.env.TEAM_ALERT_TELEGRAM_CHAT_ID): Promise<boolean> {
  const token = process.env.TEAM_ALERT_TELEGRAM_TOKEN;
  if (!token || !chat) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("desk alert: Telegram answered", res.status);
    return res.ok;
  } catch (e) {
    // The error can contain the URL, and the URL contains the token: log the name only.
    console.error("desk alert: not sent", e instanceof Error ? e.name : "error");
    return false;
  }
}

const configured = () => !!process.env.TEAM_ALERT_TELEGRAM_TOKEN && !!process.env.TEAM_ALERT_TELEGRAM_CHAT_ID;

function wording(news: number, replies: number) {
  if (news + replies === 1) return news ? "Nouvelle demande" : "Nouvelle réponse d'un étudiant";
  return `${news + replies} nouveaux messages`;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Sends what is waiting if it is time. Also run at start and every hour, in case the process stopped before. */
export async function flushAlerts(now = Date.now()): Promise<void> {
  if (!configured()) return;
  const due = await update((s) => {
    const today = new Date(now).toISOString().slice(0, 10);
    if (s.day !== today) { s.day = today; s.sent = 0; }
    if (!s.news && !s.replies) return undefined;
    const wait = s.last + gap(s.sent) - now;
    if (wait > 0) return { wait };
    // Written before sending: another process must not announce the same messages.
    const batch = { news: s.news, replies: s.replies };
    s.news = s.replies = 0;
    s.last = now;
    s.sent++;
    return batch;
  });
  if (!due) return;
  if ("wait" in due) {
    timer ??= setTimeout(() => { timer = undefined; void flushAlerts().catch(() => {}); }, due.wait + 50);
    return;
  }
  if (await telegram(`My Rafiqi : ${wording(due.news, due.replies)} dans la boîte de l'équipe.\n${LINK}`)) return;
  await update((s) => { s.news += due.news; s.replies += due.replies; }); // announced with the next one
}

export async function alertTeam(event: "new" | "reply"): Promise<void> {
  if (!configured()) return;
  try {
    await update((s) => { if (event === "new") s.news++; else s.replies++; });
    await flushAlerts();
  } catch (e) {
    console.error("desk alert: not recorded", e instanceof Error ? e.name : "error");
  }
}

/** At most one a day. */
export async function alertDisk(text: string): Promise<void> {
  if (!configured()) return;
  const today = new Date().toISOString().slice(0, 10);
  if (await update((s) => { if (s.diskDay === today) return false; s.diskDay = today; return true; })) await telegram(`My Rafiqi : ${text}\n${LINK}`);
}
