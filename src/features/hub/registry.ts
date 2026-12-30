import type { IconId } from "@/components/ui/Icon";
import { L, type L3 } from "./kit";

/** Every page reachable from "Services". Ids are the URL hash. */
export type Cat = "settle" | "daily" | "talk" | "study" | "campus" | "access" | "career" | "me";

export const CATS: { id: Cat; label: L3 }[] = [
  { id: "settle", label: L("Arriver et s'installer", "Arrive and settle in", "الوصول والاستقرار") },
  { id: "daily", label: L("Vie quotidienne", "Daily life", "الحياة اليومية") },
  { id: "talk", label: L("Se faire comprendre", "Being understood", "التفاهم") },
  { id: "study", label: L("Étudier", "Study", "الدراسة") },
  { id: "campus", label: L("Vie du campus", "Campus life", "الحياة الجامعية") },
  { id: "access", label: L("Accessibilité et inclusion", "Accessibility and inclusion", "إمكانية الوصول والإدماج") },
  { id: "career", label: L("Réseau, carrière, marché", "Network, career, market", "الشبكة والمهنة والسوق") },
  { id: "me", label: L("Mon compte et aide", "My account and help", "حسابي والمساعدة") },
];

export interface PageDef {
  id: string;
  cat: Cat;
  icon: IconId;
  title: L3;
  sub: L3;
  /** Needs an onboarding profile. Everything else is open to visitors too. */
  student?: boolean;
  /** Not built as a working feature yet: the page explains what is coming. */
  soon?: boolean;
  /** Extra search words, any language. */
  keys?: string;
}

const P = (id: string, cat: Cat, icon: IconId, title: L3, sub: L3, extra: Partial<PageDef> = {}): PageDef => ({ id, cat, icon, title, sub, ...extra });

