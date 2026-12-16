/**
 * Finds the four corners of a card in a photo (pure functions on grayscale, tested without a canvas).
 * Edges → straight lines (Hough) → the card-shaped quadrilateral whose four sides are best supported.
 * Meant for small images (longest side about 320 px): fast enough to run on live video.
 */
import type { Point, Quad } from "@/features/verification/ocr/warp";

/** Largest tilt of a side that is still recognised, in degrees. */
const MAX_TILT = 25;
const PEAKS = 7;

interface Line { theta: number; rho: number; votes: number }

export function grayscale(rgba: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(rgba.length / 4);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
  return gray;
}

/** How crisp the picture is (variance of the Laplacian): a blurred photo scores low. */
export function sharpness(gray: Uint8Array, w: number, h: number): number {
  let sum = 0, squares = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      sum += l; squares += l * l; n++;
    }
  }
  return n ? squares / n - (sum / n) ** 2 : 0;
}

/** 1 where there is a roughly horizontal edge, 2 where roughly vertical. */
function edges(gray: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - 1] - gray[i + w - 1];
      const gy = gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1];
      if (Math.abs(gx) + Math.abs(gy) > 60) out[i] = Math.abs(gy) > Math.abs(gx) ? 1 : 2;
    }
  }
  return out;
}

/** The strongest straight lines. `flat`: y·cos − x·sin = rho; otherwise x·cos + y·sin = rho. */
function lines(map: Uint8Array, w: number, h: number, flat: boolean): Line[] {
  const offset = Math.ceil(w + h), size = offset * 2;
  const angles = Array.from({ length: MAX_TILT * 2 + 1 }, (_, i) => ((i - MAX_TILT) * Math.PI) / 180);
  const cos = angles.map(Math.cos), sin = angles.map(Math.sin);
  const acc = new Uint16Array(angles.length * size);
  const kind = flat ? 1 : 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (map[y * w + x] !== kind) continue;
      for (let t = 0; t < angles.length; t++) {
        const rho = flat ? y * cos[t] - x * sin[t] : x * cos[t] + y * sin[t];
        acc[t * size + Math.round(rho) + offset]++;
      }
    }
  }
  const min = (flat ? w : h) * 0.18;
  const found: Line[] = [];
  for (let t = 0; t < angles.length; t++) {
    for (let r = 0; r < size; r++) if (acc[t * size + r] >= min) found.push({ theta: angles[t], rho: r - offset, votes: acc[t * size + r] });
  }
  found.sort((a, b) => b.votes - a.votes);
  const best: Line[] = [];
  for (const l of found) {
    if (best.every((b) => Math.abs(b.rho - l.rho) > 8)) best.push(l);
    if (best.length === PEAKS) break;
  }
  return best;
}

function cross(flat: Line, up: Line): Point {
  const s = Math.sin(flat.theta), c = Math.cos(flat.theta), su = Math.sin(up.theta), cu = Math.cos(up.theta);
  // -s·x + c·y = flat.rho  and  cu·x + su·y = up.rho
  const det = -s * su - c * cu;
  return { x: (flat.rho * su - c * up.rho) / det, y: (-s * up.rho - flat.rho * cu) / det };
}

/** Share of a side that really lies on an edge of the right direction. */
function support(map: Uint8Array, w: number, h: number, a: Point, b: Point, kind: number): number {
  const n = 40;
  let hit = 0;
  for (let k = 0; k < n; k++) {
    const t = 0.05 + (0.9 * k) / (n - 1);
    const x = Math.round(a.x + (b.x - a.x) * t), y = Math.round(a.y + (b.y - a.y) * t);
    for (let d = -2; d <= 2; d++) {
      const px = kind === 2 ? x + d : x, py = kind === 1 ? y + d : y;
      if (px >= 0 && py >= 0 && px < w && py < h && map[py * w + px] === kind) { hit++; break; }
    }
  }
  return hit / n;
}

const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The card's corners, or null when no card-shaped outline stands out. A card held upright is returned with a
 * long side first, so straightening it always gives a landscape card.
 */
export function detectCard(gray: Uint8Array, w: number, h: number, minArea = 0.18): Quad | null {
  const map = edges(gray, w, h);
  const flats = lines(map, w, h, true), ups = lines(map, w, h, false);
  const margin = Math.max(w, h) * 0.03;
  const inside = (p: Point) => p.x >= -margin && p.y >= -margin && p.x <= w + margin && p.y <= h + margin;
  let best: Quad | null = null, bestScore = 0;
  for (const top of flats) for (const bottom of flats) {
    for (const left of ups) for (const right of ups) {
      const q: Quad = [cross(top, left), cross(top, right), cross(bottom, right), cross(bottom, left)];
      const [tl, tr, br, bl] = q;
      if (!q.every(inside) || tr.x <= tl.x || bl.y <= tl.y || br.y <= tr.y || br.x <= bl.x) continue;
      const wide = (length(tl, tr) + length(bl, br)) / 2, tall = (length(tl, bl) + length(tr, br)) / 2;
      const ratio = Math.max(wide, tall) / Math.min(wide, tall);
      const area = (wide * tall) / (w * h);
      if (ratio < 1.35 || ratio > 1.85 || area < minArea) continue;
      const sides = [support(map, w, h, tl, tr, 1), support(map, w, h, tr, br, 2), support(map, w, h, bl, br, 1), support(map, w, h, tl, bl, 2)];
      if (Math.min(...sides) < 0.7) continue;
      const score = (sides.reduce((s, v) => s + v, 0) / 4) ** 2 * Math.sqrt(area);
      if (score > bestScore) { bestScore = score; best = wide >= tall ? q : [bl, tl, tr, br]; }
    }
  }
  return best;
}

/** Whether two detections are the same card held still (`tolerance` in pixels). */
export const sameQuad = (a: Quad, b: Quad, tolerance: number) => a.every((p, i) => length(p, b[i]) <= tolerance);
