import { COUNTRIES, FIELDS, WILAYAS, type Option } from "@/features/assistant/data";
import { isReport, isSensitive } from "@/features/assistant/sensitive";
import type { Arrival, NextChoice, Origin, Role } from "@/lib/types";

/**
 * Lightweight, deterministic understanding of free text (FR / EN / AR, darija mixed in).
 * No network, no LLM: the guided flow stays predictable. An LLM can later plug in
 * behind `extractFacts` without touching the flow engine.
 */

/** Lower-case, strip accents and Arabic diacritics, unify apostrophes and alef/ya variants. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[’‘`´]/g, "'")
    .toLowerCase()
    .trim();
}

const hasWord = (haystack: string, needle: string) => {
  if (!needle) return false;
  // Arabic has no case/space-delimited boundary issues worth handling: plain includes is enough.
  if (/[؀-ۿ]/.test(needle)) return haystack.includes(needle);
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}($|[^a-z0-9])`).test(haystack);
};

const GREETINGS = new Set([
  "salut", "bonjour", "bonsoir", "hello", "hi", "hey", "salam", "slm", "oui", "non", "ok", "merci",
  "سلام", "اهلا", "مرحبا", "نعم", "لا", "yes", "no", "wesh", "cc", "coucou",
]);

export function extractName(text: string, asking: boolean): string | undefined {
  const clean = text.trim().replace(/\s+/g, " ");
  const m = clean.match(
    /(?:je m['’]?appelle|moi c['’]?est|mon pr[eé]nom (?:c['’]?est|est)|mon nom (?:c['’]?est|est)|my name is|i am called|call me|اسمي|انا اسمي)\s+([\p{L}][\p{L}'’-]*)/iu,
  );
  if (m) return cap(m[1]);
  if (!asking || isSensitive(text)) return undefined; // "je suis malade" is not a name
  const stripped = clean
    .replace(/^(?:salut|bonjour|bonsoir|hello|hi|hey|salam)[,!.\s]*/i, "")
    .replace(/^(?:je suis|c['’]?est|moi,?|i am|i['’]m|أنا)\s+/i, "")
    .replace(/[.!?،]+$/g, "");
  const words = stripped.split(" ").filter(Boolean);
  if (!words.length || words.length > 3 || /\d/.test(stripped)) return undefined;
  if (words.length === 1 && GREETINGS.has(norm(words[0]))) return undefined;
  return cap(words[0]);
}

const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);

export function extractCountry(text: string): string | undefined {
  const n = norm(text);
  const list = [...COUNTRIES].sort((a, b) => b.names.fr.length - a.names.fr.length);
  for (const c of list) {
    const forms = [c.names.fr, c.names.en, c.names.ar, ...(c.aliases ?? [])].map(norm);
    if (forms.some((f) => hasWord(n, f))) return c.id;
  }
  // demonyms (senegalais, tunisien…) by stem
  const stem = n.match(/\b(senegal|malien|nigerien|mauritanien|tchadien|ivoirien|camerounais|congolais|guineen|burkinabe|beninois|togolais|gabonais|nigerian|ghaneen|ethiopien|soudanais|somalien|tunisien|marocain|libyen|egyptien|palestinien|syrien|yemenite|jordanien|libanais|irakien|turc|chinois|vietnamien|indien|pakistanais|indonesien|malaisien)/);
  const demonyms: Record<string, string> = {
    senegal: "SN", malien: "ML", nigerien: "NE", mauritanien: "MR", tchadien: "TD", ivoirien: "CI", camerounais: "CM",
    congolais: "CD", guineen: "GN", burkinabe: "BF", beninois: "BJ", togolais: "TG", gabonais: "GA", nigerian: "NG",
    ghaneen: "GH", ethiopien: "ET", soudanais: "SD", somalien: "SO", tunisien: "TN", marocain: "MA", libyen: "LY",
    egyptien: "EG", palestinien: "PS", syrien: "SY", yemenite: "YE", jordanien: "JO", libanais: "LB", irakien: "IQ",
    turc: "TR", chinois: "CN", vietnamien: "VN", indien: "IN", pakistanais: "PK", indonesien: "ID", malaisien: "MY",
  };
  return stem ? demonyms[stem[1]] : undefined;
}

export function extractCity(text: string): string | undefined {
  const n = norm(text);
  for (const w of WILAYAS) {
    const forms = [norm(w.fr), w.id === "alger" ? "الجزائر العاصمه" : norm(w.ar)];
    if (w.id === "alger") forms.push("alger", "algiers");
    if (forms.some((f) => hasWord(n, f))) return w.id;
  }
  return undefined;
}

