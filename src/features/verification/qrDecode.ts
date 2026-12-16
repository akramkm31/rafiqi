import jsQR from "jsqr";

/**
 * QR decoding for student cards. Runs only in the browser; images are never uploaded.
 * A card QR is often small, glossy or slightly blurred, so one attempt on one downscaled frame is not
 * enough: we use the platform detector when there is one, then several jsQR passes (crop, size, contrast).
 */

interface Pass {
  /** Part of the frame to read, as fractions of its width/height. */
  x: number; y: number; w: number; h: number;
  /** Longest side of the image handed to jsQR. */
  max: number;
  enhance?: boolean;
}

const center = (f: number, max: number, enhance?: boolean): Pass => ({ x: (1 - f) / 2, y: (1 - f) / 2, w: f, h: f, max, enhance });

/** Live camera: one pass per frame, in turn. */
export const LIVE_PASSES: Pass[] = [center(0.7, 900), center(1, 1000), center(0.7, 700, true), center(0.45, 800)];

/** Imported photo: the QR can be anywhere and small, so also read overlapping tiles. */
const STILL_PASSES: Pass[] = [
  center(1, 1200), center(1, 700), center(1, 1800), center(0.7, 1200), center(1, 1200, true),
  ...[0, 0.25, 0.5].flatMap((y) => [0, 0.25, 0.5].map((x): Pass => ({ x, y, w: 0.5, h: 0.5, max: 1100 }))),
  center(0.45, 900, true),
];

/**
 * Text of a QR from its bytes. jsQR returns an empty string for anything that is not UTF-8, and Arabic or
 * French cards may well use an older Windows encoding.
 */
export function decodeBytes(bytes: ArrayLike<number>, fallback: string): string {
  const b = Uint8Array.from(bytes);
  if (!b.length) return fallback;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    // Arabic words are runs of high bytes; accented French letters are isolated ones.
    let run = 0, longest = 0;
    for (const c of b) { run = c >= 0xc0 ? run + 1 : 0; longest = Math.max(longest, run); }
    return new TextDecoder(longest >= 3 ? "windows-1256" : "windows-1252").decode(b);
  }
}

/** Grayscale + contrast stretch (2nd–98th percentile), in place. Helps washed-out or dim cards. */
export function stretchContrast(px: Uint8ClampedArray) {
  const hist = new Uint32Array(256);
  const gray = new Uint8Array(px.length / 4);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) hist[(gray[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8)]++;
  const cut = gray.length * 0.02;
  let lo = 0, hi = 255;
  for (let n = 0; lo < 255 && (n += hist[lo]) <= cut; lo++);
  for (let n = 0; hi > 0 && (n += hist[hi]) <= cut; hi--);
  if (hi - lo < 10) return;
  for (let i = 0, j = 0; i < px.length; i += 4, j++) px[i] = px[i + 1] = px[i + 2] = ((gray[j] - lo) * 255) / (hi - lo);
}

let canvas: HTMLCanvasElement | null = null;

export function decodePass(src: CanvasImageSource, width: number, height: number, p: Pass, inversion: "dontInvert" | "attemptBoth" = "attemptBoth"): string | null {
  const sw = width * p.w, sh = height * p.h;
  // Enlarging a small crop (up to 2x) helps jsQR with tiny modules.
  const scale = Math.min(2, p.max / Math.max(sw, sh));
  const cw = Math.max(1, Math.round(sw * scale)), ch = Math.max(1, Math.round(sh * scale));
  const c = (canvas ??= document.createElement("canvas"));
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, width * p.x, height * p.y, sw, sh, 0, 0, cw, ch);
  const img = ctx.getImageData(0, 0, cw, ch);
  if (p.enhance) stretchContrast(img.data);
  const found = jsQR(img.data, cw, ch, { inversionAttempts: inversion });
  return found ? decodeBytes(found.binaryData, found.data) || null : null;
}

type Native = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type NativeCtor = { new (o: { formats: string[] }): Native; getSupportedFormats: () => Promise<string[]> };

/** The platform's own QR reader (Chrome on Android, macOS…): faster and more tolerant than jsQR. */
export async function nativeDetector(): Promise<Native | null> {
  const Ctor = (globalThis as unknown as { BarcodeDetector?: NativeCtor }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    return (await Ctor.getSupportedFormats()).includes("qr_code") ? new Ctor({ formats: ["qr_code"] }) : null;
  } catch {
    return null;
  }
}

export async function detectNative(d: Native | null, src: CanvasImageSource): Promise<string | null> {
  if (!d) return null;
  try {
    return (await d.detect(src))[0]?.rawValue || null;
  } catch {
    return null; // jsQR takes over
  }
}

/** Try everything on a single imported photo. */
export async function decodeStill(img: CanvasImageSource, width: number, height: number): Promise<string | null> {
  const native = await detectNative(await nativeDetector(), img);
  if (native) return native;
  for (const p of STILL_PASSES) {
    const text = decodePass(img, width, height, p);
    if (text) return text;
    await new Promise((r) => setTimeout(r)); // keep the page responsive
  }
  return null;
}
