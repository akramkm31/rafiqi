import type { Lang } from "@/lib/types";

type L3 = Record<Lang, string>;

/** The 58 wilayas. `fr` doubles as the matching alias. */
export const WILAYAS: { id: string; fr: string; ar: string }[] = [
  ["adrar", "Adrar", "أدرار"], ["chlef", "Chlef", "الشلف"], ["laghouat", "Laghouat", "الأغواط"],
  ["oum-el-bouaghi", "Oum El Bouaghi", "أم البواقي"], ["batna", "Batna", "باتنة"], ["bejaia", "Béjaïa", "بجاية"],
  ["biskra", "Biskra", "بسكرة"], ["bechar", "Béchar", "بشار"], ["blida", "Blida", "البليدة"],
  ["bouira", "Bouira", "البويرة"], ["tamanrasset", "Tamanrasset", "تمنراست"], ["tebessa", "Tébessa", "تبسة"],
  ["tlemcen", "Tlemcen", "تلمسان"], ["tiaret", "Tiaret", "تيارت"], ["tizi-ouzou", "Tizi Ouzou", "تيزي وزو"],
  ["alger", "Alger", "الجزائر"], ["djelfa", "Djelfa", "الجلفة"], ["jijel", "Jijel", "جيجل"],
  ["setif", "Sétif", "سطيف"], ["saida", "Saïda", "سعيدة"], ["skikda", "Skikda", "سكيكدة"],
  ["sidi-bel-abbes", "Sidi Bel Abbès", "سيدي بلعباس"], ["annaba", "Annaba", "عنابة"], ["guelma", "Guelma", "قالمة"],
  ["constantine", "Constantine", "قسنطينة"], ["medea", "Médéa", "المدية"], ["mostaganem", "Mostaganem", "مستغانم"],
  ["msila", "M'Sila", "المسيلة"], ["mascara", "Mascara", "معسكر"], ["ouargla", "Ouargla", "ورقلة"],
  ["oran", "Oran", "وهران"], ["el-bayadh", "El Bayadh", "البيض"], ["illizi", "Illizi", "إليزي"],
  ["bordj-bou-arreridj", "Bordj Bou Arréridj", "برج بوعريريج"], ["boumerdes", "Boumerdès", "بومرداس"],
  ["el-tarf", "El Tarf", "الطارف"], ["tindouf", "Tindouf", "تندوف"], ["tissemsilt", "Tissemsilt", "تيسمسيلت"],
  ["el-oued", "El Oued", "الوادي"], ["khenchela", "Khenchela", "خنشلة"], ["souk-ahras", "Souk Ahras", "سوق أهراس"],
  ["tipaza", "Tipaza", "تيبازة"], ["mila", "Mila", "ميلة"], ["ain-defla", "Aïn Defla", "عين الدفلى"],
  ["naama", "Naâma", "النعامة"], ["ain-temouchent", "Aïn Témouchent", "عين تموشنت"], ["ghardaia", "Ghardaïa", "غرداية"],
  ["relizane", "Relizane", "غليزان"], ["timimoun", "Timimoun", "تيميمون"], ["bordj-badji-mokhtar", "Bordj Badji Mokhtar", "برج باجي مختار"],
  ["ouled-djellal", "Ouled Djellal", "أولاد جلال"], ["beni-abbes", "Béni Abbès", "بني عباس"], ["in-salah", "In Salah", "عين صالح"],
  ["in-guezzam", "In Guezzam", "عين قزام"], ["touggourt", "Touggourt", "تقرت"], ["djanet", "Djanet", "جانت"],
  ["el-meghaier", "El M'Ghair", "المغير"], ["el-meniaa", "El Meniaa", "المنيعة"],
].map(([id, fr, ar]) => ({ id, fr, ar }));

