/**
 * What the tutor speaks: the three languages of the app, and Algerian darja ("dz"). Darja is understood in both alphabets
 * and answered in Arabic letters: tried in Latin letters, Gemini invented words (December 2026).
 */
export const SPOKEN = ["ar", "fr", "en", "dz"] as const;
export type Spoken = (typeof SPOKEN)[number];

/** Words of darja that are neither standard Arabic nor, in Latin letters, French or English. One is enough. */
const ARABIC = new Set(("راني راك راكي راه راهي راهو رانا راكم راهم واش واشنو واشي وشنو وشنهو علاش علاه كيفاش كيفاه وقتاش وين وينو شحال شحالة بزاف ماشي تاع تاعي تاعك تاعو تاعها نتاع متاع "
  + "هاد هادا هادي هادو هاذ هاذي هاديك هاداك درك دوك دروك دوكا كاين كاينة كاينين ماكاش مكاش باه باش كيما برك بصح شوية خويا ختي صحيت نتا نتي حنا حاب حابة نحوس نقدر نديرو نديرها ندير ديرلي قولي فهمني "
  + "عاودلي زيدلي وريلي مليح غاية والو حاجة ديما ضرك ياخي معليش").split(" "));
const LATIN = new Set(("rani rak raki rah rahi raho rahou rana rakom rahom wach wesh wech wash wachi wachnou washnou 3lach 3lah 3lesh alach 3la kifach kifech kifesh kifeh kifah wa9tach waktach win wine chhal ch7al chehal "
  + "bezaf bezzaf bzaf bzf machi mashi ta3 taa3 ta3i ta3ek ta3o nta3 had hada hadi hado hadik hadak dork drk dorka douka drouk kayen kayn kayna makach makech makanch bach besh bah kima kifkif berk bark besah bessah bsah b7al "
  + "chwiya chwia chouia khoya khouya khti sahit sa7it saha nta nti hna 7na hab haba 7ab 7aba n7eb nheb n7ab n7awes nhawes nfhem nefhem nafham fhemt fhamt fehmni fahemni fhamni goli goulili 9oli 9ouli 3awed 3awedli 3awdli zidli werrili "
  + "mli7 mlih ghaya walou walo 7aja haja dima ndir ndirou nadirou dirli n9der nakder ne9der ya3ni ta3rif chkoun m3a hedi hedha hadha").split(" "));
/** "ما فهمتش", "ma fhemtch": the negation of darja. */
const NOT_ARABIC = /(?:^|[^\p{L}])ما ?\p{L}{2,}ش(?=$|[^\p{L}])/u;
const NOT_LATIN = /(?:^|[^\p{L}\d])ma ?[a-z0-9]{3,}(?:ch|sh)(?=$|[^\p{L}\d])/u;

/** Whether a message is in darja: decided by word lists, so that the same message always gives the same answer. */
export function inDarja(message: string): boolean {
  const s = message.normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640]/g, "").toLowerCase();
  const words = s.match(/[\p{L}\d]+/gu) ?? [];
  return words.some((w) => ARABIC.has(w) || ARABIC.has(w.replace(/^[وف]/, "")) || LATIN.has(w)) || NOT_ARABIC.test(s) || NOT_LATIN.test(s);
}

const FRENCH = new Set("je tu il elle on nous vous les des une un le la est et ou pas pour avec dans que qui quoi comment pourquoi quand donc mais oui non merci bonjour salut explique expliquer compris comprends peux veux fais cest jai sais encore plus aussi exemple cours sur du ce cette mon ma suivante suivant".split(" "));
const ENGLISH = new Set("i you he she we they the an is are and or not for with in what who how why when so but yes no thanks hello hi explain understand understood can want do dont it this that my example again more also next of to please".split(" "));

