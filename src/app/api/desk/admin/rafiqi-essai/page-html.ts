/**
 * The test page, in one piece and without the app around it, so that only the stream is measured.
 * Its policy is in the page: a header set by a route is replaced by the one of next.config.mjs.
 */
export const page = (nonce: string) => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>Essai Rafiqi</title>
<style nonce="${nonce}">
body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:0 auto;padding:1rem;color:#1a1f1d}
h1{font-size:1.3rem}h2{font-size:1.05rem;margin-top:2rem}
button{font:inherit;min-height:44px;padding:.5rem 1rem;margin:.25rem .25rem .25rem 0}
textarea{font:inherit;width:100%;box-sizing:border-box}
#answer{white-space:pre-wrap;border:1px solid #bbb;padding:.75rem;min-height:4rem}
.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:.85rem}td,th{border:1px solid #ccc;padding:.25rem .5rem;text-align:right}
</style></head><body>
<h1>Essai technique de Rafiqi</h1>
<p>Guides inventés. N'écrivez rien de réel sur une personne.</p>
<h2>1. Le flux arrive-t-il au fur et à mesure ?</h2>
<button id="ticks">Tester le flux (8 secondes, gratuit)</button>
<p id="flow" role="status"></p>
<h2>2. Un message à Rafiqi (payant)</h2>
<textarea id="text" rows="3" maxlength="500" aria-label="Message">Comment je m'inscris à la bibliothèque ?</textarea>
<button id="ask">Envoyer</button><button id="ten">Envoyer les 10 questions</button><button id="stop">Arrêter</button>
<p id="state" role="status"></p>
<div id="answer" aria-live="polite" dir="auto"></div>
<h2>3. Mesures</h2>
<div class="scroll"><table><thead><tr><th>n°</th><th>1er mot</th><th>total</th><th>appels</th><th>entrée</th><th>cache lu</th><th>cache écrit</th><th>sortie</th><th>coût $</th><th>fin</th></tr></thead><tbody id="rows"></tbody></table></div>
<p id="sum"></p>
<script nonce="${nonce}">
const $ = (id) => document.getElementById(id);
const questions = ["Comment je m'inscris à la bibliothèque ?", "Je cherche une chambre en résidence, je fais quoi ?", "كيف أحصل على بطاقة النقل؟", "How do I get a student transport card?", "win nel9a la bibliothèque ta3 la fac ?", "Quels papiers pour la résidence ?", "La bibliothèque ouvre le vendredi ?", "Où acheter des livres d'occasion ?", "Merci beaucoup !", "Je viens d'arriver, par quoi je commence ?"];
const runs = [];
let current;
const seconds = (ms) => (ms / 1000).toFixed(1) + " s";

async function call(body, on) {
  current = new AbortController();
  const start = performance.now();
  const res = await fetch(location.href, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: current.signal });
  if (!res.ok) throw new Error("refusé : " + res.status);
  const reader = res.body.getReader(), decoder = new TextDecoder();
  let rest = "", ended = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest += decoder.decode(value, { stream: true });
    const parts = rest.split("\\n\\n");
    rest = parts.pop();
    for (const part of parts) {
      const m = /^event: (.+)\\ndata: (.+)$/.exec(part);
      if (!m) continue;
      if (m[1] === "done" || m[1] === "error") ended = true;
      on(m[1], JSON.parse(m[2]), performance.now() - start);
    }
  }
  if (!ended) throw new Error("coupé avant la fin");
}

function busy(on) { for (const id of ["ticks", "ask", "ten"]) $(id).disabled = on; }

async function ticks() {
  busy(true);
  const at = [];
  let every = 0;
  try {
    await call({ mode: "ticks" }, (event, data, ms) => {
      if (event !== "tick") return;
      at.push(ms); every = data.every;
      $("flow").textContent = data.n + " / " + data.of;
    });
    const spread = at[at.length - 1] - at[0], expected = every * (at.length - 1);
    let gap = 0;
    for (let i = 1; i < at.length; i++) gap = Math.max(gap, at[i] - at[i - 1]);
    const ok = spread > expected * 0.8 && gap < every * 4;
    $("flow").textContent = (ok ? "Flux OK" : "Flux retenu en route") + " : premier morceau à " + seconds(at[0]) + ", étalé sur " + seconds(spread) + " (attendu " + seconds(expected) + "), plus long silence " + seconds(gap) + ".";
  } catch (e) { $("flow").textContent = "Échec : " + e.message; }
  busy(false);
}

async function ask(text) {
  let first, end, answer = "";
  $("answer").textContent = ""; $("state").textContent = "Envoyé…";
  try {
    await call({ mode: "ai", text }, (event, data, ms) => {
      if (event === "text") { first ??= ms; answer += data.text; $("answer").textContent = answer; $("state").textContent = "Écrit…"; }
      if (event === "tool") $("state").textContent = "Cherche dans les guides…";
      if (event === "error") end = { fin: "erreur " + data.error, calls: [] };
      if (event === "done") {
        if (data.outcome === "refused") $("answer").textContent = "(réponse retirée par le filtre de sécurité)";
        end = { fin: data.outcome, calls: data.calls };
      }
      if (end) end.ms = ms;
    });
  } catch (e) { end = { fin: e.name === "AbortError" ? "arrêté" : e.message, calls: [], ms: 0 }; }
  $("state").textContent = "Fin : " + end.fin;
  const total = (key) => end.calls.reduce((n, c) => n + c[key], 0);
  const cost = total("microUsd") / 1e6;
  if (end.calls.length) runs.push({ first, ms: end.ms, cost });
  const row = $("rows").insertRow();
  for (const cell of [$("rows").rows.length, first ? seconds(first) : "", end.ms ? seconds(end.ms) : "", end.calls.length, total("input"), total("cacheRead"), total("cacheWrite"), total("output"), cost.toFixed(4), end.fin]) row.insertCell().textContent = cell;
  if (runs.length) {
    const sum = runs.reduce((n, r) => n + r.cost, 0), middle = runs.map((r) => r.first ?? r.ms).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
    $("sum").textContent = runs.length + " messages, coût moyen " + (sum / runs.length).toFixed(4) + " $, total " + sum.toFixed(3) + " $, premier mot (médiane) " + seconds(middle) + ".";
  }
  return end.fin === "answered";
}

$("ticks").onclick = ticks;
$("ask").onclick = async () => { busy(true); await ask($("text").value); busy(false); };
// Stops at the first problem: no point in paying for nine more.
$("ten").onclick = async () => { busy(true); for (const q of questions) { $("text").value = q; if (!(await ask(q))) break; } busy(false); };
$("stop").onclick = () => current?.abort();
</script></body></html>`;
