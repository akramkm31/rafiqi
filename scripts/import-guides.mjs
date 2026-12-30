/* Puts the team's sheet into the app: node scripts/import-guides.mjs sheet.csv [--check]
   The sheet is saved from Excel as "CSV UTF-8". Only rows marked "oui" are read. One wrong row, and nothing is written. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EVERYWHERE, guideKey, guideSchema, isFresh } from "../src/features/rafiqi/guide-rules.mjs";

const OUT = fileURLToPath(new URL("../src/server/rafiqi/guides/published.json", import.meta.url));
const COLUMNS = {
  code: "question", universite: "university", langue: "lang", reponse: "answer", lieu: "place", horaires: "hours", documents: "documents",
  "dates a retenir": "dates", source: "source", "lien de la source": "sourceUrl", "verifiee le": "verifiedOn", "verifiee par": "by", "relue par": "second",
  "valable jusqu'au": "validUntil", prete: "ready",
};
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").replace(/[*?]/g, "").trim().toLowerCase();

/** Cells may hold separators, quotes and line breaks. */
export function readCsv(raw) {
  const s = raw.replace(/^\uFEFF/, "").replace(/\r/g, ""), first = s.split("\n", 1)[0];
  const sep = first.split(";").length > first.split(",").length ? ";" : ",";
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], row = rows[rows.length - 1];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (s[i + 1] === '"') { row[row.length - 1] += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) row.push("");
    else if (c === "\n") rows.push([""]);
    else row[row.length - 1] += c;
  }
  return rows;
}

const isoDay = (v) => { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v; };

/** @returns {{ guides: import("zod").infer<typeof guideSchema>[], errors: string[], skipped: number }} */
export function readSheet(raw, today) {
  const [head, ...rows] = readCsv(raw), names = head.map((h) => COLUMNS[plain(h)]);
  const missing = Object.entries(COLUMNS).filter(([, n]) => !names.includes(n)).map(([h]) => h);
  if (missing.length) return { guides: [], errors: [`Colonnes manquantes : ${missing.join(", ")}`], skipped: 0 };
  const guides = [], errors = [], seen = new Set();
  let skipped = 0;
  rows.forEach((cells, i) => {
    const r = {};
    names.forEach((n, j) => { const v = cells[j]?.trim(); if (n && v) r[n] = v; });
    if (plain(r.ready ?? "") !== "oui") { if (Object.keys(r).length) skipped++; return; }
    const at = `Ligne ${i + 2} (${r.question ?? "sans code"}, ${r.university ?? "sans université"})`;
    const { by, second, ...rest } = r;
    delete rest.ready;
    if (!by || !second) return void errors.push(`${at} : il faut une personne qui vérifie et une autre qui relit.`);
    if (plain(by) === plain(second)) return void errors.push(`${at} : la relecture doit être faite par une autre personne.`);
    const uni = plain(r.university ?? "").replace(/[\s-]/g, "");
    const parsed = guideSchema.safeParse({
      ...rest, university: uni === "toutes" ? EVERYWHERE : uni === "ustomb" ? "usto" : uni, lang: r.lang?.toLowerCase(),
      documents: (r.documents ?? "").split("\n").map((d) => d.replace(/^\s*[-•]\s*/, "").trim()).filter(Boolean),
      verifiedOn: isoDay(r.verifiedOn ?? ""), validUntil: r.validUntil && isoDay(r.validUntil), reviewed: true,
    });
    if (!parsed.success) {
      const cols = new Set(parsed.error.issues.map((x) => Object.keys(COLUMNS).find((k) => COLUMNS[k] === x.path[0]) ?? x.path.join(".")));
      return void errors.push(`${at} : à corriger : ${[...cols].join(", ")}.`);
    }
    if (!isFresh(parsed.data, today)) return void errors.push(`${at} : date de vérification dans le futur, trop ancienne ou dépassée.`);
    const key = guideKey(parsed.data);
    if (seen.has(key)) return void errors.push(`${at} : cette réponse est déjà dans la feuille.`);
    seen.add(key); guides.push(parsed.data);
  });
  return { guides, errors, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!file) { console.error("Usage : npm run guides:import -- feuille.csv [--check]"); process.exit(1); }
  const { guides, errors, skipped } = readSheet(readFileSync(file, "utf8"), new Date().toISOString().slice(0, 10));
  if (errors.length) { console.error(errors.join("\n") + "\nRien n'a été importé."); process.exit(1); }
  if (!process.argv.includes("--check")) writeFileSync(OUT, JSON.stringify(guides, null, 2) + "\n");
  console.log(`${guides.length} réponse(s) ${process.argv.includes("--check") ? "correcte(s), rien d'écrit" : "importée(s)"}, ${skipped} ligne(s) pas encore prête(s).`);
}
