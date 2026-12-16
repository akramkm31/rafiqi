/**
 * The assistant is open to visitors and every call costs money. Counters live in memory:
 * they reset on restart and are per server process.
 */
const WINDOW_MS = 5 * 60_000;
const PER_CLIENT = 40; // many students can share one campus address
const PER_DAY = 2000;

const clients = new Map<string, { count: number; reset: number }>();
let day = { count: 0, reset: 0 };

export function allow(client: string, now = Date.now()): boolean {
  if (now >= day.reset) {
    day = { count: 0, reset: now + 24 * 60 * 60_000 };
    clients.clear();
  }
  let entry = clients.get(client);
  if (!entry || now >= entry.reset) {
    entry = { count: 0, reset: now + WINDOW_MS };
    clients.set(client, entry);
  }
  if (entry.count >= PER_CLIENT || day.count >= PER_DAY) return false;
  entry.count++;
  day.count++;
  return true;
}
