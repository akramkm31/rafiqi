import { describe, expect, it } from "vitest";
import { parseCard } from "@/features/verification/cardParse";
import { decodeBytes, stretchContrast } from "@/features/verification/qrDecode";

describe("parseCard", () => {
  it("reads nested JSON", () => {
    expect(parseCard('{"student":{"nom":"Benali","prenom":"Sara","matricule":212131012345}}').fields).toEqual({ lastName: "Benali", firstName: "Sara", matricule: "212131012345" });
  });
  it("reads French and Arabic labels", () => {
    expect(parseCard("Nom de famille : Benali\nPrénom: Sara\nN° d'inscription: 2121\nSpécialité: Informatique").fields).toEqual({ lastName: "Benali", firstName: "Sara", matricule: "2121", field: "Informatique" });
    expect(parseCard("اللقب: بن علي\nالإسم: سارة\nرقم التسجيل: 2121").fields).toEqual({ lastName: "بن علي", firstName: "سارة", matricule: "2121" });
  });
  it("reads URL parameters after #", () => {
    expect(parseCard("https://univ.example/card#/v?matricule=2121").fields.matricule).toBe("2121");
  });
  it("never guesses from a bare code or birth data", () => {
    expect(parseCard("212131012345")).toMatchObject({ kind: "opaque", fields: {} });
    expect(parseCard("date de naissance: 2003-01-01\nlieu de naissance: Alger").fields).toEqual({});
  });
});

describe("decodeBytes", () => {
  it("handles UTF-8, Windows-1252 and Windows-1256", () => {
    expect(decodeBytes(new TextEncoder().encode("Prénom سارة"), "")).toBe("Prénom سارة");
    expect(decodeBytes([0x50, 0x72, 0xe9, 0x6e, 0x6f, 0x6d], "")).toBe("Prénom");
    expect(decodeBytes([0xd3, 0xc7, 0xd1, 0xc9], "")).toBe("سارة");
  });
});

describe("stretchContrast", () => {
  it("spreads a washed-out image over the full range", () => {
    const px = new Uint8ClampedArray([100, 100, 100, 255, 150, 150, 150, 255]);
    stretchContrast(px);
    expect([px[0], px[4]]).toEqual([0, 255]);
  });
});
