import { CARD_RATIO, ZONES, type ZoneId } from "@/features/verification/ocr/cardLayout";
import { detectCard, grayscale } from "@/features/verification/ocr/detect";
import { warp, type Quad } from "@/features/verification/ocr/warp";

/** Canvas work done before OCR: turning the photo, cutting out the card and cleaning up each zone. */

export type Source = HTMLImageElement | HTMLCanvasElement;

/** `soft` smooths the blocky noise of compressed photos. */
export interface Variant { height: number; median?: boolean; threshold?: number; soft?: boolean }

/** Several ways of cleaning the same zone; blurry or glossy cards read well with some and not others. */
export const VARIANTS: Variant[] = [{ height: 64, median: true }, { height: 90, median: true }, { height: 90 }, { height: 48 }, { height: 36, median: true, threshold: 150 }, { height: 64, threshold: 120 }, { height: 64, soft: true }];

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D is not available");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}

/** The whole image turned by `deg`, longest side at most `max`. */
export function turned(src: Source, deg: number, max: number): HTMLCanvasElement {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const scale = Math.min(1, max / Math.max(sw, sh));
  const rad = (deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
  const { c, ctx } = canvas((sw * cos + sh * sin) * scale, (sw * sin + sh * cos) * scale);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(src, (-sw * scale) / 2, (-sh * scale) / 2, sw * scale, sh * scale);
  return c;
}

/** The card's corners in a photo, or null when its outline does not stand out. */
export function findCard(picture: HTMLCanvasElement): Quad | null {
  const small = turned(picture, 0, 320);
  const ctx = small.getContext("2d");
  if (!ctx) return null;
  const quad = detectCard(grayscale(ctx.getImageData(0, 0, small.width, small.height).data), small.width, small.height);
  const k = picture.width / small.width;
  return quad && (quad.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad);
}

/** The top of a flat card, where the title is printed. */
export function headerOf(card: HTMLCanvasElement): HTMLCanvasElement {
  const { c, ctx } = canvas(card.width, card.height * 0.42);
  ctx.drawImage(card, 0, 0);
  return c;
}

/** Cuts out the card, at a size where its small print is comfortable to read. */
export function cutCard(image: HTMLCanvasElement, r: { x: number; y: number; w: number }) {
  const width = 1500;
  const { c, ctx } = canvas(width, width * CARD_RATIO);
  const k = width / r.w;
  ctx.drawImage(image, -r.x * k, -r.y * k, image.width * k, image.height * k);
  return c;
}

/** The part of the picture inside the four corners, straightened to a flat card. */
export function straighten(src: HTMLCanvasElement, quad: Quad): HTMLCanvasElement {
  const from = src.getContext("2d", { willReadFrequently: true });
  if (!from) throw new Error("Canvas 2D is not available");
  const { c, ctx } = canvas(1500, 1500 * CARD_RATIO);
  const out = ctx.createImageData(c.width, c.height);
  warp(from.getImageData(0, 0, src.width, src.height).data, src.width, src.height, quad, out.data, c.width, c.height);
  ctx.putImageData(out, 0, 0);
  return c;
}

/** 3×3 average on grayscale, applied twice. */
export function soften(gray: Uint8Array, w: number, h: number) {
  let out = gray;
  for (let pass = 0; pass < 2; pass++) {
    const from = out;
    out = from.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += from[(y + dy) * w + x + dx];
        out[y * w + x] = sum / 9;
      }
    }
  }
  return out;
}

/** 3×3 median on grayscale: removes the card's print grain and compression noise. */
export function median(gray: Uint8Array, w: number, h: number) {
  const out = gray.slice();
  const n = new Uint8Array(9);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      for (let k = 0, dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n[k++] = gray[(y + dy) * w + x + dx];
      out[y * w + x] = n.sort()[4];
    }
  }
  return out;
}

/** One zone of the card, cleaned up, as an image for OCR. */
export function zoneImage(card: HTMLCanvasElement, id: ZoneId, v: Variant): HTMLCanvasElement {
  const z = ZONES[id];
  const sw = (z.x1 - z.x0) * card.width, sh = (z.y1 - z.y0) * card.height;
  const w = Math.round((sw * v.height) / sh), h = v.height, pad = 12;
  const { c, ctx } = canvas(w + pad * 2, h + pad * 2);
  ctx.drawImage(card, z.x0 * card.width, z.y0 * card.height, sw, sh, pad, pad, w, h);
  const img = ctx.getImageData(pad, pad, w, h);
  let gray: Uint8Array = new Uint8Array(w * h);
  for (let j = 0; j < gray.length; j++) gray[j] = (img.data[j * 4] * 77 + img.data[j * 4 + 1] * 150 + img.data[j * 4 + 2] * 29) >> 8;
  if (v.soft) gray = soften(gray, w, h);
  if (v.median) gray = median(gray, w, h);
  let lo = 255, hi = 0;
  for (const g of gray) { if (g < lo) lo = g; if (g > hi) hi = g; }
  const range = Math.max(1, hi - lo);
  for (let j = 0; j < gray.length; j++) {
    let g = ((gray[j] - lo) * 255) / range;
    if (v.threshold) g = g > v.threshold ? 255 : 0;
    img.data[j * 4] = img.data[j * 4 + 1] = img.data[j * 4 + 2] = g;
  }
  ctx.putImageData(img, pad, pad);
  return c;
}
