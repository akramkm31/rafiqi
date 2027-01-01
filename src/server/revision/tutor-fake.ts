import "server-only";
import type { RawExam } from "@/features/revision/timetable";
import type { Analysis, ChatIn, ChatOut, ToGrade } from "./tutor";

/**
 * The tutor with no AI, for tests and for trying the screens without a key (AI_PROVIDER="fake", `next dev` only). It
 * sends nothing anywhere and says plainly that it is not an AI. An open answer counts as right from 10 characters on,
 * so that both paths of the learning loop can be tried by hand.
 */
export async function analyse(): Promise<Analysis> {
  return {
    module: "Module d'essai",
    strategy: "[test, sans IA] D'abord les limites, sur lesquelles reposent les dérivées.",
    exerciseTypes: ["calculer une limite", "dériver une fonction"],
    chapters: [
      { title: "Limites", notions: [
        { name: "Limite finie en un point", priority: 1, complex: false, keyPoints: "lim f(x) quand x tend vers a = L." },
        { name: "Formes indéterminées", priority: 2, complex: true, keyPoints: "0/0, ∞/∞, ∞ − ∞ : on factorise." },
      ] },
      { title: "Dérivées", notions: [{ name: "Nombre dérivé", priority: 1, complex: false, keyPoints: "f'(a) = lim (f(a+h) − f(a)) / h." }] },
    ],
  };
}

export async function teach(_key: string, _model: string, p: { notion: { name: string }; approach: string; gaps: string[] }) {
  // As long as a real explanation, so that the screen is tried with the text it will hold.
  return `[test, sans IA] Explication « ${p.approach} » de ${p.notion.name}.${p.gaps.length ? ` Points repris : ${p.gaps.join(" ; ")}.` : ""}

Imagine que tu marches vers une porte : à chaque pas, tu fais la moitié du chemin qui reste. Tu t'approches autant que tu veux, sans jamais la toucher.

1. On regarde de quoi la fonction s'approche.
2. On vérifie que c'est vrai des deux côtés.
3. On écrit le résultat : lim f(x) = L.

Avec tes mots : de quoi f(x) s'approche-t-elle ?`;
}

/** Reads a few words of the student, enough to try every way a conversation can go. */
export async function chat(_key: string, _model: string, p: ChatIn): Promise<ChatOut> {
  const q = p.question.toLowerCase(), say = (action: ChatOut["action"], message: string): ChatOut => ({ action, message: message && `[test, sans IA] ${message}`, notion: "" });
  if (!p.notion || p.pending) return say("answer", "Réponse à ta question.");
  if (/plus tard|later|لاحقا/.test(q)) return say("later", "On y reviendra.");
  if (/suivant|next|continue|التالي/.test(q)) return say("next", "");
  if (/pas compris|comprends pas|autre|ما فهمت|لم أفهم|don't understand/.test(q)) return say("reexplain", `Autrement (${p.approach}) : ${p.notion.name}.`);
  if (/compris|clair|ok|فهمت|understand/.test(q)) return say("evaluate", "Très bien, vérifions ensemble.");
  return say("answer", `Réponse à ta question sur ${p.notion.name}.`);
}

export async function summary(_key: string, _model: string, p: { notions: { name: string; keyPoints: string }[] }) {
  return `[test, sans IA]\n${p.notions.map((n) => `${n.name}\n• ${n.keyPoints}`).join("\n\n")}`;
}

export async function quiz(_key: string, _model: string, p: { notion: { name: string }; count: number; missed?: unknown[] }): Promise<unknown[]> {
  return Array.from({ length: p.count }, (_, i) => (i % 2
    ? { kind: "open", ...(p.missed && { point: i }), q: `[test] Question ouverte ${i + 1} sur ${p.notion.name} (10 caractères ou plus = juste)`, expected: "Une réponse d'au moins dix caractères.", explain: "Correction d'essai." }
    : { kind: "mcq", ...(p.missed && { point: i }), q: `[test] Question ${i + 1} sur ${p.notion.name} : choisis A`, choices: ["A", "B", "C"], answer: 0, explain: "La bonne réponse était A." }));
}

export async function grade(_key: string, _model: string, p: { items: ToGrade[]; contest?: boolean }) {
  return p.items.map((i) => {
    // A contested answer is accepted, so that the screen can be tried.
    const correct = p.contest || (i.correct ?? i.answer.trim().length >= 10);
    return { correct, gap: correct ? "" : "[test] réponse trop courte", feedback: correct ? "[test] Bien." : "[test] Il manque des éléments." };
  });
}

/** Made-up exams from ten days on: two groups for one module, one date missing, to try every case of the screen. */
export async function timetable(): Promise<RawExam[]> {
  const exam = (name: string, inDays: number | null, time: string | null, group: string | null = null): RawExam => {
    const d = new Date();
    if (inDays !== null) d.setDate(d.getDate() + inDays);
    return { name, day: inDays === null ? null : d.getDate(), month: inDays === null ? null : d.getMonth() + 1, year: null, time, group, coef: null };
  };
  return [exam("[test] Analyse 1", 10, "8h30", "Groupe 1"), exam("[test] Analyse 1", 11, "8h30", "Groupe 2"), exam("[test] Algèbre 1", 13, "13:00"), exam("[test] Physique 1", null, null)];
}