export const PAGES: PageDef[] = [
  /* ── arrive ── */
  P("etape", "settle", "star", L("Ma prochaine étape", "My next step", "خطوتي التالية"), L("Quoi faire maintenant", "What to do now", "ماذا أفعل الآن"), { student: true }),
  P("journey", "settle", "path", L("Mes démarches", "My paperwork", "إجراءاتي"), L("Liste à cocher, étape par étape", "Step-by-step checklist", "قائمة خطوة بخطوة"), { student: true, keys: "inscription progres residence carte bourse" }),
  P("ou-aller", "settle", "pin", L("Où aller ?", "Where to go?", "أين أذهب؟"), L("Lieu, horaires, documents", "Place, hours, documents", "المكان والمواعيد والوثائق")),
  P("guides", "settle", "doc", L("Study in Algeria et PROGRES", "Study in Algeria and PROGRES", "Study in Algeria و PROGRES"), L("Comprendre les plateformes officielles", "Understand the official platforms", "فهم المنصات الرسمية"), { keys: "onou admission" }),
  P("carte-a-montrer", "settle", "doc", L("Carte à montrer", "Card to show", "بطاقة للعرض"), L("Ton adresse en arabe, en grand", "Your address in Arabic, large", "عنوانك بالعربية بخط كبير"), { keys: "taxi police adresse" }),
  P("pack-arrivee", "settle", "hand", L("Pack d'arrivée", "Arrival pack", "حزمة الوصول"), L("Premiers jours : dormir, manger", "First days: sleep, eat", "الأيام الأولى: المبيت والأكل"), { soon: true }),

  /* ── daily ── */
  P("map", "daily", "map", L("Carte", "Map", "الخريطة"), L("Campus et lieux utiles", "Campus and useful places", "الجامعة والأماكن المفيدة")),
  P("offres", "daily", "star", L("Offres des partenaires", "Partner offers", "عروض الشركاء"), L("Restaurant, transport, logement", "Food, transport, housing", "مطعم ونقل وسكن"), { keys: "offre promo restaurant cafe transport logement" }),
  P("transport", "daily", "path", L("Transport", "Transport", "النقل"), L("Bus, tramway, taxi", "Bus, tram, taxi", "الحافلة والترامواي والطاكسي"), { keys: "tram bus taxi usto belkaid" }),
  P("logement", "daily", "home", L("Logement", "Housing", "السكن"), L("Résidence et location", "Residence and renting", "الإقامة والكراء"), { keys: "residence location colocation loyer" }),
  P("sante", "daily", "heart", L("Santé", "Health", "الصحة"), L("Où se soigner, quoi dire", "Where to get care, what to say", "أين أعالج وماذا أقول"), { keys: "hopital medecin pharmacie assurance" }),
  P("argent", "daily", "doc", L("Argent et bourse", "Money and grant", "المال والمنحة"), L("Change, poste, banque", "Exchange, post office, bank", "الصرف والبريد والبنك"), { keys: "ccp bourse edahabia change" }),
  P("budget", "daily", "plus", L("Mon budget du mois", "My monthly budget", "ميزانية الشهر"), L("Ce qui entre, ce qui sort", "What comes in, what goes out", "المداخيل والمصاريف")),
  P("manger", "daily", "heart", L("Manger", "Food", "الأكل"), L("Restaurants U, halal, allergies", "Campus canteens, halal, allergies", "المطاعم الجامعية والحلال والحساسية"), { keys: "restaurant cantine vegetarien" }),
  P("communiquer", "daily", "chat", L("SIM et internet", "SIM and internet", "الشريحة والإنترنت"), L("Téléphone et wifi", "Phone and wifi", "الهاتف والواي فاي"), { keys: "mobilis djezzy ooredoo wifi" }),
  P("securite", "daily", "shield", L("Sécurité et droits", "Safety and rights", "الأمان والحقوق"), L("Papiers, vol, perte", "Papers, theft, loss", "الوثائق والسرقة والضياع"), { keys: "police passeport perdu" }),
  P("culture", "daily", "globe", L("Culture et usages", "Culture and customs", "الثقافة والعادات"), L("Jours fériés, Ramadan, politesse", "Holidays, Ramadan, manners", "العطل ورمضان وآداب التعامل")),

  /* ── talk ── */
  P("traducteur", "talk", "mic", L("Traducteur et phrases", "Translator and phrases", "المترجم والعبارات"), L("Phrases par situation, avec voix", "Phrases by situation, with voice", "عبارات حسب الموقف مع الصوت"), { keys: "darija dialecte arabe" }),
  P("messages", "talk", "chat", L("Messages", "Messages", "الرسائل"), L("Écrire à ton compagnon", "Write to your companion", "راسل رفيقك"), { student: true }),
  P("echange-langues", "talk", "people", L("Échange de langues", "Language exchange", "تبادل اللغات"), L("Ta langue contre la leur", "Your language for theirs", "لغتك مقابل لغتهم"), { soon: true }),
  P("groupes-cours", "talk", "globe", L("Cours en français ou anglais", "Courses in French or English", "دروس بالفرنسية أو الإنجليزية"), L("Sections dans ta langue", "Sections in your language", "أفواج بلغتك"), { keys: "section anglais" }),

  /* ── study ── */
  P("revisions", "study", "clock", L("Mes révisions", "My revision", "مراجعاتي"), L("Un planning jusqu'aux examens", "A plan up to your exams", "برنامج حتى الامتحانات"), { student: true, keys: "revision planning examen reviser exam study plan مراجعة امتحان" }),
  P("resultats", "study", "check", L("Simulateur de résultats", "Grade simulator", "محاكي النتائج"), L("Ta moyenne, et la note qu'il faut", "Your average, and the mark you need", "معدلك والعلامة المطلوبة"), { keys: "note moyenne module coefficient" }),
  P("competences", "study", "star", L("Mes compétences", "My skills", "مهاراتي"), L("Soft, hard, langues, outils", "Soft, hard, languages, tools", "مهارات ولغات وأدوات"), { student: true }),
  P("profs", "study", "user", L("Professeurs", "Professors", "الأساتذة"), L("Contacts et bureaux", "Contacts and offices", "جهات الاتصال والمكاتب"), { student: true }),
  P("rules", "study", "doc", L("Ce que je dois savoir", "What I should know", "ما يجب أن أعرفه"), L("Droits, devoirs, règlement", "Rights, duties, rules", "الحقوق والواجبات والنظام")),
  P("orientation", "study", "cap", L("Orientation bacheliers", "Guidance for new graduates", "توجيه حاملي البكالوريا"), L("Choisir sa spécialité", "Choosing a field", "اختيار التخصص"), { soon: true }),
  P("tutorat", "study", "hand", L("Tutorat", "Tutoring", "الدعم بين الطلبة"), L("S'aider dans une matière", "Help each other in a subject", "تعاونوا في مادة"), { soon: true }),
  P("forum", "study", "chat", L("Forum et avis", "Forum and reviews", "المنتدى والآراء"), L("Questions et avis sur les cours", "Questions and course reviews", "أسئلة وآراء حول الدروس"), { soon: true }),

  /* ── campus ── */
  P("calendar", "campus", "clock", L("Calendrier", "Calendar", "التقويم"), L("La semaine de l'université", "The university week", "أسبوع الجامعة"), { student: true }),
  P("alerts", "campus", "flag", L("Alertes", "Alerts", "التنبيهات"), L("Bourse, inscription, résidence", "Grant, registration, residence", "المنحة والتسجيل والإقامة"), { student: true }),
  P("activities", "campus", "flag", L("Activités", "Activities", "الأنشطة"), L("Participer, dans ta langue", "Take part, in your language", "شارك بلغتك"), { student: true }),
  P("clubs", "campus", "people", L("Clubs", "Clubs", "النوادي"), L("Sciences, sport, culture", "Science, sport, culture", "العلوم والرياضة والثقافة")),
  P("benevolat", "campus", "heart", L("Bénévolat", "Volunteering", "التطوع"), L("Aider, avec des heures comptées", "Help out, hours counted", "ساعد واحسب ساعاتك")),
  P("news", "campus", "star", L("Actualités", "News", "الأخبار"), L("Ce qui change", "What's changing", "ما الجديد")),
  P("benefits", "campus", "heart", L("Avantages étudiants", "Student benefits", "امتيازات الطلبة"), L("Aides et remises", "Support and discounts", "المساعدات والتخفيضات")),
  P("ateliers", "campus", "globe", L("Ateliers et sorties", "Workshops and outings", "الورشات والخرجات"), L("Cuisine, culture, excursions", "Cooking, culture, trips", "الطبخ والثقافة والرحلات"), { soon: true }),

  /* ── access ── */
  P("handicap", "access", "access", L("Étudiants en situation de handicap", "Students with disabilities", "الطلبة ذوو الإعاقة"), L("Droits, aménagements, phrases à montrer", "Rights, accommodations, sentences to show", "الحقوق والتكييفات وعبارات لعرضها"), { keys: "handicape handicap moteur sourd aveugle dyslexie maladie disability معاق" }),
  P("minorites", "access", "people", L("Communautés minoritaires", "Minority communities", "المجتمعات الأقلية"), L("Racisme, langue, logement : quoi faire", "Racism, language, housing: what to do", "عنصرية، لغة، سكن: ماذا تفعل"), { keys: "minorite discrimination racisme etranger africain amazigh kabyle tamazight religion harcelement تمييز عنصرية" }),
  P("accessibilite", "access", "access", L("Mon mode accessibilité", "My accessibility mode", "وضع إمكانية الوصول"), L("Adapter My Rafiqi à tes besoins", "Adapt My Rafiqi to your needs", "كيّف رفيقي حسب حاجتك"), { keys: "handicap fauteuil sourd aveugle" }),
  P("trajet", "access", "wheel", L("Guide de trajet", "Route guide", "دليل المسار"), L("Sans escaliers, calme ou court", "Step-free, calm or short", "دون أدراج أو هادئ أو قصير")),
  P("obstacle", "access", "flag", L("Signaler un obstacle", "Report an obstacle", "الإبلاغ عن عائق"), L("Ascenseur en panne, travaux", "Broken lift, works", "مصعد معطل أو أشغال"), { student: true }),
  P("amenagement", "access", "doc", L("Demande d'aménagement", "Accommodation request", "طلب تكييف"), L("Examens et cours, confidentiel", "Exams and classes, confidential", "الامتحانات والدروس بسرية"), { student: true }),
  P("voiture", "access", "wheel", L("Voiture adaptée", "Adapted car", "سيارة مكيّفة"), L("Trajets à la demande", "Rides on demand", "تنقلات عند الطلب"), { soon: true }),

  /* ── career & market ── */
  P("profil-pro", "career", "user", L("Mon profil étudiant", "My student profile", "ملفي الطلابي"), L("Ce que les autres voient, champ par champ", "What others see, field by field", "ما يراه الآخرون حقلاً بحقل"), { student: true, keys: "cv visibilite linkedin" }),
  P("marche", "career", "doc", L("Marché entre étudiants", "Student marketplace", "سوق الطلبة"), L("Résumés, tutorat, design", "Summaries, tutoring, design", "ملخصات ودروس وتصميم"), { student: true, keys: "vendre cours traduction" }),
  P("remises", "career", "star", L("Ma carte de remise", "My discount card", "بطاقة التخفيض"), L("Code QR chez les partenaires", "QR code at partners", "رمز QR عند الشركاء"), { soon: true }),
  P("emplois", "career", "flag", L("Emplois et stages", "Jobs and internships", "الوظائف والتربصات"), L("Offres et candidatures", "Offers and applications", "العروض والترشحات"), { soon: true }),
  P("reseau", "career", "people", L("Réseau et mentors", "Network and mentors", "الشبكة والمرشدون"), L("Groupes, anciens", "Groups, alumni", "المجموعات والقدامى"), { soon: true }),

  /* ── me ── */
  P("rafiq", "me", "people", L("Mon Rafiqi", "My Rafiqi", "رفيقي"), L("Ton compagnon étudiant", "Your student companion", "رفيقك الطالب"), { student: true, keys: "compagnon mentor" }),
  P("moi", "me", "user", L("Moi", "Me", "أنا"), L("Compte et réglages", "Account and settings", "الحساب والإعدادات"), { student: true }),
  P("confidentialite", "me", "lock", L("Mes accords", "My consents", "موافقاتي"), L("Ce que tu autorises, et ce que tu refuses", "What you allow, and what you refuse", "ما تسمح به وما ترفضه"), { keys: "consentement rgpd confidentialite privacy donnees cookies" }),
  P("notifications", "me", "flag", L("Notifications", "Notifications", "الإشعارات"), L("Où voir les échéances", "Where to see deadlines", "أين ترى المواعيد"), { student: true }),
  P("contact-confiance", "me", "shield", L("Contact de confiance", "Trusted contact", "جهة اتصال موثوقة"), L("Qui prévenir", "Who to tell", "من نُعلم"), { student: true }),
  P("faq", "me", "chat", L("Questions fréquentes", "Frequent questions", "أسئلة شائعة"), L("Les réponses rapides", "Quick answers", "إجابات سريعة")),
  P("aide", "me", "hand", L("J'ai besoin d'aide", "I need help", "أحتاج مساعدة"), L("Écrire à l'équipe", "Write to the team", "راسل الفريق")),
  P("legal", "me", "lock", L("Confidentialité et conditions", "Privacy and terms", "الخصوصية والشروط"), L("Ce que nous faisons de tes données", "What we do with your data", "ماذا نفعل ببياناتك")),
  P("partenaires", "me", "plus", L("Devenir partenaire", "Become a partner", "كن شريكاً"), L("Restaurant, employeur, club", "Restaurant, employer, club", "مطعم أو مشغّل أو نادٍ")),
];

export const PAGE: Record<string, PageDef> = Object.fromEntries(PAGES.map((p) => [p.id, p]));

/** Lower-case and strip accents and Arabic marks, so "resultat" finds "Résultats". */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ًͯ-ٟ]/g, "").replace(/[أإآ]/g, "ا").toLowerCase();

export function searchPages(query: string, list: PageDef[] = PAGES): PageDef[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return list.filter((p) => {
    const hay = fold([...Object.values(p.title), ...Object.values(p.sub), p.keys ?? ""].join(" "));
    return words.every((w) => hay.includes(w));
  });
}
