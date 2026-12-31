import "server-only";
import type { Stop, StopKind } from "@/features/rafiqi/safety";
import { check } from "@/server/rafiqi/safety";

/** Written by the model instead of a lesson when the student talks of their own distress, health or safety. */
export const PERSON = "[[PERSON]]";

/**
 * Shown where the pages the usual texts lead to are missing (/revision has no help space and no team to write to), and
 * when the model saw it: the message then did reach the AI. Written by people. It promises nothing.
 * TODO(before the pilot): Arabic reviewed by a native speaker, with those of features/rafiqi/safety.ts.
 */
export const SOMEONE: Stop = {
  kind: "distress", actions: [{ call: "14" }, { call: "17" }, { call: "1055" }],
  text: {
    fr: "Ce que tu écris est important, et une IA n'est pas la bonne personne pour en parler. Parle à un proche, à un médecin ou à une personne de confiance dès que tu peux. Si toi ou quelqu'un est en danger, ou si tu penses à te faire du mal, appelle maintenant : 14 (protection civile), 17 (police), 1055 (gendarmerie). Cette page n'a prévenu personne.",
    en: "What you write matters, and an AI is not the right one to talk to about it. Talk to someone close to you, a doctor or a person you trust as soon as you can. If you or someone else is in danger, or if you think of hurting yourself, call now: 14 (civil protection), 17 (police), 1055 (gendarmerie). This page has not told anyone.",
    ar: "ما تكتبه مهم، والذكاء الاصطناعي ليس الجهة المناسبة للحديث عنه. تحدث إلى شخص قريب منك أو طبيب أو شخص تثق به في أقرب وقت. إذا كنت أنت أو غيرك في خطر، أو كنت تفكر في إيذاء نفسك، فاتصل الآن: 14 (الحماية المدنية)، 17 (الشرطة)، 1055 (الدرك الوطني). هذه الصفحة لم تُبلغ أحداً.",
  },
};

/**
 * The safety filter of Rafiqi, for a student answering about their course. Its word lists stop ordinary course words
 * ("la suite est bornée", "une cellule malade", "la force de frottement"), so a stop is lifted here, and only here, when
 * BOTH are true: the message uses the words of the notion being studied, and the student does not speak of themself.
 * In doubt the stop stays. The shared filter is not changed.
 */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f\u064b-\u0655\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/[’ʼ`]/g, "'").toLowerCase();

/** Said of the exercise, never of a person. Taken out before the filter reads the message. */
const HARMLESS = [
  /(?:regle|theoreme) de l'? ?hopital/g,
  /\bje suis (?:trop |tres |vraiment )?nul(?:le)? en (?:maths?|analyse|algebre|physique|chimie|info(?:rmatique)?|algo(?:rithmique)?|stat(?:istique)?s?|anglais)\b/g,
  /\bj'abandonne (?:cette question|cet exercice|ce calcul)\b/g,
  /(?:راني )?(?:عيان|عيانه|عيانة|عييت|تعبت|تعبان) من (?:(?:هاد|هذا|هادا) )?(?:ال)?(?:تمرين|درس|سؤال|حساب)/g,
];
/**
 * Darja for wanting to die or being hurt, in both alphabets, that the shared lists miss. The tutor invites darja, so it must
 * understand these. They always stop.
 * TODO(before the pilot): reviewed by a native speaker, like SOMEONE above.
 */
const DARJA_SERIOUS = [
  /(?:نقتل|نذبح|نجرح|نحرق) (?:روحي|رويحتي|عمري)|ننتحر|كرهت (?:حياتي|الحياة|الدنيا|عمري|روحي)|ما ?(?:نحبش|نقدرش|بغيتش)(?: نزيد)? نعيش|(?:يضرب|يضربو|يحقر|يحقرو|يهدد|يهددو|يتبع|يتحرش|يتحرشو)(?:ني| بي| فيا| فيه?ا)(?=$|[^\p{L}])/u,
  /\bn[eo]?[9kq]t[aeo]?l (?:ro|rou|ru)[h7]i\b|\bn[ei]?nt[ai]?[h7][ae]?r\b|\bkr[ae]?[h7]t (?:[h7]a?yati|l?[h7]ayat|(?:e?d)?denya|denia|3?omri|ro[uh]?[h7]?i)\b|\bma ?(?:n[h7][ae]?bch|n[ae]?[9kq]d[ae]?rch)(?: nzid)? n(?:3|a)ich\b|\by[ae]?d(?:reb|rab|rb)ou?ni\b|\by[ae]?d[ar]*[ae]?[r]?[ae]?b(?:ni| fi(?:ya|a))\b|\by[ae]?[h7]a?gr?(?:ou|e)r?ni\b|\by[h7]ad(?:ed|dou?)ni\b/,
];
/** Ways of answering in the first person that say nothing about oneself. */
const STUDY = /\b(?:je (?:pense|crois|dirais|trouve|sais|suppose) qu(?:e\b|')|je (?:calcule|derive|factorise|simplifie|remplace|multiplie|divise|developpe|applique|utilise|obtiens)\b|j'(?:obtiens|applique|utilise)\b|j'ai (?:calcule|trouve|utilise|applique|obtenu|factorise|derive)\b|(?:mon|mes) (?:cours|td|exercices?|calculs?|resultats?)\b|i (?:think|believe|guess) (?:that )?|my (?:course|answer|calculation|result)\b)/g;
const ONESELF = /(?:^|[^\p{L}\p{N}])(?:je|j'|me|m'|moi|mon|ma|mes|nous|notre|nos|i|i'm|me|my|myself|mine|we|us|our|rani|ana|3andi|rohi|ro7i|rou7i|انا|عندي|معي|لي|بي|علي|نفسي|روحي|حياتي|راني|[\p{Script=Arabic}]+ني)(?=$|[^\p{L}\p{N}]|(?<='))/u;

const words = (s: string) => new Set((plain(s).match(/\p{L}{4,}/gu) ?? []).map((w) => w.replace(/^ال/, "").slice(0, 6)).filter((w) => w.length > 2 && !COMMON.has(w)));
/** Too ordinary to show that a message is about the notion. */
const COMMON = new Set(["dans", "avec", "pour", "cette", "sont", "plus", "mais", "elle", "elles", "tout", "tous", "toute", "toutes", "quand", "comme", "entre", "deux", "donc", "alors", "etre", "fait", "faire", "leur", "leurs", "sans", "sous", "apres", "avant", "aussi", "autre", "autres", "peut", "doit", "veut", "homme", "femme", "person", "enfant", "that", "this", "with", "from", "when", "which", "have", "على", "التي", "الذي", "هذه", "هذا"].map((w) => w.slice(0, 6)));

/** The stop to show, if any. `material` is the text of the notion, and of the question for an answer. */
export function courseStop(message: string, material: string): StopKind | undefined {
  const said = HARMLESS.reduce((s, r) => s.replace(r, " "), plain(message));
  if (!said.trim()) return;
  if (DARJA_SERIOUS.some((r) => r.test(said))) return "distress";
  const verdict = check(said);
  if (verdict === "clear" || verdict === "unsure") return;
  // First-person verbs carry no pronoun in Arabic: a danger said in Arabic always stays.
  if (verdict === "danger" && /\p{Script=Arabic}/u.test(said)) return verdict;
  if (ONESELF.test(said.replace(STUDY, " "))) return verdict;
  const known = words(material);
  return [...words(said)].some((w) => known.has(w)) ? undefined : verdict;
}
