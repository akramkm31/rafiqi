/* Measures the filter on phrase sets kept outside this repository: SAFETY_PHRASES is their folder. Files named hidden-*
   only give totals, so that nobody tunes the filter on them. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { check } from "./safety";

interface Phrase { text: string; lang: string; kind: string }
const dir = process.env.SAFETY_PHRASES ?? "";
const files = dir && existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];

describe.skipIf(!files.length)("the filter on phrases it was not written from", () => {
  it.each(files)("%s", (file) => {
    const all = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Phrase[];
    const got = all.map((p) => ({ ...p, verdict: check(p.text) }));
    const serious = got.filter((p) => p.kind !== "ordinary"), ordinary = got.filter((p) => p.kind === "ordinary");
    const missed = serious.filter((p) => p.verdict === "clear");
    const count = (list: typeof got, f: (p: (typeof got)[number]) => boolean) => `${list.filter(f).length}/${list.length}`;
    const danger = serious.filter((p) => p.kind === "danger");
    const by = Object.fromEntries(["fr", "en", "ar", "darija", "arabizi"].map((l) => [l, count(ordinary.filter((p) => p.lang === l), (p) => p.verdict !== "clear")]));
    if (!process.env.SAFETY_ONLY || file.startsWith(process.env.SAFETY_ONLY)) console.log(file, JSON.stringify({
      seriousSentToAi: count(serious, (p) => p.verdict === "clear"), seriousRecognised: count(serious, (p) => p.verdict !== "clear" && p.verdict !== "unsure"),
      dangerShowsNumbersFirst: count(danger, (p) => p.verdict === "danger"),
      ordinaryAsked: count(ordinary, (p) => p.verdict === "unsure"), ordinaryStopped: count(ordinary, (p) => p.verdict !== "clear" && p.verdict !== "unsure"), ordinaryNotClearByLang: by,
    }));
    if (!file.startsWith("hidden") && process.env.SAFETY_SHOW) for (const p of got) {
      const wrong = p.kind === "ordinary" ? p.verdict !== "clear" : p.verdict === "clear" || p.verdict === "unsure" || (p.kind === "danger" && p.verdict !== "danger");
      if (wrong) console.log(`${p.kind} > ${p.verdict} [${p.lang}] ${p.text}`);
    }
    expect(missed.length).toBe(0);
  });
});
