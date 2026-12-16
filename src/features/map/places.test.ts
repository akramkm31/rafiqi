import { describe, expect, it } from "vitest";
import { snapBox, toPlaces, validBox } from "./places";

describe("search area", () => {
  it("widens a view to the shared grid", () => {
    expect(snapBox({ s: 35.671, w: -0.681, n: 35.729, e: -0.579 })).toEqual({ s: 35.66, w: -0.7, n: 35.74, e: -0.56 });
  });
  it("refuses huge, inverted, foreign or missing areas", () => {
    expect(validBox({ s: 35.66, w: -0.7, n: 35.74, e: -0.56 })).toBe(true);
    expect(validBox({ s: 30, w: 0, n: 36, e: 6 })).toBe(false);
    expect(validBox({ s: 35.7, w: 0, n: 35.6, e: 0.1 })).toBe(false);
    expect(validBox({ s: 48.8, w: 2.3, n: 48.9, e: 2.4 })).toBe(false);
    expect(validBox({ s: Number.NaN, w: 0, n: 1, e: 1 })).toBe(false);
  });
});

describe("toPlaces", () => {
  it("keeps useful details and skips what has no position or category", () => {
    const places = toPlaces([
      { type: "node", id: 1, lat: 35.7, lon: -0.6, tags: { amenity: "restaurant", "name:fr": "Chez Test", cuisine: "regional;pizza", "addr:street": "Rue A", "addr:city": "Oran", "contact:phone": "+213 1" } },
      { type: "way", id: 2, center: { lat: 35.71, lon: -0.61 }, tags: { building: "dormitory" } },
      { type: "node", id: 3, lat: 35.7, lon: -0.6, tags: { amenity: "bank" } },
      { type: "way", id: 4, tags: { amenity: "cafe" } },
    ]);
    expect(places.map((p) => [p.id, p.cat])).toEqual([["node1", "food"], ["way2", "housing"]]);
    expect(places[0]).toMatchObject({ name: "Chez Test", cuisine: "regional, pizza", address: "Rue A, Oran", phone: "+213 1" });
  });
  it("drops links that are not web pages", () => {
    const link = (website: string) => toPlaces([{ type: "node", id: 1, lat: 1, lon: 1, tags: { amenity: "cafe", website } }])[0].website;
    expect(link("javascript:alert(1)")).toBeUndefined();
    expect(link("example.dz")).toBe("https://example.dz/");
  });
});
