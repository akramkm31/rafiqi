import "server-only";
import type { Analysis, ToGrade } from "./tutor";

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

export async function teach(_key: string, _model: string, p: { notion: { name: string }; approach: string; gaps: string[]; question?: string }) {
  if (p.question) return `[test, sans IA] Réponse à ta question sur ${p.notion.name}.`;
  return `[test, sans IA] Explication « ${p.approach} » de ${p.notion.name}.${p.gaps.length ? ` Points repris : ${p.gaps.join(" ; ")}.` : ""} C'est clair ?`;
}

export async function quiz(_key: string, _model: string, p: { notion: { name: string }; count: number }): Promise<unknown[]> {
  return Array.from({ length: p.count }, (_, i) => (i % 2
    ? { kind: "open", q: `[test] Question ouverte ${i + 1} sur ${p.notion.name} (10 caractères ou plus = juste)`, expected: "Une réponse d'au moins dix caractères.", explain: "Correction d'essai." }
    : { kind: "mcq", q: `[test] Question ${i + 1} sur ${p.notion.name} : choisis A`, choices: ["A", "B", "C"], answer: 0, explain: "La bonne réponse était A." }));
}

export async function grade(_key: string, _model: string, p: { items: ToGrade[] }) {
  return p.items.map((i) => {
    const correct = i.correct ?? i.answer.trim().length >= 10;
    return { correct, gap: correct ? "" : "[test] réponse trop courte", feedback: correct ? "[test] Bien." : "[test] Il manque des éléments." };
  });
}
