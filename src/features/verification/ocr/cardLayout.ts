/**
 * Geometry and text clean-up for the Algerian national student card (pure functions, tested without OCR).
 * Zones are fractions of the card: x of its width, y of its height.
 * Birth date and birthplace are printed on the card but have NO zone: they are never read.
 */
export const CARD_RATIO = 0.63; // height / width

export type ZoneId = "latinLast1" | "latinLast2" | "latinFirst1" | "latinFirst2" | "arLast" | "arFirst" | "university" | "field" | "matricule";

export interface Zone { x0: number; y0: number; x1: number; y1: number }

/** A long last name takes a second line; the first name always starts at the same height. */
export const ZONES: Record<ZoneId, Zone> = {
  latinLast1: { x0: 0.215, y0: 0.37, x1: 0.45, y1: 0.424 },
  latinLast2: { x0: 0.215, y0: 0.421, x1: 0.45, y1: 0.475 },
  latinFirst1: { x0: 0.215, y0: 0.47, x1: 0.45, y1: 0.522 },
  latinFirst2: { x0: 0.215, y0: 0.521, x1: 0.4, y1: 0.576 },
  arLast: { x0: 0.46, y0: 0.372, x1: 0.69, y1: 0.432 },
  arFirst: { x0: 0.46, y0: 0.47, x1: 0.69, y1: 0.528 },
  university: { x0: 0.2, y0: 0.125, x1: 0.76, y1: 0.198 },
  field: { x0: 0.46, y0: 0.663, x1: 0.69, y1: 0.728 },
  matricule: { x0: 0.03, y0: 0.895, x1: 0.24, y1: 0.955 },
};

export interface Box { x0: number; y0: number; x1: number; y1: number }

/** The title "بطاقة الطالب" as OCR tends to return it, small mistakes included. */
export const isTitle = (line: string) => /ب?طا?قة\s*الط|الطا?ل?ا?ب(\s|$)/.test(line.replace(/[^ء-ي ]/g, "").trim());

/**
 * Cards are not all printed at the same height, and corners are placed by hand: the title says how far
 * to move the zones. Returns the window to cut out of a `width`-wide flat card.
 */
export function alignToTitle(title: Box, width: number): { x: number; y: number; w: number } {
  return { x: (title.x0 + title.x1) / 2 - 0.491 * width, y: (title.y0 + title.y1) / 2 - 0.172 * width, w: width };
}

export interface Reading { text: string; confidence: number }

export const cleanLatin = (s: string) => s.toUpperCase().replace(/[^A-Z' -]/g, " ").split(/\s+/).filter((w) => w.replace(/[^A-Z]/g, "").length >= 2).join(" ");

export const cleanArabic = (s: string) => s.replace(/[^ء-ي ]/g, " ").split(/\s+/).filter((w) => w.length >= 2 || w === "و").join(" ").replace(/^و | و$/g, "");

export const cleanDigits = (s: string) => {
  const runs = s.replace(/[^0-9\n]/g, "").split("\n").sort((a, b) => b.length - a.length);
  return runs[0] && runs[0].length >= 10 && runs[0].length <= 14 ? runs[0] : "";
};

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Printed names that OCR can be checked against. A reading that matches none is kept as read. */
export const KNOWN_UNIVERSITIES = ["جامعة وهران للعلوم والتكنولوجيا", "جامعة وهران 1", "جامعة وهران 2"];
export const KNOWN_FIELDS = ["علوم وتكنولوجيا", "علوم المادة", "رياضيات وإعلام آلي", "علوم الطبيعة والحياة"];

/** The known name a slightly misread text stands for. Digits must match exactly: "وهران 1" is not "وهران 2". */
export function snap(text: string, known: string[]): string {
  const digits = (s: string) => s.replace(/[^0-9]/g, "");
  let best = text, top = 0.75;
  for (const name of known) {
    const alike = 1 - distance(text, name) / Math.max(text.length, name.length, 1);
    if (alike >= top && digits(name) === digits(text)) { best = name; top = alike; }
  }
  return best;
}

/** Whether further passes over a zone are pointless. */
export function isSettled(readings: Reading[]): boolean {
  const sure = readings.filter((r) => r.text.length >= 3 && r.confidence >= 80).map((r) => r.text);
  return new Set(sure).size < sure.length;
}

/**
 * Several readings of the same zone → the one the others agree with most, weighted by confidence.
 * A lone, unconfident reading is dropped: an empty field is better than an invented one.
 * `minConfidence`: at least one of the agreeing readings must reach it.
 */
export function vote(readings: Reading[], minConfidence = 0): string {
  const all = readings.filter((r) => r.text.length >= 3);
  let best = "", bestScore = 0;
  for (const a of all) {
    let score = 0, support = 0, top = a.confidence;
    for (const b of all) {
      if (a === b) continue;
      const alike = 1 - distance(a.text, b.text) / Math.max(a.text.length, b.text.length);
      if (alike >= 0.7) { score += alike * (b.confidence + 10); support++; top = Math.max(top, b.confidence); }
    }
    score += a.confidence;
    if ((support > 0 || a.confidence >= 70) && top >= minConfidence && score > bestScore) { best = a.text; bestScore = score; }
  }
  return best;
}