export function extractField(text: string): string | undefined {
  const n = ` ${norm(text)} `;
  for (const f of FIELDS) if (f.keys.some((k) => n.includes(k))) return f.id;
  return undefined;
}

export function extractRole(text: string): Role | undefined {
  const n = norm(text);
  if (/etre rafiq|devenir rafiq|je suis rafiq|be a rafiq|become a rafiq|اريد ان اكون رفيق|اكون رفيقا/.test(n)) return "rafiq";
  if (/(^|\W)(ancien|ancienne|senior|mentor)(\W|$)|3eme annee|troisieme annee|master|doctorat|deuxieme annee|2eme annee/.test(n)) return "rafiq";
  if (/premiere annee|1ere annee|1re annee|nouveau|nouvelle|je commence|bachelier|new student|first year|i'm new|طالب جديد|السنه الاولي|جديد/.test(n)) return "newcomer";
  if (/regarde|visite|decouvre juste|just looking|browse|اتصفح/.test(n)) return "explorer";
  return undefined;
}

export function extractOrigin(text: string): Origin | undefined {
  const n = norm(text);
  if (/prefere ne pas|rather not|افضل عدم/.test(n)) return "undisclosed";
  if (/algerien|algerienne|algerian|جزائري/.test(n)) return "algerian";
  if (/etranger|etrangere|international|foreign|اجنبي/.test(n)) return "foreign";
  return undefined;
}

export function extractArrival(text: string): Arrival | undefined {
  const n = norm(text);
  if (/deja|already|je suis la|i'm here|هنا|وصلت/.test(n)) return "here";
  if (/prepare|bientot|pas encore|planned|soon|going to|vais|حضر|قريبا/.test(n)) return "planned";
  return undefined;
}

export function extractNext(text: string): NextChoice | undefined {
  const n = norm(text);
  // First: "mon rafiq me harcèle" asks for help, not for a rafiq.
  if (isReport(text)) return "safe";
  if (/rafiq|jumel|match|رفيق/.test(n)) return "match";
  if (/guide|demarche|pas a pas|step by step|ارشد/.test(n)) return "guide";
  if (/discrimin|confidenti|harcel|racis|securise|تمييز/.test(n)) return "safe";
  if (/regard|browse|visit|look around|اتصفح/.test(n)) return "browse";
  return undefined;
}

/** Keyword map per option id. Accent-less, lower-case. */
const KEYWORDS: Record<string, string[]> = {
  // seeking / offering
  city: ["ville", "city", "madina", "المدينه"],
  friends: ["ami", "amis", "etudiant", "rencontr", "friend", "meet", "اصدقاء"],
  admin: ["demarche", "administr", "dossier", "inscription", "paperwork", "bourse", "اجراءات"],
  darija: ["darija", "dardja", "الدارجه", "دارجه"],
  housing: ["logement", "residence", "chambre", "housing", "سكن"],
  study: ["cours", "methode", "study", "revision", "دروس"],
  english: ["anglais", "english", "الانجليزيه"],
  french: ["francais", "french", "الفرنسيه"],
  tutoring: ["cours", "tutor", "soutien", "دروس"],
  company: ["etre la", "presence", "accompagn", "company", "juste"],
  // access
  vision: ["vue", "aveugle", "malvoyant", "vision", "blind", "بصر"],
  hearing: ["audition", "sourd", "malentendant", "deaf", "hearing", "سمع"],
  mobility: ["mobilite", "fauteuil", "wheelchair", "moteur", "حركه"],
  learning: ["dys", "tdah", "adhd", "dyslex", "apprentissage", "learning", "تعلم"],
  health: ["sante", "anxi", "depress", "malad", "health", "stress", "صحه"],
  none: ["rien", "aucun", "none", "nothing", "لا شيء", "لا شي"],
  private: ["prefere ne pas", "rather not", "ne pas dire", "عدم الاجابه"],
  // access help
  bigtext: ["grand", "large", "taille", "bigger", "texte"],
  contrast: ["contraste", "contrast"],
  dyslexia: ["dyslex", "police"],
  calm: ["animation", "calme", "mouvement"],
  voice: ["voix", "lire", "read aloud", "vocal", "صوت"],
};

export function extractOptions(text: string, options: Option[]): string[] {
  const n = norm(text);
  const found: string[] = [];
  for (const o of options) {
    const kws = [...(KEYWORDS[o.id] ?? []), norm(o.label.fr), norm(o.label.en), norm(o.label.ar)];
    if (kws.some((k) => k.length >= 3 && n.includes(k))) found.push(o.id);
  }
  return found;
}
