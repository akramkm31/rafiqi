import { expect, it } from "vitest";
import { staysOnDevice } from "@/features/assistant/ai";
import { COUNTRIES, FIELDS, OFFERING, SEEKING, WILAYAS } from "@/features/assistant/data";
import { extractName, extractNext } from "@/features/assistant/extract";
import { isReport, isSensitive } from "@/features/assistant/sensitive";

it.each([
  "on me harcèle", "mon rafiq me harcèle", "I am being harassed", "someone assaulted me", "j'ai été violée", "he hit me", "il me frappe", "ils m'ont menacé",
  "أنا أتعرض للتمييز", "أتعرض للتحرش", "رفيقي يهددني", "ضربني أحدهم", "تعرضت لاعتداء",
])("a report stays here and leads to the safe space: %s", (text) => {
  expect(isReport(text)).toBe(true);
  expect(staysOnDevice("seeking", text)).toBe(true);
  expect(extractNext(text)).toBe("safe");
});

it.each([
  "je suis en fauteuil roulant", "je suis malade", "I'm pregnant", "I want to die", "je fais une dépression", "I am deaf", "j'ai peur de lui",
  "أنا مريض", "أستعمل كرسي متحرك", "عندي اكتئاب", "أفكر في الانتحار", "أنا حامل",
])("health and distress stay here: %s", (text) => {
  expect(staysOnDevice("seeking", text)).toBe(true);
  expect(extractName(text, true)).toBeUndefined();
});

it.each([
  "Ibrahim, Sénégal, informatique à Oran", "Viola", "Abusaleh", "je joue du violon", "I study hospitality", "sciences infirmières", "psychologie", "médecine à Alger",
  "je cherche un rafiq", "c'est quoi un rafiq ?", "أدرس التمريض", "علم النفس", "أنا في العاصمة", "أنا حامل شهادة ليسانس", "أحتاج سكن في وهران",
])("ordinary answers still go through: %s", (text) => expect(isSensitive(text)).toBe(false));

it("no city, country, field or need offered by the chat is taken for a sensitive message", () => {
  const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);
  const labels = strings([COUNTRIES, WILAYAS, FIELDS, SEEKING, OFFERING]);
  expect(labels.filter(isSensitive)).toEqual([]);
});
