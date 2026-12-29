import { toTime, type Session } from "./planning";

const escape = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** A line holds 75 bytes at most (RFC 5545); the rest goes on lines that start with a space. */
function fold(line: string): string {
  let out = "", size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 75) { out += "\r\n "; size = 1; }
    out += ch;
    size += n;
  }
  return out;
}

/** A calendar file: the phone's own calendar then rings 15 minutes before each session. Times are local ("floating"). */
export function toIcs(sessions: { session: Session; title: string }[], now: Date): string {
  const at = (date: string, min: number) => `${date.replaceAll("-", "")}T${toTime(min).replace(":", "")}00`;
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Rafiqi//Revisions//FR", ...sessions.flatMap(({ session: s, title }) => [
    "BEGIN:VEVENT", `UID:${s.id}-${s.date}@my-rafiqi`, `DTSTAMP:${stamp}`, `DTSTART:${at(s.date, s.start)}`, `DTEND:${at(s.date, s.start + s.length)}`, `SUMMARY:${escape(title)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(title)}`, "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT",
  ]), "END:VCALENDAR", ""].map(fold).join("\r\n");
}
