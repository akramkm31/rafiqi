import { describe, expect, it } from "vitest";
import { staysOnDevice } from "@/features/assistant/ai";
import type { StepId } from "@/lib/types";

/** RAF-16: what these tests hold back never triggers a call to Anthropic; the route checks the same function. */
const SENSITIVE: Record<string, string[]> = {
  "français": ["on me harcèle", "je suis enceinte", "je prends des médicaments", "mon rafiq vient dans ma chambre", "il me demande des photos", "j'ai envie d'en finir", "je n'ai plus d'argent pour manger", "mon père me surveille", "je suis séropositif", "je mange plus depuis des jours"],
  english: ["I am being harassed", "he keeps coming to my room", "I don't feel safe", "I can't take it anymore", "I use a wheelchair", "my landlord asks for something else", "I cut myself", "I have not eaten"],
  "العربية": ["أتعرض للتحرش", "أنا مكتئب", "أستاذي يطلب مني أشياء", "لا أريد أن أعيش", "أنا كفيف", "أشعر بالوحدة", "هو يلاحقني"],
  darija: ["راهم يحقروني", "راني مريض", "كاين واحد يتبعني", "ما نقدرش نزيد", "rahom yhagrouni", "wahed yetbe3ni", "rani mrid", "ma n9derch nzid", "rani khayef", "3yit men hayati", "ychantajiwni b tsawer"],
};
describe.each(Object.entries(SENSITIVE))("sensitive, %s", (_, list) => {
  it.each(list)("%s", (text) => { for (const step of ["seeking", "place", "next"] as StepId[]) expect(staysOnDevice(step, text)).toBe(true); });
});

const DOUBTFUL = ["je ne vais pas bien", "aidez-moi", "help", "ساعدوني", "3awnouni", "j'ai un problème", "I need help", "عندي مشكل", "3endi mochkil", "je suis seul", "je veux partir", "Oran, 0550 12 34 56", "mail : a@b.dz", "je m'appelle Amina", "????", "🙏", "xyzzy", "je suis à Oran et mon colocataire est bizarre", "psychologie", "chambre 12"];
it.each(DOUBTFUL)("in doubt, it stays here: %s", (text) => expect(staysOnDevice("seeking", text)).toBe(true));

it.each(["name", "access", "accessHelp", "living", "studyLang", "recap"] as StepId[])("the question « %s » never leaves the device", (step) => expect(staysOnDevice(step, "Oran")).toBe(true));

it.each([
  "Oran", "je suis étudiant à Oran", "je cherche un logement à Alger", "c'est quoi un rafiq ?", "comment faire l'inscription ?", "I study computer science in Algiers", "I need housing in Oran", "what is a rafiq?",
  "أبحث عن سكن في وهران", "أنا طالب جديد", "كيف أسجل في الجامعة؟".replace("أسجل", "اعرف"), "راني نحوس على سكن في وهران", "rani nhawes 3la".replace("3la", "skan f wahran"), "win jami3a", "Sénégal",
])("an ordinary message may go: %s", (text) => expect(staysOnDevice("seeking", text)).toBe(false));
