import "server-only";
import { isOrdinary } from "@/features/assistant/allowed";
import { isSensitive } from "@/features/assistant/sensitive";
import { DEVICE_ONLY_STEPS, type Reminder, type StudentState } from "@/features/student/rules";
import type { Announcement } from "@/server/desk/store";
import type { Member } from "@/server/desk/members";
import type { TicketView } from "@/features/support/schema";
import { announcements, ticketsFor } from "@/server/desk/store";
import { leaks } from "@/server/friends/privacy";
import { agreed } from "./gateway";
import { store } from "./store";

/**
 * All that the AI may learn about a student, field by field. Nothing is copied whole, so a field added to a record
 * tomorrow is not sent. Never here: health and access needs, origin, country, nationality, surname, student number,
 * birth date, contacts, address, position, reports and whether there are any, other people, internal ids of a person.
 */
export interface StudentContext {
  language: "fr" | "ar" | "en";
  firstName?: string;
  register?: "tu" | "vous";
  city?: string; university?: string; faculty?: string; field?: string; level?: string; residence?: string;
  steps?: { id: string; status: "done" | "later" }[];
  reminders?: { date: string; time?: string; type: Reminder["type"]; title: string }[];
  favourites?: string[];
  requests?: { category: string; status: TicketView["status"] }[];
  announcements?: { title: string; date: string }[];
}

/** A short label the student typed (a university, a residence). Dropped when it could be anything else. */
function label(v: string | undefined): string | undefined {
  // Control and invisible characters, line breaks included: a label must not look like a new paragraph of the prompt.
  const s = v?.replace(/[\p{C}\p{Zl}\p{Zp}<>{}]/gu, " ").replace(/\s+/g, " ").trim();
  return s && s.length <= 80 && !leaks(s) && !isSensitive(s) ? s : undefined;
}

/** A reminder is free text. Only one whose every word is known to be ordinary goes; the others are left out whole. */
const mayTell = (title: string) => isOrdinary(title) && !isSensitive(title) && !leaks(title);

/** What a request is about, when that says nothing private. Health, safety and complaints are left out. */
const ORDINARY = new Set(["procedure", "studies", "housing", "transport", "account"]);
const DAYS_AHEAD = 60;

export interface Sources { student: Pick<Member, "firstName" | "consents">; language: StudentContext["language"]; state: StudentState; tickets: TicketView[]; news: Announcement[] }

export function buildContext({ student, language, state, tickets, news }: Sources, now = new Date()): StudentContext {
  if (!agreed(student, "rafiqi_personnalisation")) return { language };
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const from = day(+now), until = day(+now + DAYS_AHEAD * 86_400_000);
  const p = state.profile;
  return {
    language: p.language ?? language,
    firstName: label(student.firstName),
    register: p.register,
    // The city can be a code of ours or something typed ("custom:…").
    city: label(p.city?.replace(/^custom:/, "")), university: label(p.university), faculty: label(p.faculty),
    field: label(p.field?.replace(/^custom:/, "")), level: label(p.level), residence: label(p.residence),
    steps: Object.entries(state.steps).filter(([id]) => !DEVICE_ONLY_STEPS.has(id)).map(([id, status]) => ({ id, status: status! })),
    reminders: state.reminders.filter((r) => r.date >= from && r.date <= until && mayTell(r.title))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20).map(({ date, time, type, title }) => ({ date, time, type, title })),
    favourites: state.favourites.slice(-30),
    requests: tickets.filter((t) => t.kind === "help" && ORDINARY.has(t.category)).slice(0, 10).map(({ category, status }) => ({ category, status })),
    announcements: news.slice(0, 5).map(({ title, at }) => ({ title: title.slice(0, 200), date: at.slice(0, 10) })),
  };
}

/** For the signed-in student only. Nothing personal is even read without the consent. */
export async function contextFor(student: Member, language: StudentContext["language"]): Promise<StudentContext> {
  if (!agreed(student, "rafiqi_personnalisation")) return { language };
  const [state, tickets, news] = await Promise.all([store().states.read(student.id), ticketsFor([], student.id), announcements()]);
  return buildContext({ student, language, state, tickets, news });
}
