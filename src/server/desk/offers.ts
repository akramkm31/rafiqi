import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { OFFER_DAYS, publishOfferSchema, type OfferView } from "@/features/offers/schema";
import { DeskError } from "@/server/desk/store";

/** Partner offers published from the administration. Same storage as the requests they come from. */
export interface StoredOffer extends OfferView { ticketId: string; recheckAt: string }

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "offers.json");

export async function listStoredOffers(): Promise<StoredOffer[]> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as StoredOffer[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

let queue: Promise<unknown> = Promise.resolve();
function change(fn: (all: StoredOffer[]) => void): Promise<void> {
  const run = queue.then(async () => {
    const all = await listStoredOffers();
    fn(all);
    await mkdir(dir(), { recursive: true });
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
  });
  queue = run.catch(() => {});
  return run;
}

/** Publishes the offer of a request, or replaces and renews the one already made from it. */
export async function publishStoredOffer(input: unknown, now = new Date()): Promise<void> {
  const parsed = publishOfferSchema.safeParse(input);
  if (!parsed.success) throw new DeskError("validation", 400);
  const { ticketId, category, title, description, city, price, contact } = parsed.data;
  await change((all) => {
    const i = all.findIndex((o) => o.ticketId === ticketId);
    const offer: StoredOffer = {
      id: i < 0 ? randomUUID() : all[i].id, ticketId, category, title, description, city, price, contact,
      verifiedAt: now.toISOString(), recheckAt: new Date(now.getTime() + OFFER_DAYS * 86_400_000).toISOString(),
    };
    if (i < 0) all.push(offer);
    else all[i] = offer;
  });
}

export function unpublishStoredOffer(ticketId: string): Promise<void> {
  return change((all) => {
    const i = all.findIndex((o) => o.ticketId === ticketId);
    if (i < 0) throw new DeskError("unknown", 404);
    all.splice(i, 1);
  });
}

/** What students see: only offers whose check is still current, newest first. */
export async function currentStoredOffers(now = new Date()): Promise<OfferView[]> {
  return (await listStoredOffers())
    .filter((o) => Date.parse(o.recheckAt) > now.getTime())
    .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))
    .map(({ id, category, title, description, city, price, contact, verifiedAt }) => ({ id, category, title, description, city, price, contact, verifiedAt }));
}
