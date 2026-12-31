import { L, type L3 } from "@/features/hub/kit";

/**
 * Short words to keep going. Each one was checked at its source (31 December 2026): the verses at alquran.cloud, the
 * others at the reference given. Add none without its source, and none that makes the student feel late or guilty.
 */
export const BOOST_KINDS = ["verse", "science", "quote", "mine"] as const;
export type BoostKind = (typeof BOOST_KINDS)[number];
export interface Boost {
  kind: Exclude<BoostKind, "mine">;
  /** The verse itself, always in Arabic; `text` then gives its meaning. */ verse?: string;
  text: L3;
  source: L3;
  /** For a student who has just failed or does not understand. */ stuck?: boolean;
}

export const BOOSTS: Boost[] = [
  { kind: "verse", stuck: true, verse: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا",
    text: L("Avec la difficulté vient une facilité. Oui, avec la difficulté vient une facilité.", "With hardship comes ease. Yes, with hardship comes ease.", ""), source: L("Coran, Ach-Charh 94:5-6", "Quran, Ash-Sharh 94:5-6", "سورة الشرح، 5-6") },
  { kind: "science", stuck: true,
    text: L("En 1993, la démonstration du théorème de Fermat par Andrew Wiles contenait une erreur. Un an plus tard, elle était corrigée. Se tromper fait partie du chemin.", "In 1993, Andrew Wiles's proof of Fermat's theorem contained an error. A year later it was put right. Mistakes are part of the way.", "سنة 1993 كان في برهان أندرو وايلز لمبرهنة فيرما خطأ. وبعد سنة تم تصحيحه. الخطأ جزء من الطريق."), source: L("Andrew Wiles, mathématiques", "Andrew Wiles, mathematics", "أندرو وايلز، الرياضيات") },
  { kind: "quote",
    text: L("Dans les champs de l'observation, le hasard ne favorise que les esprits préparés.", "In the fields of observation, chance favours only the prepared mind.", "في ميادين الملاحظة، لا يحالف الحظ إلا العقول المستعدة."), source: L("Louis Pasteur, Lille, 1854", "Louis Pasteur, Lille, 1854", "لويس باستور، ليل، 1854") },
  { kind: "verse", stuck: true, verse: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا",
    text: L("Dieu n'impose à aucune âme plus que ce qu'elle peut porter.", "God does not burden any soul with more than it can bear.", ""), source: L("Coran, Al-Baqara 2:286 (extrait)", "Quran, Al-Baqarah 2:286 (excerpt)", "سورة البقرة، من الآية 286") },
  { kind: "science",
    text: L("Se tester après une lecture aide plus à retenir, une semaine après, que relire encore. Chaque question que tu te poses compte.", "Testing yourself after reading helps you remember more, a week later, than reading again. Every question you ask yourself counts.", "اختبار نفسك بعد القراءة يساعدك على التذكر بعد أسبوع أكثر من إعادة القراءة. كل سؤال تطرحه على نفسك له قيمة."), source: L("Roediger et Karpicke, 2006", "Roediger and Karpicke, 2006", "روديغر وكاربيكي، 2006") },
  { kind: "quote",
    text: L("Qui persévère trouve, et qui sème récolte.", "Whoever strives finds, and whoever sows reaps.", "من جدّ وجد، ومن زرع حصد."), source: L("Proverbe arabe", "Arabic proverb", "مثل عربي") },
  { kind: "verse", verse: "وَقُلْ رَبِّ زِدْنِي عِلْمًا",
    text: L("Et dis : « Seigneur, augmente mon savoir. »", "And say: “My Lord, increase me in knowledge.”", ""), source: L("Coran, Ta-Ha 20:114 (extrait)", "Quran, Ta-Ha 20:114 (excerpt)", "سورة طه، من الآية 114") },
  { kind: "science", stuck: true,
    text: L("Au collège, Maryam Mirzakhani a eu une mauvaise année en maths. En 2014, elle recevait la médaille Fields.", "In middle school, Maryam Mirzakhani had a poor year in maths. In 2014 she received the Fields Medal.", "في المتوسطة مرّت مريم ميرزاخاني بسنة ضعيفة في الرياضيات. وفي 2014 نالت ميدالية فيلدز."), source: L("Quanta Magazine, 2014", "Quanta Magazine, 2014", "مجلة Quanta، 2014") },
  { kind: "quote", stuck: true,
    text: L("Si j'ai vu plus loin, c'est en me tenant sur les épaules de géants.", "If I have seen further, it is by standing on the shoulders of giants.", "إن كنت قد رأيت أبعد، فلأنني وقفت على أكتاف العمالقة."), source: L("Isaac Newton, lettre à Hooke, 1675", "Isaac Newton, letter to Hooke, 1675", "إسحاق نيوتن، رسالة إلى هوك، 1675") },
  { kind: "verse", verse: "وَأَنْ لَيْسَ لِلْإِنْسَانِ إِلَّا مَا سَعَىٰ",
    text: L("L'être humain n'obtient que le fruit de ses efforts.", "A person has only what they strive for.", ""), source: L("Coran, An-Najm 53:39", "Quran, An-Najm 53:39", "سورة النجم، 39") },
  { kind: "science",
    text: L("Le sommeil aide le cerveau à fixer ce que tu viens d'apprendre. Dormir la veille, c'est encore réviser.", "Sleep helps the brain settle what you have just learned. Sleeping the night before is still revising.", "يساعد النوم الدماغ على تثبيت ما تعلمته. النوم ليلة الامتحان مراجعة أيضاً."), source: L("Diekelmann et Born, 2010", "Diekelmann and Born, 2010", "ديكلمان وبورن، 2010") },
  { kind: "quote",
    text: L("Petit à petit, l'oiseau fait son nid.", "Little by little, the bird builds its nest.", "شيئاً فشيئاً يبني الطائر عشه."), source: L("Proverbe français", "French proverb", "مثل فرنسي") },
];

/** Those of one kind, or all; `turn` moves on from the one of the day. */
export function boostAt(turn: number, day: number, kind?: BoostKind): Boost {
  const list = BOOSTS.filter((b) => !kind || kind === "mine" || b.kind === kind);
  return list[(((day + turn) % list.length) + list.length) % list.length];
}
/** For the screen of a missed evaluation: another one each time. */
export const boostWhenStuck = (n: number): Boost => { const list = BOOSTS.filter((b) => b.stuck); return list[Math.abs(n) % list.length]; };