/** Countries most likely for incoming students (not exhaustive: free text is still accepted). */
export const COUNTRIES: { id: string; names: L3; aliases?: string[] }[] = [
  { id: "SN", names: { fr: "Sénégal", en: "Senegal", ar: "السنغال" } },
  { id: "ML", names: { fr: "Mali", en: "Mali", ar: "مالي" } },
  { id: "NE", names: { fr: "Niger", en: "Niger", ar: "النيجر" } },
  { id: "MR", names: { fr: "Mauritanie", en: "Mauritania", ar: "موريتانيا" } },
  { id: "TD", names: { fr: "Tchad", en: "Chad", ar: "تشاد" } },
  { id: "CI", names: { fr: "Côte d'Ivoire", en: "Ivory Coast", ar: "ساحل العاج" } },
  { id: "CM", names: { fr: "Cameroun", en: "Cameroon", ar: "الكاميرون" } },
  { id: "CD", names: { fr: "RD Congo", en: "DR Congo", ar: "الكونغو الديمقراطية" } },
  { id: "CG", names: { fr: "Congo", en: "Congo", ar: "الكونغو" } },
  { id: "GN", names: { fr: "Guinée", en: "Guinea", ar: "غينيا" } },
  { id: "BF", names: { fr: "Burkina Faso", en: "Burkina Faso", ar: "بوركينا فاسو" } },
  { id: "BJ", names: { fr: "Bénin", en: "Benin", ar: "بنين" } },
  { id: "TG", names: { fr: "Togo", en: "Togo", ar: "توغو" } },
  { id: "GA", names: { fr: "Gabon", en: "Gabon", ar: "الغابون" } },
  { id: "NG", names: { fr: "Nigéria", en: "Nigeria", ar: "نيجيريا" } },
  { id: "GH", names: { fr: "Ghana", en: "Ghana", ar: "غانا" } },
  { id: "ET", names: { fr: "Éthiopie", en: "Ethiopia", ar: "إثيوبيا" } },
  { id: "SD", names: { fr: "Soudan", en: "Sudan", ar: "السودان" } },
  { id: "SO", names: { fr: "Somalie", en: "Somalia", ar: "الصومال" } },
  { id: "TN", names: { fr: "Tunisie", en: "Tunisia", ar: "تونس" } },
  { id: "MA", names: { fr: "Maroc", en: "Morocco", ar: "المغرب" } },
  { id: "LY", names: { fr: "Libye", en: "Libya", ar: "ليبيا" } },
  { id: "EG", names: { fr: "Égypte", en: "Egypt", ar: "مصر" } },
  { id: "PS", names: { fr: "Palestine", en: "Palestine", ar: "فلسطين" } },
  { id: "SY", names: { fr: "Syrie", en: "Syria", ar: "سوريا" } },
  { id: "YE", names: { fr: "Yémen", en: "Yemen", ar: "اليمن" } },
  { id: "JO", names: { fr: "Jordanie", en: "Jordan", ar: "الأردن" } },
  { id: "LB", names: { fr: "Liban", en: "Lebanon", ar: "لبنان" } },
  { id: "IQ", names: { fr: "Irak", en: "Iraq", ar: "العراق" } },
  { id: "TR", names: { fr: "Turquie", en: "Türkiye", ar: "تركيا" } },
  { id: "CN", names: { fr: "Chine", en: "China", ar: "الصين" } },
  { id: "VN", names: { fr: "Vietnam", en: "Vietnam", ar: "فيتنام" } },
  { id: "IN", names: { fr: "Inde", en: "India", ar: "الهند" } },
  { id: "PK", names: { fr: "Pakistan", en: "Pakistan", ar: "باكستان" } },
  { id: "ID", names: { fr: "Indonésie", en: "Indonesia", ar: "إندونيسيا" } },
  { id: "MY", names: { fr: "Malaisie", en: "Malaysia", ar: "ماليزيا" } },
  { id: "FR", names: { fr: "France", en: "France", ar: "فرنسا" } },
  { id: "ES", names: { fr: "Espagne", en: "Spain", ar: "إسبانيا" } },
  { id: "IT", names: { fr: "Italie", en: "Italy", ar: "إيطاليا" } },
  { id: "RU", names: { fr: "Russie", en: "Russia", ar: "روسيا" } },
  { id: "BR", names: { fr: "Brésil", en: "Brazil", ar: "البرازيل" } },
  { id: "HT", names: { fr: "Haïti", en: "Haiti", ar: "هايتي" } },
  { id: "DZ", names: { fr: "Algérie", en: "Algeria", ar: "الجزائر" }, aliases: ["algerie", "algeria", "algerien", "algerienne", "algerian"] },
];

