import type { IconId } from "@/components/ui/Icon";
import type { L3 } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";

// Its own copy: a server file cannot call a function of a "use client" file (features/hub/kit).
const L = (fr: string, en: string, ar: string): L3 => ({ fr, en, ar });

export type University = "usto" | "oran1" | "oran2";
export const UNIVERSITY_NAMES: { id: University; name: L3 }[] = [
  { id: "usto", name: L("USTO-MB", "USTO-MB", "جامعة العلوم والتكنولوجيا (USTO-MB)") },
  { id: "oran1", name: L("Université Oran 1", "University of Oran 1", "جامعة وهران 1") },
  { id: "oran2", name: L("Université Oran 2", "University of Oran 2", "جامعة وهران 2") },
];

/** A checked answer, as the server sends it. */
export interface GuideView {
  question: string; university: University | "all"; lang: Lang; answer: string;
  place?: string; hours?: string; documents: string[]; dates?: string; source: string; sourceUrl?: string; verifiedOn: string;
}

export interface Topic { id: string; icon: IconId; title: L3; questions: { id: string; text: L3 }[] }
/** The questions Rafiqi can be asked in the pilot. One is offered only when it has a checked answer for the student's university. */
export const TOPICS: Topic[] = [
  { id: "arrivee", icon: "hand", title: L("Avant d'arriver", "Before you arrive", "قبل الوصول"), questions: [
    { id: "arrivee.documents", text: L("Quels documents préparer avant d'arriver ?", "Which documents should I prepare before arriving?", "ما الوثائق التي أحضّرها قبل الوصول؟") },
  ] },
  { id: "sejour", icon: "doc", title: L("Titre de séjour", "Residence permit", "بطاقة الإقامة"), questions: [
    { id: "sejour.demande", text: L("Comment demander mon titre de séjour ?", "How do I apply for my residence permit?", "كيف أطلب بطاقة الإقامة؟") },
    { id: "sejour.renouvellement", text: L("Comment le renouveler ?", "How do I renew it?", "كيف أجددها؟") },
  ] },
  { id: "carte", icon: "user", title: L("Carte d'étudiant", "Student card", "بطاقة الطالب"), questions: [
    { id: "carte.perdue", text: L("J'ai perdu ma carte : que faire ?", "I lost my card: what do I do?", "ضاعت بطاقتي: ماذا أفعل؟") },
    { id: "carte.demande", text: L("Comment obtenir ma première carte ?", "How do I get my first card?", "كيف أحصل على بطاقتي الأولى؟") },
  ] },
  { id: "attestation", icon: "check", title: L("Attestation de scolarité", "Proof of enrolment", "الشهادة المدرسية"), questions: [
    { id: "attestation.obtenir", text: L("Où et comment l'obtenir ?", "Where and how do I get it?", "أين وكيف أحصل عليها؟") },
    { id: "attestation.delai", text: L("Combien de temps faut-il attendre ?", "How long does it take?", "كم يستغرق ذلك؟") },
  ] },
  { id: "bourse", icon: "star", title: L("Bourse", "Grant", "المنحة"), questions: [
    { id: "bourse.demande", text: L("Comment demander ma bourse ?", "How do I apply for my grant?", "كيف أطلب منحتي؟") },
    { id: "bourse.versement", text: L("Quand et comment est-elle versée ?", "When and how is it paid?", "متى وكيف تُصرف؟") },
  ] },
  { id: "residence", icon: "home", title: L("Résidence universitaire", "University residence", "الإقامة الجامعية"), questions: [
    { id: "residence.demande", text: L("Comment demander une chambre ?", "How do I apply for a room?", "كيف أطلب غرفة؟") },
    { id: "residence.probleme", text: L("À qui signaler un problème dans ma chambre ?", "Who do I tell about a problem in my room?", "لمن أبلّغ عن مشكل في غرفتي؟") },
  ] },
  { id: "sante", icon: "heart", title: L("Médecine universitaire", "University health service", "الطب الجامعي"), questions: [
    { id: "sante.service", text: L("Où est le service et quand est-il ouvert ?", "Where is the service and when is it open?", "أين المصلحة ومتى تفتح؟") },
    { id: "sante.premiere-fois", text: L("Que faut-il apporter la première fois ?", "What should I bring the first time?", "ماذا أحضر في المرة الأولى؟") },
  ] },
  { id: "transport", icon: "path", title: L("Transport", "Transport", "النقل"), questions: [
    { id: "transport.trajet", text: L("Comment aller de la résidence au campus ?", "How do I get from the residence to campus?", "كيف أذهب من الإقامة إلى الجامعة؟") },
    { id: "transport.abonnement", text: L("Comment obtenir un abonnement étudiant ?", "How do I get a student pass?", "كيف أحصل على اشتراك الطالب؟") },
  ] },
];

/** The answer written for this university, else the one common to all. Never the one of another university. */
export const answerFor = (guides: GuideView[], question: string, university: University) =>
  guides.find((g) => g.question === question && g.university === university) ?? guides.find((g) => g.question === question && g.university === "all");
