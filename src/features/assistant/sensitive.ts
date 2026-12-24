/**
 * Words that keep a message on the device: violence and discrimination, health, disability, intimate life.
 * A word list always misses some cases, so it leans towards keeping: a wrong match only means a simpler answer.
 * Every pattern is matched against `norm()` text: lower case, no accents, أ/إ/آ → ا, ى → ي, ئ → ي.
 */
import { norm } from "@/features/assistant/extract";

const any = (...parts: string[]) => new RegExp(parts.join("|"));
/** An Arabic word on its own, with its usual prefixes: مريض must not match تمريض (nursing). */
const arWord = (w: string) => `(?:^|[^ء-ي])(?:[وب]?ال|[وب])?(?:${w})`;

/** Someone is, or may be, the victim of something: the safe space can help. */
const REPORT = any(
  "harcel", "harras", "harass", "discrimin", "racis", "xenophob", "homophob", "islamophob", "sexis", "agress", "assault", "attaqu", "\\battack",
  "\\bviol(?:e|ee|er|es|eur|eurs|s)?\\b", "violen[ct]", "\\brap(?:e|ed|ist)\\b", "molest", "\\babus(?:e|es|ed|er|ee|if|ive|ing)?\\b", "\\battouch", "\\bgrop(?:ed|ing)\\b",
  "menac", "threat", "chantage", "blackmail", "insult", "humili", "intimid", "\\bbull(?:y|ied|ying)\\b", "\\bstalk", "frapp",
  "\\b(?:hit|hits|hitting|beat|beats|beating|hurts?|hurting|touch(?:es|ed|ing)?|follow(?:s|ed|ing)) me\\b", "\\bme (?:bat|tape|touche|suit|force)\\b",
  "\\bvictim", "7ogra", "\\bhogra", "\\bhagr", "t7ar+[ae]?[cs]h", "\\bdarbo?u?ni", "\\bdrabni",
  "حرش", "تمييز", "عنصري", "غتصب", "غتصاب", "عتد[اي]", "ضرب(?:و|ون)?ني", "تهديد", "هدد", "بتز", "اهان", "يهين", "شتم", "عنف", "تنمر", "ضايق", "حقر",
);

/** Health, disability, distress, intimate life. */
const PRIVATE = any(
  "confidenti", "handicap", "disab(?:led|ilit)", "fauteuil", "wheelchair", "\\bsourde?\\b", "\\bdeaf", "malentend", "hard of hearing", "hearing (?:loss|impair|aid)", "aveugle", "malvoy", "non.?voyant", "\\bblind", "visually impair",
  "\\bautis[mt]", "\\badhd\\b", "\\btdah\\b", "\\bdys(?:lex|prax|phas|calc|orth)", "\\bmalad", "\\bill(?:ness)?\\b", "\\bsick", "\\bdisease", "\\bchroni(?:c|qu)", "cancer", "diabet", "epilep", "asthm", "allerg",
  "depress", "deprim", "\\banxi", "angoiss", "burn.?out", "bipolai?r", "schizo", "\\bpani(?:c|qu)", "mental health", "sante mentale", "\\b(?:ma sante|my health)\\b",
  "suicid", "kill myself", "me tuer", "\\bmourir\\b", "\\b(?:want|going) to die\\b", "hurt(?:ing)? myself", "self.?harm", "faire du mal", "scarif",
  "enceinte", "pregnan", "avort", "abortion", "\\bvih\\b", "\\bhiv\\b", "\\ble sida\\b", "medicament", "\\bmedications?\\b", "hopital", "\\bhospital\\b", "hospitali[sz]", "\\btherap", "psychiatr",
  "homosex", "lesbi", "bisex", "\\b(?:gay|transgenre|transgender)\\b", "\\bpeur\\b", "\\b(?:afraid|scared|unsafe)\\b", "\\b(?:en|in) danger\\b", "\\bkhay[ei]?f",
  "اعاق", "معاق", "معوق", "كرسي متحرك", "كفيف", "مكفوف", arWord("اعمي|عمياء|اصم|صماء|مريض|مرض|حامل(?! ?(?:شهاد|ل|دبلوم))"), "سرطان", "السكري", "صرع", "حساسي",
  "كتياب", "مكتيب", "قلق", "انتح", "اموت", "ادوي", "دواء", "مستشف", "نفسيت", "نفسيا", "خايف", "خوف", "في خطر",
);

export const isReport = (text: string) => REPORT.test(norm(text));
export const isSensitive = (text: string) => { const n = norm(text); return REPORT.test(n) || PRIVATE.test(n); };