/** Study fields, with accent-less keyword aliases for extraction. */
export const FIELDS: { id: string; names: L3; keys: string[] }[] = [
  { id: "cs", names: { fr: "Informatique", en: "Computer science", ar: "الإعلام الآلي" }, keys: ["informatique", "computer", "info ", "الاعلام الالي", "اعلام الي"] },
  { id: "med", names: { fr: "Médecine", en: "Medicine", ar: "الطب" }, keys: ["medecine", "medicine", "pharmacie", "dentaire", "الطب"] },
  { id: "law", names: { fr: "Droit", en: "Law", ar: "الحقوق" }, keys: ["droit", "law", "الحقوق"] },
  { id: "eco", names: { fr: "Économie et gestion", en: "Economics & management", ar: "الاقتصاد والتسيير" }, keys: ["economie", "gestion", "commerce", "economics", "الاقتصاد"] },
  { id: "eng", names: { fr: "Ingénierie", en: "Engineering", ar: "الهندسة" }, keys: ["ingenieur", "ingenierie", "genie", "engineering", "الهندسة"] },
  { id: "sci", names: { fr: "Sciences", en: "Sciences", ar: "العلوم" }, keys: ["sciences", "physique", "chimie", "biologie", "maths", "mathematiques", "العلوم"] },
  { id: "lit", names: { fr: "Lettres et langues", en: "Languages & literature", ar: "الآداب واللغات" }, keys: ["lettres", "langue", "anglais", "litterature", "language", "الاداب"] },
  { id: "hum", names: { fr: "Sciences humaines", en: "Humanities", ar: "العلوم الإنسانية" }, keys: ["humaines", "sociologie", "psychologie", "histoire", "humanities", "الانسانية"] },
  { id: "arch", names: { fr: "Architecture", en: "Architecture", ar: "الهندسة المعمارية" }, keys: ["architecture", "urbanisme", "المعمارية"] },
  { id: "other", names: { fr: "Autre", en: "Other", ar: "أخرى" }, keys: [] },
];

export interface Option {
  id: string;
  icon: IconName;
  label: L3;
  /** Offered only to this kind of student. Without it, to everyone. */
  only?: "algerian" | "foreign";
}

/** The choices that make sense for this student. */
export const optionsFor = (list: Option[], origin?: string) => list.filter((o) => !o.only || o.only === origin);

export type IconName =
  | "pin" | "people" | "doc" | "chat" | "home" | "globe" | "cap" | "heart" | "plus"
  | "eye" | "ear" | "wheel" | "brain" | "shield" | "path" | "dots" | "user" | "hand" | "flag" | "clock" | "map" | "star" | "lock" | "x" | "check";

export const SEEKING: Option[] = [
  { id: "residency", icon: "shield", only: "foreign", label: { fr: "Carte de séjour et papiers", en: "Residence permit and papers", ar: "بطاقة الإقامة والوثائق" } },
  { id: "translator", icon: "globe", only: "foreign", label: { fr: "Quelqu'un qui parle ma langue", en: "Someone who speaks my language", ar: "شخص يتكلم لغتي" } },
  { id: "bank", icon: "doc", only: "foreign", label: { fr: "Argent, banque et carte SIM", en: "Money, bank and SIM card", ar: "المال والبنك وشريحة الهاتف" } },
  { id: "darija", icon: "chat", only: "foreign", label: { fr: "Apprendre la darija", en: "Learn darija", ar: "تعلّم الدارجة" } },
  { id: "residence", icon: "home", only: "algerian", label: { fr: "Résidence universitaire", en: "University residence", ar: "الإقامة الجامعية" } },
  { id: "grant", icon: "doc", only: "algerian", label: { fr: "Bourse et inscription", en: "Grant and registration", ar: "المنحة والتسجيل" } },
  { id: "transport", icon: "map", only: "algerian", label: { fr: "Transport universitaire", en: "University transport", ar: "النقل الجامعي" } },
  { id: "languages", icon: "globe", only: "algerian", label: { fr: "Suivre les cours en français ou en anglais", en: "Follow courses in French or English", ar: "متابعة الدروس بالفرنسية أو الإنجليزية" } },
  { id: "city", icon: "pin", label: { fr: "Découvrir la ville", en: "Discover the city", ar: "اكتشاف المدينة" } },
  { id: "friends", icon: "people", label: { fr: "Rencontrer des étudiants", en: "Meet students", ar: "التعرف على طلبة" } },
  { id: "admin", icon: "doc", label: { fr: "Comprendre les démarches", en: "Understand the paperwork", ar: "فهم الإجراءات" } },
  { id: "housing", icon: "home", label: { fr: "Trouver un logement", en: "Find housing", ar: "إيجاد سكن" } },
  { id: "study", icon: "cap", label: { fr: "Cours et méthode", en: "Courses & study method", ar: "الدروس وطرق الدراسة" } },
];

