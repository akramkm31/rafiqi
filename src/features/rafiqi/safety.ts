import type { L3 } from "@/features/hub/kit";

/** Not the `L` of hub/kit: that file belongs to the browser, and the server reads this one. */
const L = (fr: string, en: string, ar: string): L3 => ({ fr, en, ar });

/**
 * What Rafiqi shows instead of an answer. Written by people, never by the AI. No text here may say that somebody was
 * told or is coming: nothing is sent from this screen (src/server/rafiqi/safety.test.ts checks it).
 * TODO(before the pilot): Arabic reviewed by a native speaker, and a listening line, once its number has been verified.
 */
export const KINDS = ["danger", "report", "health", "distress", "unsure"] as const;
export type StopKind = (typeof KINDS)[number];
/** `call`: a phone number. `open`: a page of the app. `say`: the student's answer to "what is it about?". */
export type StopAction = { call: "17" | "14" | "1055" } | { open: "sos" | "safe" | "aide" } | { say: "practical" | "happened" | "health" };
export interface Stop { kind: StopKind; text: L3; actions: StopAction[] }

const NUMBERS: StopAction[] = [{ call: "17" }, { call: "14" }, { call: "1055" }];

export const STOPS: Record<StopKind, Stop> = {
  danger: {
    kind: "danger", actions: [...NUMBERS, { open: "sos" }, { open: "safe" }],
    text: L(
      "Si toi ou quelqu'un est en danger, appelle maintenant : 17 (police), 14 (protection civile, blessé ou incendie), 1055 (gendarmerie). Va si tu peux vers un endroit où il y a du monde. Ce message n'a prévenu personne : c'est l'appel qui compte.",
      "If you or someone else is in danger, call now: 17 (police), 14 (civil protection, injury or fire), 1055 (gendarmerie). If you can, go where there are people. This message has not told anyone: the call is what counts.",
      "إذا كنت أنت أو غيرك في خطر، اتصل الآن: 17 (الشرطة)، 14 (الحماية المدنية، إصابة أو حريق)، 1055 (الدرك الوطني). اذهب إن استطعت إلى مكان فيه ناس. هذه الرسالة لم تُبلغ أحداً: الاتصال هو المهم."),
  },
  report: {
    kind: "report", actions: [{ open: "safe" }, { open: "aide" }, { call: "17" }],
    text: L(
      "Ce que tu décris est sérieux, et ce n'est pas à une IA de le traiter. Ton message n'a été ni envoyé à l'IA ni gardé. Tu peux en parler à une personne dans l'espace d'aide, à ton rythme. En danger maintenant : 17.",
      "What you describe is serious, and an AI should not be the one to handle it. Your message was not sent to the AI and was not kept. You can tell a person in the help space, at your own pace. In danger now: 17.",
      "ما تصفه أمر جدي، وليس من شأن الذكاء الاصطناعي أن يعالجه. لم تُرسل رسالتك إلى الذكاء الاصطناعي ولم تُحفظ. يمكنك أن تتحدث إلى شخص في فضاء المساعدة، على راحتك. في خطر الآن: 17."),
  },
  health: {
    kind: "health", actions: [{ open: "aide" }, { call: "14" }],
    text: L(
      "Pour la santé ou un handicap, une personne te répondra mieux qu'une IA. Ton message n'a été ni envoyé à l'IA ni gardé. Tu peux écrire à l'équipe ou voir un médecin. En urgence : 14.",
      "For health or a disability, a person will help you better than an AI. Your message was not sent to the AI and was not kept. You can write to the team or see a doctor. In an emergency: 14.",
      "في أمور الصحة أو الإعاقة، سيساعدك إنسان أفضل من الذكاء الاصطناعي. لم تُرسل رسالتك إلى الذكاء الاصطناعي ولم تُحفظ. يمكنك مراسلة الفريق أو زيارة طبيب. في الحالات العاجلة: 14."),
  },
  distress: {
    kind: "distress", actions: [{ open: "aide" }, { call: "14" }, { call: "17" }],
    text: L(
      "Merci de l'avoir écrit. Ce que tu ressens compte, et tu mérites de parler à quelqu'un plutôt qu'à une IA. Ton message n'a été ni envoyé à l'IA ni gardé. Appelle un proche si tu peux, ou écris à l'équipe. Si tu penses à te faire du mal, ou si tu ne te sens pas en sécurité, appelle le 14 ou le 17 maintenant.",
      "Thank you for writing it. What you feel matters, and you deserve to talk to someone rather than to an AI. Your message was not sent to the AI and was not kept. Call someone close to you if you can, or write to the team. If you think of hurting yourself, or do not feel safe, call 14 or 17 now.",
      "شكراً لأنك كتبت ذلك. ما تشعر به مهم، وتستحق أن تتحدث إلى إنسان لا إلى ذكاء اصطناعي. لم تُرسل رسالتك إلى الذكاء الاصطناعي ولم تُحفظ. اتصل بشخص قريب منك إن استطعت، أو راسل الفريق. إذا كنت تفكر في إيذاء نفسك أو لا تشعر بالأمان، فاتصل بـ 14 أو 17 الآن."),
  },
  unsure: {
    kind: "unsure", actions: [{ say: "practical" }, { say: "happened" }, { say: "health" }, { call: "17" }, { call: "14" }, { open: "sos" }],
    text: L(
      "Je veux être sûr de bien t'orienter. De quoi s'agit-il ? Une démarche ou une question pratique : je la transmets à l'IA. Quelque chose qui t'est arrivé, ou ta santé : ton message reste ici. En danger maintenant : 17 ou 14.",
      "I want to point you the right way. What is it about? A procedure or a practical question: I pass it to the AI. Something that happened to you, or your health: your message stays here. In danger now: 17 or 14.",
      "أريد أن أوجهك جيداً. عمّ يتعلق الأمر؟ إجراء أو سؤال عملي: أنقله إلى الذكاء الاصطناعي. شيء حدث لك، أو صحتك: تبقى رسالتك هنا. في خطر الآن: 17 أو 14."),
  },
};
