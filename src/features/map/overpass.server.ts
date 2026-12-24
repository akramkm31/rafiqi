import "server-only";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FOOD_LIMIT, OTHER_LIMIT, overpassQuery, toPlaces, type Box, type OsmElement, type PlacesResponse } from "./places";
import { createLimiter } from "@/server/limit";
import { fromSnapshot } from "./snapshot.server";

/**
 * The public Overpass servers are free and often busy, so the app never depends on one of them:
 * each search is cached (memory and disk), other servers join in when one is slow or failing,
 * and a busy server is asked again a little later.
 */
const SERVERS = [
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
/** Waits before each new round over the servers. */
const BACKOFF_MS = [0, 3_000, 8_000];
/** Attempts in order: every server, then the two most reliable ones again after a pause. */
const PLAN = BACKOFF_MS.flatMap((wait, round) => (round === 0 ? SERVERS : SERVERS.slice(0, 2)).map((url, i) => ({ url, wait: i === 0 ? wait : 0 })));
const HEDGE_MS = 5_000;
const DEADLINE_MS = 45_000;
const FRESH_MS = 24 * 3600_000;
const MAX_ENTRIES = 200;
/** Downloads at the same time, and new areas per hour: the public map servers are shared and free. */
const MAX_PENDING = 6;
const newAreas = createLimiter(300, 3600_000);
/** Part of them one address may use, so one visitor cannot use up the map searches of everyone. A campus shares one. */
const newAreasPerAddress = createLimiter(60, 3600_000);
const MAX_FILES = 2000;
const DISK = join(tmpdir(), "rafiqi-places");

type Entry = { at: number; data: Omit<PlacesResponse, "stale"> };
const cache = new Map<string, Entry>();
const pending = new Map<string, Promise<Entry>>();

function remember(key: string, entry: Entry) {
  cache.delete(key);
  cache.set(key, entry);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
}

/** Keys are four numbers already snapped to the grid and checked, so they are safe file names. */
const file = (key: string) => join(DISK, `${key.replaceAll(",", "_")}.json`);

async function fromDisk(key: string): Promise<Entry | undefined> {
  try {
    const entry = JSON.parse(await readFile(file(key), "utf8")) as Entry;
    if (!Array.isArray(entry.data?.places)) return undefined;
    remember(key, entry);
    return entry;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.error("[places] cache read", e);
    return undefined;
  }
}

/** A failed write only costs the persistence, so the search still succeeds. */
async function toDisk(key: string, entry: Entry) {
  try {
    await mkdir(DISK, { recursive: true });
    if ((await readdir(DISK)).length >= MAX_FILES) return; // memory still holds it
    await writeFile(`${file(key)}.tmp`, JSON.stringify(entry));
    await rename(`${file(key)}.tmp`, file(key));
  } catch (e) {
    console.error("[places] cache write", e);
  }
}

async function ask(url: string, query: string, signal: AbortSignal): Promise<OsmElement[]> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "rafiqi-web/0.1" },
    body: new URLSearchParams({ data: query }),
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  // A broken server may answer 200 with an HTML error page, or JSON with a "runtime error" remark.
  const json = (await res.json()) as { elements?: OsmElement[]; remark?: string };
  if (!Array.isArray(json.elements)) throw new Error(`${url} sent no element list`);
  if (json.remark?.includes("runtime error")) throw new Error(`${url}: ${json.remark}`);
  return json.elements;
}

/** Starts the next server after HEDGE_MS, or at once when one fails. The first good answer wins. */
function hedged(query: string): Promise<OsmElement[]> {
  return new Promise((resolve, reject) => {
    const ctl = new AbortController();
    const errors: string[] = [];
    let next = 0, running = 0, done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(deadline);
      ctl.abort();
      fn();
    };
    const fail = () => finish(() => reject(new Error(`No map data server answered: ${errors.join(" | ") || "timed out"}`)));
    const deadline = setTimeout(fail, DEADLINE_MS);

    /** Plans the next attempt: after its backoff pause, or after `hedge` while another one is still running. */
    const schedule = (hedge: number) => {
      clearTimeout(timer);
      if (done || next >= PLAN.length) return;
      timer = setTimeout(launch, Math.max(PLAN[next].wait, hedge));
    };
    const launch = () => {
      const { url } = PLAN[next++];
      running++;
      schedule(HEDGE_MS);
      ask(url, query, ctl.signal).then(
        (elements) => finish(() => resolve(elements)),
        (e: unknown) => {
          running--;
          errors.push(e instanceof Error ? e.message : String(e));
          if (next < PLAN.length) schedule(0);
          else if (running === 0) fail();
        },
      );
    };
    launch();
  });
}

async function refresh(key: string, box: Box): Promise<Entry> {
  const places = toPlaces(await hedged(overpassQuery(box)));
  const food = places.filter((p) => p.cat === "food").length;
  const entry: Entry = {
    at: Date.now(),
    data: { places, fetchedAt: new Date().toISOString(), truncated: food >= FOOD_LIMIT || places.length - food >= OTHER_LIMIT },
  };
  remember(key, entry);
  await toDisk(key, entry);
  return entry;
}

/** One download per area at a time, however many people ask for it. */
function update(key: string, box: Box, address: string): Promise<Entry> {
  let job = pending.get(key);
  if (!job) {
    if (pending.size >= MAX_PENDING || !newAreasPerAddress.take(address) || !newAreas.take("all")) return Promise.reject(new Error("Too many map searches at once"));
    job = refresh(key, box).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
}

/**
 * Answers at once whenever something is saved for the area (an earlier search, or the city
 * snapshot) and brings an old copy up to date in the background. Only an unknown area waits.
 */
export async function getPlaces(box: Box, address: string): Promise<PlacesResponse> {
  const key = `${box.s},${box.w},${box.n},${box.e}`;
  const hit = cache.get(key) ?? (await fromDisk(key));
  if (hit && Date.now() - hit.at < FRESH_MS) return { ...hit.data, stale: false };

  const saved = hit?.data ?? (await fromSnapshot(box));
  const job = update(key, box, address);
  if (saved) {
    job.catch((e: unknown) => console.error("[places] background refresh", e));
    // Old data is normal for a moment; it is only flagged when it is older than a month.
    return { ...saved, stale: Date.now() - Date.parse(saved.fetchedAt) > 30 * FRESH_MS };
  }
  try {
    return { ...(await job).data, stale: false };
  } catch (e) {
    console.error("[places]", e);
    throw e;
  }
}
