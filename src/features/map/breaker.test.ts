import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBreaker } from "./breaker";

let dir = "";
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "places-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); rmSync(dir, { recursive: true, force: true }); });

it("the breaker rests a failing server, then lets one request try it", () => {
  const b = createBreaker(3, 1000);
  for (let i = 0; i < 3; i++) { expect(b.allows("a", i)).toBe(true); b.fail("a", i); }
  expect(b.allows("a", 500)).toBe(false);
  expect(b.allows("b", 500)).toBe(true);
  expect(b.allows("a", 1500)).toBe(true);
  expect(b.allows("a", 1500)).toBe(false);
  b.fail("a", 1500);
  expect(b.allows("a", 2000)).toBe(false);
  expect(b.allows("a", 2600)).toBe(true);
  b.ok("a");
  expect(b.allows("a", 2600)).toBe(true);
});

describe("RAF-12: limits", () => {
  it("counts by student and by address, says how long to wait, and starts again", async () => {
    const { takePlaces, PLACES_LIMITS } = await import("@/server/places-limits");
    const max = PLACES_LIMITS.download.student, now = 3_600_000 * 1000;
    for (let i = 0; i < max; i++) expect(await takePlaces("download", { address: `10.0.0.${i}`, student: "s" }, now)).toBe(0);
    expect(await takePlaces("download", { address: "10.0.1.1", student: "s" }, now + 600_000)).toBe(3000);
    expect(await takePlaces("download", { address: "10.0.1.1", student: "other" }, now)).toBe(0);
    expect(await takePlaces("download", { address: "10.0.1.1", student: "s" }, now + 3_600_000)).toBe(0);
  });
  it("the route refuses areas that are too wide, outside Algeria or not plain numbers", async () => {
    const { GET } = await import("@/app/api/places/route");
    const ask = (q: string) => GET(new Request(`http://x.test/api/places?${q}`, { headers: { "x-forwarded-for": "41.9.9.9" } }));
    for (const q of ["", "s=35&w=-1&n=36&e=0", "s=48.8&w=2.3&n=48.9&e=2.4", "s=35.68&w=-0.7&n=0x24&e=-0.6", "s=1e1&w=1&n=2&e=2", "s=35.7&w=-0.6&n=35.6&e=-0.7"]) expect((await ask(q)).status).toBe(400);
  });
  it("the saved copies stay inside their limits: old ones go first, then the oldest", async () => {
    const { sweep } = await import("./overpass.server");
    const now = Date.now(), files = path.join(dir, "cache");
    (await import("node:fs")).mkdirSync(files);
    for (let i = 0; i < 10; i++) { const f = path.join(files, `${i}.json`); writeFileSync(f, "x".repeat(100)); utimesSync(f, new Date(now - i * 60_000), new Date(now - i * 60_000)); }
    const old = path.join(files, "9.json"); utimesSync(old, new Date(now - 31 * 86_400_000), new Date(now - 31 * 86_400_000));
    await sweep(now, files, 100, 100_000);
    expect(readdirSync(files)).toHaveLength(9);
    await sweep(now, files, 5, 100_000);
    expect(readdirSync(files).sort()).toEqual(["0.json", "1.json", "2.json", "3.json", "4.json"]);
    await sweep(now, files, 100, 250);
    expect(readdirSync(files).sort()).toEqual(["0.json", "1.json"]);
  });
});
