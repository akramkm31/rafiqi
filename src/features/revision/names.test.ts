import { describe, expect, it } from "vitest";
import { bareTitle } from "./names";

describe("bareTitle", () => {
  it("drops the year or semester after a title, and nothing else", () => {
    expect(["Analyse 1 - L1", "Algèbre (S2)", "Physique, Semestre 1 2026", "Analyse 1", "Structures de données", "L1"].map(bareTitle))
      .toEqual(["Analyse 1", "Algèbre", "Physique", "Analyse 1", "Structures de données", "L1"]);
  });
});
