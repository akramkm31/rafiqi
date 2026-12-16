/** Straightening a card from its four corners (pure maths, no canvas). */

export interface Point { x: number; y: number }
/** Top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point];

/** A card-shaped rectangle centred in a `w`×`h` picture, `fill` of the room it could take. */
export function centredCard(w: number, h: number, fill = 0.92): Quad {
  const cw = Math.min(w, h * 1.586) * fill, ch = cw / 1.586;
  const x = (w - cw) / 2, y = (h - ch) / 2;
  return [{ x, y }, { x: x + cw, y }, { x: x + cw, y: y + ch }, { x, y: y + ch }];
}

/** Maps the unit square onto a quadrilateral, perspective included (Heckbert's method). */
export function squareToQuad([p0, p1, p2, p3]: Quad): (u: number, v: number) => Point {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1 || 1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + h * p3.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + h * p3.y;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return { x: (a * u + b * v + p0.x) / w, y: (d * u + e * v + p0.y) / w };
  };
}

/** Fills `out` (RGBA, ow×oh) with what lies inside `quad` in `src`, using bilinear sampling. */
export function warp(src: Uint8ClampedArray, sw: number, sh: number, quad: Quad, out: Uint8ClampedArray, ow: number, oh: number) {
  const map = squareToQuad(quad);
  for (let oy = 0; oy < oh; oy++) {
    for (let ox = 0; ox < ow; ox++) {
      const p = map((ox + 0.5) / ow, (oy + 0.5) / oh);
      const x = Math.min(sw - 1, Math.max(0, p.x - 0.5)), y = Math.min(sh - 1, Math.max(0, p.y - 0.5));
      const x0 = x | 0, y0 = y | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const fx = x - x0, fy = y - y0, o = (oy * ow + ox) * 4;
      for (let c = 0; c < 3; c++) {
        const top = src[(y0 * sw + x0) * 4 + c] * (1 - fx) + src[(y0 * sw + x1) * 4 + c] * fx;
        const bottom = src[(y1 * sw + x0) * 4 + c] * (1 - fx) + src[(y1 * sw + x1) * 4 + c] * fx;
        out[o + c] = top * (1 - fy) + bottom * fy;
      }
      out[o + 3] = 255;
    }
  }
}
