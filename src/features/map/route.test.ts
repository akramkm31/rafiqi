import { describe, expect, it } from "vitest";
import { WILAYAS } from "@/features/assistant/data";
import { CITY_CENTERS } from "./cities";
import { routeEmbedUrl, routeOpenUrl, routeOrigin, type Mode } from "./route";

const ORAN = "Cathédrale du Sacré-Cœur, Oran, Algérie";
const COORDINATES = /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?/;

describe("route start", () => {
  it("is a public landmark in Oran", () => {
    expect(routeOrigin("oran", null)).toBe(ORAN);
  });
  it("is a name in every city: Google shows the nearest business for bare coordinates", () => {
    expect(Object.keys(CITY_CENTERS).sort()).toEqual(WILAYAS.map((w) => w.id).sort());
    for (const w of WILAYAS) {
      const start = routeOrigin(w.id, null);
      expect(start).not.toMatch(COORDINATES);
      expect(start).toContain(`${w.fr}, Algérie`);
    }
  });
  it("is the person's own position once they share it", () => {
    expect(routeOrigin("oran", [35.7123456, -0.5])).toBe("35.71235,-0.50000");
  });
});

describe("route address", () => {
  const route = { origin: routeOrigin("oran", null), destination: "USTO-MB, وهران, Algérie" };

  it.each<[Mode, string | null]>([["driving", null], ["transit", "r"], ["walking", "w"]])("embeds the %s route without a key", (mode, flag) => {
    const url = new URL(routeEmbedUrl({ ...route, mode, lang: "ar" }));
    expect(url.origin + url.pathname).toBe("https://maps.google.com/maps");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      saddr: ORAN, daddr: route.destination, hl: "ar", output: "embed", ...(flag && { dirflg: flag }),
    });
  });
  it("embeds the route with a key", () => {
    const url = new URL(routeEmbedUrl({ ...route, mode: "transit", lang: "fr", key: "test", satellite: true }));
    expect(url.pathname).toBe("/maps/embed/v1/directions");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      key: "test", origin: ORAN, destination: route.destination, mode: "transit", language: "fr", maptype: "satellite",
    });
  });
  it("opens the same route in Google Maps", () => {
    const url = new URL(routeOpenUrl({ ...route, mode: "driving" }));
    expect(url.searchParams.get("origin")).toBe(ORAN);
    expect(url.searchParams.get("destination")).toBe(route.destination);
  });
});
