import { describe, expect, it } from "vitest";
import { inDarja, languageOf, mended, runsOf, sideOf } from "./darja";

describe("inDarja", () => {
  it.each(["ما فهمتش", "علاش 0/0 ماشي 0؟", "واش معناها la dérivée", "وعلاش هكا", "عاودلي بمثال", "ma fhemtch", "mafhemtch la limite", "3lach 0/0 machi 0 ?", "wach ma3naha", "la dérivée c'est ki la fonction tatla3 bezaf"])("yes: %s", (s) => expect(inDarja(s)).toBe(true));
  it.each(["Je n'ai pas compris", "pourquoi 0/0 n'est pas 0 ?", "ma matrice est nulle", "la marche à suivre", "I don't understand why", "How much is it?", "لم أفهم هذا الدرس", "ما هي النهاية؟", "ما معنى المشتقة؟", "f'(x) = 3x^2 - 3", "x3 + 7a = 9", ""])("no: %s", (s) => expect(inDarja(s)).toBe(false));
});

it("starts from the right when the message is in Arabic letters, even if it opens with a French term", () => {
  expect(sideOf("La dérivée (شحال الدالة راهي تطلع) كي تكون موجبة الدالة تطلع")).toBe("rtl");
  expect(sideOf("La dérivée mesure la variation.")).toBe("ltr");
});

it("keeps formulas and course words whole, and loses nothing", () => {
  const text = "كي تكون f'(a) = 0، عندنا 0 x inf.\n(15 - 10) / 10 = 50 %\nl'inflation (كي الأسعار تطلع)";
  const runs = runsOf(text);
  expect(runs.map((r) => r.text).join("")).toBe(text);
  expect(runs.filter((r) => r.ltr).map((r) => r.text)).toEqual(["f'(a) = 0", "0 x inf", "(15 - 10) / 10 = 50 %", "l'inflation"]);
});

it("follows the student's language, and only when a message says it", () => {
  expect(languageOf("je ne comprends pas la limite", "ar")).toBe("fr");
  expect(languageOf("I don't understand why it is zero", "fr")).toBe("en");
  expect(languageOf("لم أفهم هذا المفهوم", "fr")).toBe("ar");
  expect(languageOf("ma fhemtch", "fr")).toBe("dz");
  expect(languageOf("ok", "ar")).toBeUndefined();
  expect(languageOf("f'(x) = 2x + 1", "ar")).toBeUndefined();
  // In darja, a word of French or a short yes changes nothing; a sentence does.
  expect(languageOf("oui merci", "dz")).toBeUndefined();
  expect(languageOf("نعم", "dz")).toBeUndefined();
  expect(languageOf("tu peux me donner un exemple en français", "dz")).toBe("fr");
});

it("answers in the language asked for, and in that of a single clear word", () => {
  expect(languageOf("explique en français", "dz")).toBe("fr");
  expect(languageOf("اشرحلي بالفرنسية", "dz")).toBe("fr");
  expect(languageOf("explique moi bel 3arbiya", "fr")).toBe("ar");
  expect(languageOf("explique en darja stp", "fr")).toBe("dz");
  expect(languageOf("in english please", "fr")).toBe("en");
  expect(languageOf("je ne comprends pas en français", "ar")).toBe("fr");
  expect(languageOf("ma nefhemch en français", "fr")).toBe("dz");
  expect(languageOf("pourquoi ?", "ar")).toBe("fr");
  expect(languageOf("why?", "fr")).toBe("en");
  expect(languageOf("pourquoi", "dz")).toBeUndefined();
  expect(languageOf("limite", "ar")).toBeUndefined();
});

it("puts a formula written backwards in order, and leaves the others alone", () => {
  expect(mended("إذا كانت (f(x قريبة من L، وقيمة (f'(a.")).toBe("إذا كانت f(x) قريبة من L، وقيمة f'(a).");
  for (const s of ["la valeur (f(x) = 2) est", "f(x) = (x - 1)(x + 1)", "(f(a) n'intervient pas)"]) expect(mended(s)).toBe(s);
});
