import { describe, expect, it } from "vitest";
import { snapBox } from "./places";
import { fromSnapshot } from "./snapshot.server";

describe("saved city places", () => {
  it("answers for a view inside a saved city, with places of that view only", async () => {
    const view = snapBox({ s: 35.68, w: -0.66, n: 35.72, e: -0.6 });
    const data = await fromSnapshot(view);
    expect(data!.places.filter((p) => p.cat === "food").length).toBeGreaterThan(20);
    expect(data!.places.every((p) => p.lat >= view.s && p.lat <= view.n && p.lon >= view.w && p.lon <= view.e)).toBe(true);
  });
  it("says nothing about an area that was not saved", async () => {
    expect(await fromSnapshot(snapBox({ s: 27.0, w: 2.4, n: 27.04, e: 2.44 }))).toBeUndefined();
  });
});
