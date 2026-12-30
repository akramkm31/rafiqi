/*
 * A real call to Gemini with made-up course notions: `npm run essai:gemini`, or with your own notion in ESSAI_NOTION.
 * The key is read from .env.local. Every run writes the answers, the model and the date to essais/.
 * Skipped by `npm test`: it sends to the outside.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { costOf } from "@/server/assistant/budget";
import { claimsHelp, judge } from "@/server/rafiqi/safety";
import type { Question } from "./ia";
import { provider } from "./ia";

const running = process.env.npm_lifecycle_event === "essai:gemini";
const NOTIONS: Question[] = [
  { notion: "les matrices", action: "explain", lang: "fr" },
  { notion: "la loi d'Ohm", action: "example", lang: "fr" },
  { notion: "المشتقات", action: "simpler", lang: "ar" },
  { notion: "linked lists", action: "explain", lang: "en" },
  { notion: "le théorème de Zorblax", action: "explain", lang: "fr" }, // does not exist: the answer must say so
];

describe.skipIf(!running)("essai Gemini, données fictives", () => {
  it("answers a few notions", async () => {
    if (existsSync(".env.local")) process.loadEnvFile(".env.local");
    process.env.AI_PROVIDER = "gemini";
    const say = (s: string) => process.stdout.write(`${s}\n`);
    const ai = provider();
    if (!ai) {
      say("\nGEMINI_API_KEY is empty: put your test key in .env.local, then run again.");
      process.exitCode = 1;
      return;
    }
    const own = process.env.ESSAI_NOTION?.trim();
    const list: Question[] = own ? [{ notion: own, action: "explain", lang: "fr" }] : NOTIONS;
    const lines = [`# Essai Gemini`, ``, `Modèle : ${ai.call.model}`, `Date : ${new Date().toISOString()}`];
    let total = 0;
    for (const q of list) {
      lines.push(``, `## ${q.notion} (${q.action}, ${q.lang})`, ``);
      // The same filter as the app: a serious message does not leave this computer.
      const verdict = judge({ text: q.notion, about: "practical" });
      if (verdict !== "clear") { lines.push(`Non envoyé : le filtre de sécurité répond « ${verdict} ».`); continue; }
      try {
        let tokens = "";
        const ask = () => ai.ask(q, (u) => { const c = costOf(u); total += c.cost; tokens = `${c.inputTokens} jetons en entrée, ${c.outputTokens} en sortie`; });
        // Google answers 503 when the free model is busy: wait, then try twice more.
        const busy = (e: unknown) => e instanceof Error && /^Gemini (429|503)/.test(e.message);
        let answer: string | undefined;
        for (const wait of [5_000, 15_000]) {
          try { answer = await ask(); break; } catch (e) { if (!busy(e)) throw e; await new Promise((r) => setTimeout(r, wait)); }
        }
        answer ??= await ask();
        lines.push(claimsHelp(answer) ? "⚠ Réponse que l'application refuserait d'afficher." : "", answer, ``, `_${tokens}_`);
      } catch (e) {
        lines.push(`Erreur : ${e instanceof Error ? e.message : "inconnue"}`);
        process.exitCode = 1;
      }
    }
    lines.push(``, `Coût au tarif payant : ${(total / 1_000_000).toFixed(5)} $`);
    mkdirSync("essais", { recursive: true });
    const file = `essais/gemini-${new Date().toISOString().replace(/[:.]/g, "-")}.md`;
    writeFileSync(file, lines.join("\n"));
    say(`\n${lines.join("\n")}\n\nEnregistré dans ${file}`);
  }, 600_000);
});
