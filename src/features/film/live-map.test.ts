import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

type P = [number, number];
interface City { xy(a: number[]): P; way(a: P, b: P, tram?: boolean): P[] | null }
interface Line { n: string; s: [string, string, number, number, number][] }
const length = (l: P[]) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
const far = (p: P, l: P[]) => Math.min(...l.slice(1).map((q, i) => {
  const a = l[i], x = q[0] - a[0], y = q[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(p[0] - a[0] - x * k, p[1] - a[1] - y * k);
}));

describe("the living map of Oran", () => {
  let C: City, lines: Line[], places: [string, string, number, number, string][];
  beforeAll(async () => {
    vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} closePath() {} });
    const { city } = (await import("../../../film/engine/live-map.js")) as unknown as { city: (d: unknown) => City };
    C = city(JSON.parse(readFileSync("public/film/oran-map.json", "utf8")));
    ({ lines, places } = JSON.parse(readFileSync("film/engine/oran-lines.json", "utf8")));
  });

  it("draws the tram on its real track, past every station", () => {
    const at = lines[0].s.map((s) => C.xy([s[2], s[3]])), track = C.way(at[0], at[at.length - 1], true)!;
    expect(lines[0].n).toBe("Tram");
    expect(length(track)).toBeGreaterThan(15000);
    expect(length(track)).toBeLessThan(21000);
    for (const p of at) expect(far(p, track)).toBeLessThan(40);
  });

  it("finds a road between the usual places, from one end to the other", () => {
    for (const a of places.slice(0, 8)) for (const b of places.slice(0, 40)) {
      const p = C.xy([a[2], a[3]]), q = C.xy([b[2], b[3]]), d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < 800) continue;
      const way = C.way(p, q);
      expect(way, `${a[0]} to ${b[0]}`).not.toBeNull();
      expect(length(way!), `${a[0]} to ${b[0]}`).toBeLessThan(d * 4.5);
      expect(Math.hypot(way![0][0] - p[0], way![0][1] - p[1])).toBeLessThan(1500);
    }
  });
});
