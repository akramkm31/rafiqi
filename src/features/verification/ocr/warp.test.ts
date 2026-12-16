import { describe, expect, it } from "vitest";
import { centredCard, squareToQuad, warp, type Quad } from "@/features/verification/ocr/warp";

describe("card straightening", () => {
  it("maps the square's corners onto a tilted, perspective quad", () => {
    const q: Quad = [{ x: 10, y: 20 }, { x: 200, y: 40 }, { x: 180, y: 150 }, { x: 25, y: 130 }];
    const map = squareToQuad(q);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => {
      const p = map(u, v);
      expect(p.x).toBeCloseTo(q[i].x);
      expect(p.y).toBeCloseTo(q[i].y);
    });
  });
  it("copies the selected part of the picture", () => {
    // 2×1 picture: black then white. Select only the white half.
    const src = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
    const out = new Uint8ClampedArray(4);
    warp(src, 2, 1, [{ x: 1.5, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1.5, y: 1 }], out, 1, 1);
    expect(Array.from(out)).toEqual([255, 255, 255, 255]);
  });
  it("proposes a card-shaped box inside the picture", () => {
    const [a, , c] = centredCard(1000, 1000, 1);
    expect((c.x - a.x) / (c.y - a.y)).toBeCloseTo(1.586);
    expect(a.x).toBeCloseTo(0);
  });
});
