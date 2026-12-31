import { describe, expect, it } from "vitest";
import { BOOSTS, boostAt, boostWhenStuck } from "./motivation";

describe("words to keep going", () => {
  it("always says where the words come from, in the three languages", () => {
    for (const b of BOOSTS) {
      for (const l of ["fr", "en", "ar"] as const) {
        expect(b.source[l]).not.toBe("");
        expect(b.text[l] || (l === "ar" && b.verse)).toBeTruthy();
      }
      expect(b.kind === "verse").toBe(!!b.verse);
    }
  });
  it("changes each day and each time another is asked for, then comes round", () => {
    expect(boostAt(0, 10)).not.toBe(boostAt(0, 11));
    expect(boostAt(1, 10)).toBe(boostAt(0, 11));
    expect(boostAt(BOOSTS.length, 10)).toBe(boostAt(0, 10));
  });
  it("keeps to the kind chosen", () => {
    for (let i = 0; i < 9; i++) expect(boostAt(i, 3, "science").kind).toBe("science");
  });
  it("has words for a hard moment", () => {
    for (let i = 0; i < 9; i++) expect(boostWhenStuck(i).stuck).toBe(true);
  });
});
