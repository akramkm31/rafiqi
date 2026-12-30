import { describe, expect, it } from "vitest";
import { guideSchema, QUESTIONS, UNIVERSITIES } from "@/features/rafiqi/guide-rules.mjs";
import { answerFor, TOPICS, UNIVERSITY_NAMES } from "@/features/rafiqi/topics";
import { readSheet } from "../../../../scripts/import-guides.mjs";
import { readyGuides } from ".";
import published from "./published.json";

const TODAY = "2026-12-26";
const guide = (extra: object = {}) => ({ question: "carte.perdue", university: "usto", lang: "fr", answer: "Texte inventé pour le test, sans valeur.", source: "Source inventée", verifiedOn: "2026-12-20", reviewed: true, ...extra });
const without = (key: string) => Object.fromEntries(Object.entries(guide()).filter(([k]) => k !== key));

describe("which answers a student can see", () => {
  it("the published file follows the rules", () => {
    for (const g of published as unknown[]) expect(guideSchema.safeParse(g).error?.issues).toBeUndefined();
  });
  it("shows a checked one, with its source and date", () => {
    expect(readyGuides("fr", TODAY, [guide()])).toMatchObject([{ question: "carte.perdue", source: "Source inventée", verifiedOn: "2026-12-20", documents: [] }]);
  });
  it.each(["source", "verifiedOn", "reviewed", "answer", "university"])("hides one without %s", (key) => expect(readyGuides("fr", TODAY, [without(key)])).toEqual([]));
  it.each([
    ["from the future", { verifiedOn: "2026-12-27" }], ["checked too long ago", { verifiedOn: "2026-09-26" }], ["past its end", { validUntil: "2026-12-25" }],
    ["still a draft", { answer: "Le bureau est au bâtiment à compléter." }], ["with an unsafe link", { sourceUrl: "javascript:alert(1)" }], ["with a plain http link", { sourceUrl: "http://x.dz" }],
    ["with an unknown field", { verifiedBy: "Someone" }],
  ])("hides one %s", (_, extra) => expect(readyGuides("fr", TODAY, [guide(extra)])).toEqual([]));
  it("still shows one on its last day", () => {
    expect(readyGuides("fr", TODAY, [guide({ verifiedOn: "2026-09-27" })])).toHaveLength(1);
    expect(readyGuides("fr", TODAY, [guide({ validUntil: TODAY })])).toHaveLength(1);
  });
  it("prefers the student's language, then French", () => {
    const file = [guide({ lang: "en" }), guide(), guide({ lang: "ar" })];
    expect(readyGuides("ar", TODAY, file).map((g) => g.lang)).toEqual(["ar"]);
    expect(readyGuides("ar", TODAY, file.slice(0, 2)).map((g) => g.lang)).toEqual(["fr"]);
  });
  it("never gives the answer of another university", () => {
    const one = readyGuides("fr", TODAY, [guide()]), both = readyGuides("fr", TODAY, [guide({ university: "all" }), guide()]);
    expect(answerFor(one, "carte.perdue", "oran1")).toBeUndefined();
    expect(answerFor(both, "carte.perdue", "oran1")?.university).toBe("all");
    expect(answerFor(both, "carte.perdue", "usto")?.university).toBe("usto");
  });
  it("the screen and the rules know the same questions and universities", () => {
    expect(TOPICS.flatMap((t) => t.questions.map((q) => q.id)).sort()).toEqual([...QUESTIONS].sort());
    for (const t of TOPICS) for (const q of t.questions) expect(q.id.split(".")[0]).toBe(t.id);
    expect(UNIVERSITY_NAMES.map((u) => u.id)).toEqual([...UNIVERSITIES]);
  });
});

describe("the team's sheet", () => {
  const HEAD = "Code;Sujet;Question;Université;Langue;Réponse *;Lieu;Horaires;Documents;Dates à retenir;Source *;Lien de la source;Vérifiée le *;Vérifiée par *;Relue par *;Valable jusqu’au;Prête ?";
  const line = (c: Record<number, string> = {}) => ["carte.perdue", "Carte", "Perdue ?", "USTO-MB", "FR", '"Première ligne ; inventée.\r\nDeuxième ""ligne""."', "", "", '"- un\r\n- deux"', "", "Source inventée", "", "20/12/2026", "A", "B", "", "oui"].map((v, i) => c[i] ?? v).join(";");
  const read = (...rows: string[]) => readSheet(["\uFEFF" + HEAD, ...rows].join("\r\n"), TODAY);

  it("reads what Excel saves", () => {
    expect(read(line(), "")).toEqual({ errors: [], skipped: 0, guides: [guide({ answer: 'Première ligne ; inventée.\nDeuxième "ligne".', documents: ["un", "deux"] })] });
    expect(readSheet(["Code,Université,Langue,Réponse,Lieu,Horaires,Documents,Dates à retenir,Source,Lien de la source,Vérifiée le,Vérifiée par,Relue par,Valable jusqu'au,Prête", "carte.perdue,toutes,fr,Une réponse inventée pour le test,,,,,S,,2026-12-20,A,B,,Oui"].join("\n"), TODAY).guides).toMatchObject([{ university: "all" }]);
  });
  it("leaves out a row nobody marked as ready", () => expect(read(line({ 16: "" }))).toEqual({ guides: [], errors: [], skipped: 1 }));
  it.each([
    ["no source", { 10: "" }, "source"], ["no date", { 12: "" }, "verifiee le"], ["nobody checked", { 13: "" }, "vérifie"], ["no second reader", { 14: "" }, "relit"],
    ["the same person twice", { 14: " a " }, "autre personne"], ["a date to come", { 12: "01/02/2027" }, "futur"], ["an unknown question", { 0: "visa.prix" }, "code"], ["an unknown university", { 3: "Alger" }, "universite"],
  ])("refuses %s", (_, change, word) => {
    const r = read(line(change));
    expect(r.guides).toEqual([]); expect(r.errors).toHaveLength(1); expect(r.errors[0]).toContain("Ligne 2"); expect(r.errors[0]).toContain(word);
  });
  it("refuses the same answer twice and a sheet without its columns", () => {
    expect(read(line(), line()).errors).toHaveLength(1);
    expect(readSheet("Code;Source\ncarte.perdue;S", TODAY).errors[0]).toContain("Colonnes manquantes");
  });
});
