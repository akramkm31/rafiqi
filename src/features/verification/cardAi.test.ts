import { describe, expect, it } from "vitest";
import { mergeReadings, toFields, type CardResult } from "./cardAi";

const blank: CardResult = { isStudentCard: true, lastName: null, firstName: null, lastNameAr: null, firstNameAr: null, matricule: null, university: null, field: null, branch: null, level: null, birthDate: null };

describe("toFields", () => {
  it("keeps only what was read", () => {
    expect(toFields({ ...blank, lastName: " TEST ", matricule: "123", birthDate: "2001-02-03" })).toEqual({ lastName: "TEST", matricule: "123", birthDate: "2001-02-03" });
  });
  it("drops a date that is not YYYY-MM-DD", () => {
    expect(toFields({ ...blank, birthDate: "03/02/2001" })).toEqual({});
  });
  it("returns nothing for a photo that is not a student card", () => {
    expect(toFields({ ...blank, isStudentCard: false, lastName: "X" })).toEqual({});
  });
});

describe("mergeReadings", () => {
  it("accepts two readers that agree despite spacing and Arabic variants", () => {
    expect(mergeReadings({ firstName: "FARAH FATIMA", firstNameAr: "فاطمة" }, { firstName: "FARAHFATIMA", firstNameAr: "فاطمه" }).check).toEqual([]);
  });
  it("keeps Claude's value and flags a disagreement", () => {
    expect(mergeReadings({ matricule: "212137067963" }, { matricule: "212137067968" })).toEqual({ fields: { matricule: "212137067963" }, check: ["matricule"] });
  });
  it("fills a blank from the OCR and flags it", () => {
    expect(mergeReadings({}, { lastName: "SMAHI" })).toEqual({ fields: { lastName: "SMAHI" }, check: ["lastName"] });
  });
  it("ignores an Arabic fallback in a Latin name", () => {
    expect(mergeReadings({ lastName: "SMAHI" }, { lastName: "سماحي" }).check).toEqual([]);
  });
});