/** Alone, these leave no doubt: "pourquoi ?" on a page in Arabic is answered in French. */
const ALONE: Record<string, Spoken> = Object.fromEntries([..."pourquoi comment explique expliquer bonjour salut comprends compris exemple".split(" ").map((w) => [w, "fr"]), ..."why how what hello explain understand understood example".split(" ").map((w) => [w, "en"])]);
/** "explique en français", "بالعربية": what is asked for comes before what is written. "Je ne comprends pas en français" asks for nothing. */
const ASKED: [RegExp, Spoken][] = [
  [/\ben fr(?:ancais)?\b|\bin french\b|\bb(?:el|l)? ?(?:francais|fronsi|fransi|fransiya)\b|بالفرنسية|بالفرونسي|بالفرنسي/u, "fr"],
  [/\ben anglais\b|\bin english\b|\bb(?:el|l)? ?(?:anglais|ingliziya)\b|بالانجليزية|بالانقليزية/u, "en"],
  [/\ben (?:darja|derja|darija|algerien|dialecte)\b|\bin (?:darja|derja|algerian)\b|\bb(?:ed|el|d)? ?(?:darja|derja|dardja)\b|بالدارجة|بالجزايرية|بالجزائرية/u, "dz"],
  [/\ben arabe\b|\bin arabic\b|\bb(?:el|l)? ?(?:3arbiya|arbiya|3arabiya)\b|بالعربية|بالفصحى/u, "ar"],
];
const NEGATED = /\b(?:pas|not|don't|dont|jamais|never)\b|(?:^|\s)(?:لا|لم|لن)\s/u;

/**
 * The language to answer in after this message, or undefined to go on with `now`: "ok" or a formula says nothing. Leaving
 * darja takes a whole sentence, because it is mixed with French and standard Arabic all the time.
 */
export function languageOf(message: string, now: Spoken): Spoken | undefined {
  const plain = message.normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640]/g, "").toLowerCase();
  const asked = !NEGATED.test(plain) && !NOT_ARABIC.test(plain) && !NOT_LATIN.test(plain) && ASKED.find(([said]) => said.test(plain));
  if (asked) return asked[1];
  if (inDarja(message)) return "dz";
  const enough = now === "dz" ? 4 : 2;
  const arabic = message.match(/\p{Script=Arabic}{2,}/gu)?.length ?? 0;
  const words = (message.normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().match(/[a-z]+/g) ?? []);
  if (arabic > words.length / 2) return now === "ar" || arabic >= enough ? "ar" : undefined;
  if (now !== "dz" && words.length === 1 && !arabic && Object.hasOwn(ALONE, words[0])) return ALONE[words[0]];
  if (words.length < enough) return undefined;
  const fr = words.filter((w) => FRENCH.has(w)).length, en = words.filter((w) => ENGLISH.has(w)).length;
  if (Math.max(fr, en) < enough / 2 || fr === en) return undefined;
  return fr > en ? "fr" : "en";
}

/** In Arabic the AI sometimes writes "f(x)" as it looks from the right, "(f(x": put back in order. */
export const mended = (text: string) => text.replace(/\(([a-z]'{0,2})\(([^()\s.,:،؛؟]{1,8})(?=[\s.,:،؛؟]|$)/giu, "$1($2)");

/** The side a text starts from. A message in darja often opens with a French term: its first letter would say the wrong side. */
export function sideOf(text: string): "rtl" | "ltr" {
  const arabic = text.match(/\p{Script=Arabic}/gu)?.length ?? 0, latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return arabic * 2 > latin ? "rtl" : "ltr";
}

/** Cuts a text written from the right into its Arabic parts and its formulas or foreign words, which read from the left. */
export function runsOf(text: string): { text: string; ltr: boolean }[] {
  const out: { text: string; ltr: boolean }[] = [];
  let at = 0;
  for (const m of text.matchAll(/(?:[^\p{Script=Arabic}\n،؛؟()]|\([^\p{Script=Arabic}\n()]*\))+/gu)) {
    const run = /^[\s.,:;!?"«»]*(.*?)[\s.,:;!?"«»]*$/u.exec(m[0])![1];
    if (!/[\p{Script=Latin}\d]/u.test(run)) continue;
    const from = m.index + m[0].indexOf(run);
    if (from > at) out.push({ text: text.slice(at, from), ltr: false });
    out.push({ text: run, ltr: true });
    at = from + run.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), ltr: false });
  return out;
}
