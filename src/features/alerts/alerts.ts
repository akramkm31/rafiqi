import { DEMO_ALERTS, addDays, dayDiff, iso, parseISO, pick, type AlertType } from "@/lib/demo";
import type { HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";

export interface AlertItem {
  id: string;
  type: AlertType;
  /** Days from today: ≥ 0 = upcoming date, < 0 = announcement posted in the past. */
  day: number;
  date: string;
  title: string;
  text: string;
  demo: boolean;
}

/** Alerts = sample announcements (optional) + the user's own exams and deadlines coming up in the next 45 days. */
export function buildAlerts(hub: HubState, today: Date, lang: Lang): AlertItem[] {
  const out: AlertItem[] = [];
  if (hub.showDemo) {
    for (const a of DEMO_ALERTS) {
      out.push({ id: a.id, type: a.type, day: a.day, date: iso(addDays(today, a.day)), title: a.title[lang], text: a.text[lang], demo: true });
    }
  }
  for (const e of hub.events) {
    if (e.type !== "exam" && e.type !== "deadline") continue;
    const day = dayDiff(parseISO(e.date), today);
    if (day < 0 || day > 45) continue;
    out.push({ id: `ev-${e.id}`, type: e.type, day, date: e.date, title: e.title, text: e.time ?? "", demo: false });
  }
  const up = out.filter((a) => a.day >= 0).sort((a, b) => a.day - b.day);
  const past = out.filter((a) => a.day < 0).sort((a, b) => b.day - a.day);
  return [...up, ...past];
}

export const unreadCount = (alerts: AlertItem[], hub: HubState) => alerts.filter((a) => !hub.read.includes(a.id)).length;

export { pick };
