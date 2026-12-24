/**
 * What may leave the device. This is a list of what is allowed, not of what is forbidden: a message goes to Claude only
 * when every single word of it is known to be ordinary (studies, place, language, paperwork). One unknown word, a digit,
 * a name, a third person ("he", "il", "هو"), a refusal or a call for help, and the local parser answers instead.
 * So a new way of saying something serious stays here by default, in any language.
 *
 * To add a word, ask: could it be part of a message about health, disability, fear, a person's behaviour or intimate
 * life? If yes or maybe, leave it out. "help", "chambre" and "seul" are out on purpose.
 */
import { COUNTRIES, FIELDS, WILAYAS } from "@/features/assistant/data";
import { norm } from "@/features/assistant/extract";
import type { StepId } from "@/lib/types";

/** Questions whose free answers are about studies and places. The name, access needs, living situation and languages never are. */
const STEPS: ReadonlySet<StepId> = new Set<StepId>(["role", "origin", "country", "arrival", "place", "seeking", "offering", "next"]);
const MAX_WORDS = 40;

const fold = (s: string) => norm(s).replace(/ة/g, "ه");
const words = (s: string) => fold(s).split(/[\s'.,;:!?،؛؟()"«»/&-]+/).filter(Boolean);

const FRENCH = `je j tu moi mon ma mes le la les l un une des du de d et ou a au aux en dans sur pour avec c ce ces cette est sont suis ai as es
  que qu qui quoi quel quelle quels quelles comment quand combien bonjour salut bonsoir merci oui svp plait s il vous te
  veux voudrais aimerais cherche chercher trouver besoin savoir connaitre comprendre apprendre decouvrir visiter faire partager enseigner expliquer proposer
  viens arrive arriver arriverai prepare preparer commence etudie etudier etudes etude etudiant etudiante etudiants ici bientot deja
  nouveau nouvelle ancien ancienne premiere deuxieme troisieme annee licence master doctorat bac bachelier semestre rentree
  universite universitaire universites fac faculte campus ville villes wilaya pays algerie algerien algerienne international internationale etranger etrangere
  logement residence universitaires bourse inscription inscriptions inscrire dossier demarche demarches papiers document documents guide guides
  transport bus tram metro train carte sejour banque sim langue langues francais anglais arabe darija culture cours methode revision examens bibliotheque restaurant
  rafiq rafiqi jumele`;
const ENGLISH = `i my me the an of to in on at for with and or is are am what which how when where who hello hi thanks thank you please yes
  want would like looking look find need know learn discover visit share teach explain offer study studying studies student students
  come coming arrived arriving arrive soon already here new old first second third year bachelor master phd semester
  university campus faculty city country algiers algeria algerian foreign international housing residence grant registration register file paperwork papers document documents
  guide transport bus tram train card permit bank language languages french english arabic course courses method exams library restaurant speak`;
const ARABIC = `انا في من الي على علي عن مع و او هل ما ماذا كيف متي اين كم نعم شكرا مرحبا سلام السلام عليكم من فضلك
  اريد ابحث احتاج اود اعرف معرفه فهم تعلم اكتشاف زياره مشاركه تعليم شرح ادرس دراسه طالب طالبه طلبه جديد جديده قديم سنه اولي ثانيه ثالثه ليسانس ماستر دكتوراه
  جامعه جامعي جامعيه كليه مدينه ولايه بلد جزائر جزائري جزائريه اجنبي اجنبيه وصلت قريبا هنا سكن اقامه منحه تسجيل ملف اجراءات وثائق وثيقه بطاقه بنك
  نقل حافله ترامواي قطار لغه لغات فرنسيه انجليزيه عربيه دارجه ثقافه دروس طريقه امتحانات مكتبه مطعم دليل رفيق رفيقي`;
/** Algerian darija, in Arabic and in Latin letters. */
const DARIJA = `راني نحوس نحتاج نقرا نقري حاب حابه نعرف نلقي وين واش وقتاش كيفاش شحال شكرا تاع نتاع هنايا جيت جاي قرايه لاقامه كراء
  ana rani nhawes n7awes nehtaj ne7taj neqra na9ra nakra hab hab7a nhab n7eb n7ab bghit na3ref naaref nelga nal9a win wach wesh waqtach wa9tach kifach kifech chhal ch7al
  ta3 taa nta3 fi f fel men mel m3a hna hnaya jit jay jdid jdida 9raya qraya lqraya l9raya cite lcite sakan skan bourse lbourse salam khoya marhba choukran saha sa7a
  wahran dzair dzayer lfac ljami3a jami3a tawle wra9 wraq lwra9 lwraq kira`;

/** Tokens of the chat's own lists. The health studies are left out: "psychologie" can be a study or a need. */
const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);
const listed = [
  ...strings(COUNTRIES), ...strings(WILAYAS),
  ...FIELDS.filter((f) => f.id !== "med").flatMap((f) => [...Object.values(f.names), ...f.keys]),
].flatMap(words);
const LEFT_OUT = new Set(["psychologie", "humaines", "autre", "other", "اخري"].map(fold));
const LEXICON: ReadonlySet<string> = new Set([...[FRENCH, ENGLISH, ARABIC, DARIJA].flatMap(words), ...listed].filter((w) => !LEFT_OUT.has(w)));

/** Arabic glues "and", "in", "to" and "the" to the word. */
const PREFIX = /^(?:وال|بال|فال|كال|لل|ال|و|ب|ل|ف)(?=[ء-ي]{3})/;
const known = (w: string) => LEXICON.has(w) || LEXICON.has(w.replace(PREFIX, ""));

/** True only when nothing in the message can be more than an ordinary question or answer about studies. */
export function isOrdinary(text: string): boolean {
  const list = words(text);
  return list.length > 0 && list.length <= MAX_WORDS && list.every(known);
}

export const mayAsk = (step: StepId, text: string): boolean => STEPS.has(step) && isOrdinary(text);