export const OFFERING: Option[] = [
  { id: "culture", icon: "globe", only: "foreign", label: { fr: "Partager ma langue et ma culture", en: "Share my language and culture", ar: "مشاركة لغتي وثقافتي" } },
  { id: "darija", icon: "chat", only: "algerian", label: { fr: "Enseigner la darija", en: "Teach darija", ar: "تعليم الدارجة" } },
  { id: "city", icon: "pin", only: "algerian", label: { fr: "Faire découvrir ma ville", en: "Show my city", ar: "التعريف بمدينتي" } },
  { id: "admin", icon: "doc", only: "algerian", label: { fr: "Expliquer les démarches", en: "Explain the paperwork", ar: "شرح الإجراءات" } },
  { id: "english", icon: "globe", label: { fr: "Aider en anglais", en: "Help with English", ar: "المساعدة في الإنجليزية" } },
  { id: "french", icon: "chat", label: { fr: "Aider en français", en: "Help with French", ar: "المساعدة في الفرنسية" } },
  { id: "tutoring", icon: "cap", label: { fr: "Aider dans les cours", en: "Help with courses", ar: "المساعدة في الدروس" } },
  { id: "company", icon: "heart", label: { fr: "Simplement être là", en: "Just be there", ar: "أن أكون بجانبه فقط" } },
];

/** Foreign students only. */
export const STUDY_LANG: Option[] = [
  { id: "fr", icon: "chat", label: { fr: "Français", en: "French", ar: "الفرنسية" } },
  { id: "en", icon: "globe", label: { fr: "Anglais", en: "English", ar: "الإنجليزية" } },
  { id: "ar", icon: "chat", label: { fr: "Arabe", en: "Arabic", ar: "العربية" } },
  { id: "learning", icon: "cap", label: { fr: "J'apprends encore", en: "I'm still learning", ar: "ما زلت أتعلم" } },
];

/** Algerian newcomers only. */
export const LIVING: Option[] = [
  { id: "family", icon: "home", label: { fr: "Chez ma famille", en: "With my family", ar: "مع عائلتي" } },
  { id: "away", icon: "pin", label: { fr: "Je viens d'une autre wilaya", en: "I come from another wilaya", ar: "أتيت من ولاية أخرى" } },
];

export const ACCESS: Option[] = [
  { id: "vision", icon: "eye", label: { fr: "Vue", en: "Vision", ar: "البصر" } },
  { id: "hearing", icon: "ear", label: { fr: "Audition", en: "Hearing", ar: "السمع" } },
  { id: "mobility", icon: "wheel", label: { fr: "Mobilité", en: "Mobility", ar: "الحركة" } },
  { id: "learning", icon: "brain", label: { fr: "Apprentissage (dys, TDAH…)", en: "Learning (dyslexia, ADHD…)", ar: "التعلّم (عُسر القراءة، فرط الحركة…)" } },
  { id: "health", icon: "heart", label: { fr: "Santé ou bien-être", en: "Health or well-being", ar: "الصحة أو الراحة النفسية" } },
];
/** Explicit non-answers: shown at the SAME visual weight as the others, never hidden. */
export const ACCESS_NONE: Option[] = [
  { id: "none", icon: "check", label: { fr: "Rien de particulier", en: "Nothing in particular", ar: "لا شيء خاص" } },
  { id: "private", icon: "lock", label: { fr: "Je préfère ne pas dire", en: "I'd rather not say", ar: "أفضّل عدم الإجابة" } },
];

/** Concrete help → applied to the UI immediately. */
export const ACCESS_HELP: Option[] = [
  { id: "bigtext", icon: "plus", label: { fr: "Texte plus grand", en: "Larger text", ar: "نص أكبر" } },
  { id: "contrast", icon: "eye", label: { fr: "Contraste élevé", en: "High contrast", ar: "تباين عالٍ" } },
  { id: "dyslexia", icon: "brain", label: { fr: "Police pour dyslexie", en: "Dyslexia-friendly font", ar: "خط ملائم لعُسر القراءة" } },
  { id: "calm", icon: "heart", label: { fr: "Moins d'animations", en: "Fewer animations", ar: "حركة أقل" } },
  { id: "voice", icon: "chat", label: { fr: "Lire les messages à voix haute", en: "Read messages aloud", ar: "قراءة الرسائل بصوت عالٍ" } },
];

export const NEXT_CHOICES: { id: "match" | "guide" | "safe" | "browse"; icon: IconName }[] = [
  { id: "match", icon: "people" },
  { id: "guide", icon: "path" },
  { id: "safe", icon: "shield" },
  { id: "browse", icon: "eye" },
];

export const UNIVERSITY_SUGGESTIONS = [
  "USTO-MB (Oran)", "Université d'Oran 1", "Université d'Oran 2", "Université d'Alger 1", "USTHB (Alger)",
  "Université Constantine 1", "Université Mentouri (Constantine)", "Université de Tlemcen", "Université de Annaba",
  "Université de Béjaïa", "Université de Tizi Ouzou", "Université de Sétif", "Université de Batna",
  "Université de Blida", "Université de Ghardaïa", "Université de Ouargla", "Université de Mostaganem",
];
