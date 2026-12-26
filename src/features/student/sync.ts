import { allows, needsSync, syncConsents } from "@/lib/consents";
import { readKept, SYNC_KEY, writeKept } from "@/lib/keep";
import { defaultDash, defaultHub, loadDash, loadFlow, loadHub, saveDash, saveHub, type DashState, type HubEvent, type HubState } from "@/lib/storage";
import { changes, clean, DEVICE_ONLY_STEPS, type StudentOp, type StudentState } from "./rules";

/**
 * Links this device to the student's data on the server, once they agreed to "rafiqi_personnalisation". The screens
 * keep working on what the device holds. Each change is put in a queue here, then sent; when the queue is empty the
 * server's version, which other devices also feed, replaces the lists of this one.
 */
export const SAVED_KEY = "rafiqi.marketplace.saved";
export const STATE_EVENT = "rafiqi-student-state";
/** Example activities joined on this device: they are not real appointments. */
const isExample = (id: string) => id.startsWith("join-");
const LISTING = "annonce:", BENEFIT = "avantage:";

const reminder = ({ id, date, time, type, title }: HubEvent) => ({ id, date, time: time || undefined, type, title });
/** What the server would not take (a very long title, an odd id) is never lost: it simply stays on this device. */
const localReminder = (e: HubEvent) => isExample(e.id) || !clean({ reminders: [reminder(e)] }).reminders.length;
const localFavourite = (prefix: string) => (id: string) => !clean({ favourites: [prefix + id] }).favourites.length;

