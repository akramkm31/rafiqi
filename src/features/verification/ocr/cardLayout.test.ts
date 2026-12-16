import { describe, expect, it } from "vitest";
import { alignToTitle, cleanArabic, cleanDigits, cleanLatin, isSettled, isTitle, vote, KNOWN_FIELDS, KNOWN_UNIVERSITIES, snap } from "@/features/verification/ocr/cardLayout";

describe("student card layout", () => {
  it("recognises the card title despite small OCR mistakes", () => {
    for (const t of ["بطاقة الطالب", "بطاقة الطاب", "- بطاقة الطالب ."]) expect(isTitle(t)).toBe(true);
    expect(isTitle("وزارة التعليم العالي")).toBe(false);
  });
  it("moves the zones to where the title really is", () => {
    const fit = alignToTitle({ x0: 391, y0: 182, x1: 591, y1: 202 }, 1000);
    expect([fit.x, fit.y, fit.w].map(Math.round)).toEqual([0, 20, 1000]);
  });
  it("cleans OCR text", () => {
    expect(cleanLatin("= Benali | a")).toBe("BENALI");
    expect(cleanArabic("سارة .: 8")).toBe("سارة");
    expect(cleanArabic("و رياضيات و إعلام ص")).toBe("رياضيات و إعلام");
    expect(cleanDigits("21 2131012345\n99")).toBe("212131012345");
    expect(cleanDigits("1234")).toBe("");
  });
  it("stops early only on two identical confident readings", () => {
    const sure = { text: "BENALI", confidence: 90 };
    expect(isSettled([sure])).toBe(false);
    expect(isSettled([sure, { text: "BENAL", confidence: 90 }])).toBe(false);
    expect(isSettled([sure, { text: "BENALI", confidence: 40 }])).toBe(false);
    expect(isSettled([sure, sure])).toBe(true);
  });
  it("keeps the reading the others agree with, and nothing when unsure", () => {
    expect(vote([{ text: "BENALI", confidence: 20 }, { text: "BENAL", confidence: 10 }, { text: "XQZ", confidence: 40 }])).toBe("BENALI");
    expect(vote([{ text: "XQZ", confidence: 40 }])).toBe("");
    expect(vote([{ text: "XQZ", confidence: 30 }, { text: "XQZ", confidence: 44 }], 50)).toBe("");
  });
});

describe("snap", () => {
  it("repairs a slightly misread university name", () => {
    expect(snap("جامعة وهران لقطوم والتكتولوجيا", KNOWN_UNIVERSITIES)).toBe("جامعة وهران للعلوم والتكنولوجيا");
  });
  it("leaves an unknown reading alone", () => {
    expect(snap("ير ارا", KNOWN_FIELDS)).toBe("ير ارا");
    expect(snap("", KNOWN_FIELDS)).toBe("");
  });
});
