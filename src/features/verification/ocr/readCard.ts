import type { Worker } from "tesseract.js";
import type { CardFields } from "@/features/verification/cardParse";
import { alignToTitle, cleanArabic, cleanDigits, cleanLatin, isSettled, isTitle, KNOWN_FIELDS, KNOWN_UNIVERSITIES, snap, vote, type Box, type Reading, type ZoneId } from "@/features/verification/ocr/cardLayout";
import { cutCard, headerOf, turned, VARIANTS, zoneImage } from "@/features/verification/ocr/imagePrep";

/**
 * Reads the printed text of a student card, entirely in the browser: the photo is never uploaded.
 * The OCR engine and language files are served by Rafiqi itself from /ocr (see scripts/copy-ocr.mjs).
 */

interface Options {
  onProgress?: (done: number) => void;
  /** Aborting stops the OCR engines at once; the promise then rejects with the signal's reason. */
  signal?: AbortSignal;
}

interface ZoneRead { id: ZoneId; clean: (s: string) => string; whitelist?: string; minConfidence?: number }

const ARABIC: ZoneRead[] = [
  { id: "arLast", clean: cleanArabic },
  { id: "arFirst", clean: cleanArabic },
  { id: "university", clean: cleanArabic },
  // Small print under a glossy band: a shaky reading is worse than an empty box.
  { id: "field", clean: cleanArabic, minConfidence: 65 },
];

async function createOcr(lang: "ara" | "fra"): Promise<Worker> {
  const { createWorker } = await import("tesseract.js");
  return createWorker(lang, 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", workerBlobURL: false });
}

/**
 * Looks for the card title and returns the box around it. The header alone is tried first: with the photo,
 * QR and patterns out of the way, the title is found in photos where reading the whole card misses it.
 */
async function findTitle(ara: Worker, card: HTMLCanvasElement): Promise<Box | null> {
  for (const part of [headerOf(card), card]) {
    for (const psm of ["11", "3"]) {
      await ara.setParameters({ tessedit_pageseg_mode: psm as never });
      const { data } = await ara.recognize(part, {}, { blocks: true });
      const line = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).find((l) => isTitle(l.text));
      if (line) return line.bbox; // the header starts at the card's top, so the box needs no offset
    }
  }
  return null;
}

async function readZone(w: Worker, card: HTMLCanvasElement, { id, clean, whitelist = "", minConfidence = 0 }: ZoneRead): Promise<string> {
  await w.setParameters({ tessedit_pageseg_mode: "7" as never, tessedit_char_whitelist: whitelist });
  const readings: Reading[] = [];
  for (const v of VARIANTS) {
    const { data } = await w.recognize(zoneImage(card, id, v));
    readings.push({ text: clean(data.text), confidence: data.confidence });
    if (isSettled(readings)) break; // a sharp card needs only a couple of passes
  }
  return vote(readings, minConfidence);
}

/** Reads a flat card, either way up (see straighten). */
export async function readCardText(flat: HTMLCanvasElement, { onProgress, signal }: Options = {}): Promise<CardFields> {
  const workers: Worker[] = [];
  const stopAll = () => Promise.all(workers.splice(0).map((w) => w.terminate()));
  const open = async (lang: "ara" | "fra") => {
    const w = await createOcr(lang);
    workers.push(w);
    signal?.throwIfAborted();
    return w;
  };
  // A terminated worker never answers, so abort must reject on its own rather than wait for it.
  let onAbort = () => {};
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => { void stopAll(); reject(signal?.reason); };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

  const read = async (): Promise<CardFields> => {
    signal?.throwIfAborted();
    const ara = await open("ara");
    onProgress?.(0.1);
    let upright = flat;
    let title = await findTitle(ara, flat);
    if (!title) {
      // No title the right way up: the card may have been photographed upside down.
      const flipped = turned(flat, 180, flat.width);
      title = await findTitle(ara, flipped);
      if (title) upright = flipped;
    }
    const card = title ? cutCard(upright, alignToTitle(title, upright.width)) : upright;
    onProgress?.(0.3);

    const text: Partial<Record<ZoneId, string>> = {};
    let done = 0;
    const step = () => onProgress?.(0.3 + 0.075 * ++done);
    for (const zone of ARABIC) {
      text[zone.id] = await readZone(ara, card, zone);
      step();
    }
    const fra = await open("fra");
    const latin = async (id: ZoneId, minConfidence = 0) => {
      text[id] = await readZone(fra, card, { id, clean: cleanLatin, minConfidence });
      step();
    };
    await latin("latinLast1");
    await latin("latinLast2", 40); // usually blank
    await latin("latinFirst1");
    if (text.latinFirst1) await latin("latinFirst2", 40);
    text.matricule = await readZone(fra, card, { id: "matricule", clean: cleanDigits, whitelist: "0123456789" });

    const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");
    return {
      lastName: join(text.latinLast1, text.latinLast2) || text.arLast || undefined,
      firstName: join(text.latinFirst1, text.latinFirst2) || text.arFirst || undefined,
      lastNameAr: text.arLast || undefined,
      firstNameAr: text.arFirst || undefined,
      matricule: text.matricule || undefined,
      university: snap(text.university ?? "", KNOWN_UNIVERSITIES) || undefined,
      field: snap(text.field ?? "", KNOWN_FIELDS) || undefined,
    };
  };

  try {
    return await Promise.race([read(), aborted]);
  } finally {
    signal?.removeEventListener("abort", onAbort);
    await stopAll();
  }
}