export function readSaved(): string[] {
  try {
    const v: unknown = JSON.parse(readKept(SAVED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

/**
 * What may leave the device, field by field: never the origin, the country, the access needs, the living situation,
 * the study language, the conversation, nor the steps that only a foreign student has.
 */
export function deviceState(dash: DashState = loadDash(), hub: HubState = loadHub(), saved: string[] = readSaved()): StudentState {
  const p = loadFlow()?.profile;
  return clean({
    profile: p && { language: p.language, city: p.city, university: p.university, field: p.field },
    steps: { ...Object.fromEntries(dash.skipped.map((id) => [id, "later"])), ...Object.fromEntries(dash.done.map((id) => [id, "done"])) },
    reminders: hub.events.filter((e) => !isExample(e.id)).map(reminder),
    favourites: [...hub.favs.map((id) => BENEFIT + id), ...saved.map((id) => LISTING + id)],
  });
}

const without = (list: string[], prefix: string) => list.filter((x) => x.startsWith(prefix)).map((x) => x.slice(prefix.length));

/** Writes the server's version on the device. What never leaves the device stays as it is. */
export function keepOnDevice(s: StudentState): { dash: DashState; hub: HubState } {
  const dash = { ...defaultDash, ...loadDash() }, hub = { ...defaultHub, ...loadHub() };
  const ids = (status: "done" | "later") => Object.entries(s.steps).filter(([, v]) => v === status).map(([id]) => id);
  const own = (list: string[]) => list.filter((id) => DEVICE_ONLY_STEPS.has(id));
  const next = {
    dash: { ...dash, done: [...own(dash.done), ...ids("done")], skipped: [...own(dash.skipped), ...ids("later")] },
    hub: { ...hub, favs: [...hub.favs.filter(localFavourite(BENEFIT)), ...without(s.favourites, BENEFIT)], events: [...hub.events.filter(localReminder), ...s.reminders] },
  };
  saveDash(next.dash);
  saveHub(next.hub);
  writeKept(SAVED_KEY, JSON.stringify([...readSaved().filter(localFavourite(LISTING)), ...without(s.favourites, LISTING)]));
  window.dispatchEvent(new Event(STATE_EVENT));
  return next;
}

interface Waiting { k: string; op: StudentOp }
/** `who`: the account this device's lists belong to. Another account on the same device is never mixed with them. */
interface Link { who: string; imported: boolean; queue: Waiting[] }
const BATCH = 100;

function readLink(): Link | undefined {
  try {
    const l = JSON.parse(readKept(SYNC_KEY) ?? "null") as Partial<Link> | null;
    return l && typeof l.who === "string" && Array.isArray(l.queue) ? { who: l.who, imported: l.imported === true, queue: l.queue } : undefined;
  } catch { return undefined; }
}
const writeLink = (l: Link) => { writeKept(SYNC_KEY, JSON.stringify(l)); };

/** Thrown when the server cannot answer now, or no longer wants to: everything stays queued for the next page. */
class Later extends Error {}

async function call(body?: object): Promise<StudentState | "refused"> {
  const res = await fetch("/api/rafiqi/state", body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) }
    : { cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => { throw new Later("network"); });
  if (res.status === 400 || res.status === 409) return "refused";
  if (!res.ok) throw new Later(String(res.status));
  return clean(((await res.json()) as { state: unknown }).state);
}

async function exchange(who: string, onState: (s: StudentState) => void) {
  let link = readLink();
  if (link && link.who !== who) return;
  if (needsSync() && !(await syncConsents())) return;
  let state: StudentState | "refused" | undefined;
  if (!link?.imported) {
    // The whole of the device goes, so what was waiting is already in it. Changes made from here on are queued.
    writeLink({ who, imported: false, queue: [] });
    state = await call({ op: "import", state: deviceState() });
    link = readLink();
    if (state === "refused" || !link) return;
    writeLink({ ...link, imported: true });
  }
  for (let turn = 0; turn < 50; turn++) {
    const batch = readLink()?.queue.slice(0, BATCH) ?? [];
    if (batch.length) {
      state = await call({ op: "apply", ops: batch.map((w) => w.op) });
      if (state === "refused") console.error("student: the server refused a change, it stays on this device only until the next load");
      const sent = new Set(batch.map((w) => w.k)), now = readLink();
      // Withdrawn meanwhile: the link is gone and must not come back.
      if (!now) return;
      writeLink({ ...now, queue: now.queue.filter((w) => !sent.has(w.k)) });
    } else if (state === undefined || state === "refused") {
      state = await call();
    } else {
      if (!allows("rafiqi_personnalisation") || readLink()?.who !== who) return;
      // The language, the city and the studies are chosen on the device: it is the server that follows.
      const profile = changes(state, { ...state, profile: { ...state.profile, ...deviceState().profile } });
      if (!profile.length || turn > 5) return onState(state);
      queue(profile);
    }
  }
}

let running: Promise<void> = Promise.resolve();
let listener: { who: string; onState: (s: StudentState) => void } | undefined;

/** One exchange at a time. A failure is not shown: the device has everything and the next page tries again. */
function run() {
  const l = listener;
  if (!l || !allows("rafiqi_personnalisation")) return running;
  running = running.then(() => exchange(l.who, l.onState)).catch((e: unknown) => {
    if (!(e instanceof Later)) console.error("student: could not exchange with the server", e instanceof Error ? e.name : "error");
  });
  return running;
}

export function connect(who: string, onState: (s: StudentState) => void): () => void {
  const mine = { who, onState };
  listener = mine;
  void run();
  return () => { if (listener === mine) listener = undefined; };
}

function queue(ops: StudentOp[]): boolean {
  const link = readLink();
  if (!link || !ops.length || !allows("rafiqi_personnalisation")) return false;
  writeLink({ ...link, queue: [...link.queue, ...ops.map((op) => ({ k: Math.random().toString(36).slice(2), op }))] });
  return true;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Called by the buttons after a change. Does nothing on a device that is not linked. */
export function record(before: StudentState, after: StudentState) {
  if (!queue(changes(before, after))) return;
  clearTimeout(timer);
  timer = setTimeout(() => void run(), 400);
}

/** Whether Rafiqi is on for this site. */
export async function rafiqiOpen(): Promise<boolean> {
  try {
    const res = await fetch("/api/rafiqi", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return res.ok && ((await res.json()) as { open?: unknown }).open === true;
  } catch { return false; }
}
