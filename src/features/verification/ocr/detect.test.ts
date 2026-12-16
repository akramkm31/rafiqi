import { describe, expect, it } from "vitest";
import { detectCard, sameQuad, sharpness } from "./detect";
import type { Point, Quad } from "./warp";

const W = 320, H = 240;

/** A light card with dark "print" on a darker table. */
function scene(corners: Point[], table = 70, card = 215) {
  const gray = new Uint8Array(W * H).fill(table);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = corners.every((a, i) => {
        const b = corners[(i + 1) % 4];
        return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0;
      });
      if (inside) gray[y * W + x] = card;
    }
  }
  // A few text-like blocks in the middle of the card.
  const cx = corners.reduce((s, p) => s + p.x, 0) / 4, cy = corners.reduce((s, p) => s + p.y, 0) / 4;
  for (let row = -2; row <= 2; row++) for (let x = -50; x < 50; x++) if (x % 9 < 5) for (let y = 0; y < 4; y++) gray[Math.round(cy + row * 14 + y) * W + Math.round(cx + x)] = 40;
  return gray;
}

const near = (found: Quad | null, expected: Point[]) => {
  expect(found).not.toBeNull();
  found!.forEach((p, i) => expect(Math.hypot(p.x - expected[i].x, p.y - expected[i].y)).toBeLessThan(6));
};

describe("detectCard", () => {
  it("finds a straight card", () => {
    const c = [{ x: 50, y: 50 }, { x: 270, y: 50 }, { x: 270, y: 189 }, { x: 50, y: 189 }];
    near(detectCard(scene(c), W, H), c);
  });

  it("finds a tilted card", () => {
    const c = [{ x: 60, y: 35 }, { x: 275, y: 65 }, { x: 256, y: 200 }, { x: 41, y: 170 }];
    near(detectCard(scene(c), W, H), c);
  });

  it("finds a dark card on a light table", () => {
    const c = [{ x: 50, y: 50 }, { x: 270, y: 50 }, { x: 270, y: 189 }, { x: 50, y: 189 }];
    near(detectCard(scene(c, 230, 120), W, H), c);
  });

  it("returns a card held upright with a long side first", () => {
    const c = [{ x: 100, y: 15 }, { x: 228, y: 15 }, { x: 228, y: 218 }, { x: 100, y: 218 }];
    near(detectCard(scene(c), W, H), [c[3], c[0], c[1], c[2]]);
  });

  it("finds nothing in an empty picture or a square", () => {
    expect(detectCard(new Uint8Array(W * H).fill(90), W, H)).toBeNull();
    expect(detectCard(scene([{ x: 80, y: 40 }, { x: 240, y: 40 }, { x: 240, y: 200 }, { x: 80, y: 200 }]), W, H)).toBeNull();
  });
});

describe("sharpness", () => {
  it("is lower for a blurred picture", () => {
    const sharp = scene([{ x: 50, y: 50 }, { x: 270, y: 50 }, { x: 270, y: 189 }, { x: 50, y: 189 }]);
    const blurred = sharp.slice();
    for (let pass = 0; pass < 4; pass++) for (let i = W + 1; i < blurred.length - W - 1; i++) blurred[i] = (blurred[i - 1] + blurred[i] + blurred[i + 1] + blurred[i - W] + blurred[i + W]) / 5;
    expect(sharpness(blurred, W, H)).toBeLessThan(sharpness(sharp, W, H) / 3);
  });
});

describe("sameQuad", () => {
  const a: Quad = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 6 }, { x: 0, y: 6 }];
  it("tolerates a small shake and rejects a move", () => {
    expect(sameQuad(a, a.map((p) => ({ x: p.x + 1, y: p.y })) as Quad, 2)).toBe(true);
    expect(sameQuad(a, a.map((p) => ({ x: p.x + 5, y: p.y })) as Quad, 2)).toBe(false);
  });
});
