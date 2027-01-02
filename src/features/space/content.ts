import { L, type L3 } from "@/features/hub/kit";

/* What the assistant asks and the pages it can propose. Which page comes first is decided in rules.ts. */

export type Moment = "morning" | "noon" | "evening";
export type Step = "who" | "city" | "worry" | "give" | "evening" | "pace";

export interface Choice { id: string; film?: string; label: L3; /** The same words inside the summary sentence. */ said?: L3; /** The first page is the strongest. */ pages: string[] }
export interface Question { id: Step; hour: string; film: string; /** Several answers, in order of importance. */ many?: number; ask: L3; hint?: L3; options: Choice[] }

/** Key = address in the dashboard. Without a title here, the one of the page list is used (hub/registry.ts). */
export const SPACE_PAGES: Record<string, { film: string; at: Moment[]; title?: L3; act: L3 }> = {
  "journey": { film: "f-journey", at: ["noon"], act: L("Savoir par quel papier commencer", "Know which paper comes first", "اعرف بأي وثيقة تبدأ") },
  "logement": { film: "logement", at: ["noon"], act: L("Comparer les solutions pour te loger", "Compare your housing options", "قارن حلول السكن") },
  "budget": { film: "argent", at: ["noon"], act: L("Voir ce qu'il te reste ce mois-ci", "See what is left this month", "اعرف ما تبقّى لك هذا الشهر") },
  "revisions": { film: "f-revisions", at: ["evening"], act: L("Préparer ta séance de ce soir", "Plan tonight's session", "حضّر حصة هذا المساء") },
  "calendar": { film: "f-calendar", at: ["morning"], act: L("Voir tes prochaines dates", "See your next dates", "اطّلع على مواعيدك القادمة") },
  "rafiq": { film: "f-home", at: ["evening"], act: L("Trouver quelqu'un qui connaît déjà", "Find someone who knows the way", "اعثر على من يعرف الطريق") },
  "activities": { film: "f-activities", at: ["evening"], act: L("Sortir avec d'autres étudiants", "Go out with other students", "اخرج مع طلبة آخرين") },
  "evenements": { film: "f-evenements", at: ["evening"], title: L("Culture et événements", "Culture and events", "الثقافة والفعاليات"), act: L("Choisir une sortie", "Pick something to go to", "اختر فعالية") },
  "transport": { film: "f-ou-aller", at: ["morning"], act: L("Préparer ton trajet du matin", "Plan your morning trip", "حضّر طريق الصباح") },
  "map": { film: "f-orientation", at: ["morning","noon"], act: L("Trouver les lieux utiles", "Find useful places", "اعثر على الأماكن المفيدة") },
  "offres": { film: "offres", at: ["noon"], act: L("Payer moins avec ta carte", "Pay less with your card", "ادفع أقل ببطاقتك") },
  "communiquer": { film: "communiquer", at: ["evening"], act: L("Appeler tes proches sans te ruiner", "Call home without overspending", "اتصل بأهلك بأقل تكلفة") },
  "traducteur": { film: "f-traducteur", at: ["morning","noon"], act: L("Te faire comprendre", "Make yourself understood", "اجعل الآخرين يفهمونك") },
  "manger": { film: "manger", at: ["noon","evening"], act: L("Bien manger sans trop dépenser", "Eat well for less", "كُل جيداً بسعر معقول") },
  "messages": { film: "f-messages", at: ["evening"], act: L("Lire et répondre", "Read and reply", "اقرأ وأجب") },
  "benevolat": { film: "f-benevolat", at: ["evening"], act: L("Choisir où donner ton temps", "Choose where to give your time", "اختر أين تمنح وقتك") },
  "emploi": { film: "f-emplois", at: ["noon","evening"], title: L("Offres d'emploi", "Jobs", "عروض العمل"), act: L("Chercher un travail après les cours", "Look for work after class", "ابحث عن عمل بعد الدروس") },
  "clubs": { film: "f-clubs", at: ["evening"], act: L("Rejoindre un groupe", "Join a group", "انضم إلى مجموعة") },
  "sante": { film: "care-t", at: [], act: L("Pharmacie, hôpital, urgences", "Pharmacy, hospital, emergencies", "صيدلية، مستشفى، طوارئ") },
};

/** One day, five moments. "give" takes the place of "worry" for someone who comes to help. */
export const QUESTIONS: Question[] = [
  { id: "who", hour: "06:30", film: "f-orientation", ask: L("Où en es‑tu ?", "Where are you now?", "أين أنت الآن؟"), options: [
    { id: "new", film: "f-orientation", label: L("Je commence l'université", "I'm starting university", "أبدأ الجامعة"), said: L("je commence l'université", "I'm starting university", "أبدأ الجامعة"), pages: ["journey","calendar"] },
    { id: "abroad", film: "f-rafiq", label: L("Je viens d'un autre pays", "I come from another country", "أنا من بلد آخر"), said: L("je viens d'un autre pays", "I come from another country", "أنا من بلد آخر"), pages: ["traducteur","journey","rafiq"] },
    { id: "here", film: "f-etape", label: L("J'étudie déjà ici", "I already study here", "أدرس هنا بالفعل"), said: L("j'étudie déjà ici", "I already study here", "أدرس هنا بالفعل"), pages: ["calendar","revisions"] },
    { id: "helper", film: "f-home", label: L("Je viens aider", "I'm here to help", "جئت لأساعد"), said: L("je viens aider", "I'm here to help", "جئت لأساعد"), pages: ["messages","rafiq"] },
  ] },
  { id: "city", hour: "08:00", film: "f-ou-aller", ask: L("Dans quelle ville ?", "In which city?", "في أي مدينة؟"), hint: L("Ta carte et tes trajets s'ouvriront là.", "Your map and trips will open there.", "ستفتح خريطتك وتنقلاتك هناك."), options: [] },
  { id: "worry", hour: "12:30", film: "f-etape", many: 3, ask: L("Qu'est-ce qui te pèse le plus ?", "What weighs on you most?", "ما الذي يشغل بالك أكثر؟"), hint: L("Jusqu'à 3. La première compte le plus.", "Up to 3. The first counts most.", "حتى 3 اختيارات. الأول هو الأهم."), options: [
    { id: "papers", film: "f-journey", label: L("Les papiers", "Paperwork", "الوثائق"), pages: ["journey","calendar"] },
    { id: "housing", film: "logement", label: L("Le logement", "Housing", "السكن"), pages: ["logement","map"] },
    { id: "money", film: "argent", label: L("L'argent", "Money", "المال"), pages: ["budget","offres"] },
    { id: "courses", film: "f-revisions", label: L("Les cours", "My courses", "الدروس"), pages: ["revisions","calendar"] },
    { id: "alone", film: "f-evenements", label: L("Connaître du monde", "Meeting people", "التعرّف على الناس"), pages: ["rafiq","activities"] },
    { id: "moving", film: "f-ou-aller", label: L("Les trajets", "Getting around", "التنقّل"), pages: ["transport","map"] },
  ] },
  { id: "give", hour: "12:30", film: "f-home", many: 3, ask: L("Qu'aimerais-tu donner ?", "What would you like to give?", "ماذا تودّ أن تقدّم؟"), hint: L("Jusqu'à 3. La première compte le plus.", "Up to 3. The first counts most.", "حتى 3 اختيارات. الأول هو الأهم."), options: [
    { id: "welcome", film: "f-rafiq", label: L("Accueillir un nouveau", "Welcome a newcomer", "استقبال طالب جديد"), pages: ["rafiq","messages"] },
    { id: "lang", film: "f-echange-langues", label: L("Ma langue", "My language", "لغتي"), pages: ["activities", "rafiq"] },
    { id: "town", film: "f-activities", label: L("Ma ville", "My city", "مدينتي"), pages: ["rafiq", "map"] },
    { id: "time", film: "f-benevolat", label: L("Un peu de temps", "A little time", "بعض الوقت"), pages: ["benevolat","clubs"] },
  ] },
  { id: "evening", hour: "19:00", film: "f-services", ask: L("Et ton soir idéal ?", "And your ideal evening?", "وكيف هي أمسيتك المثالية؟"), options: [
    { id: "revise", film: "f-revisions", label: L("Réviser au calme", "Revise quietly", "المراجعة بهدوء"), said: L("réviser au calme", "revise quietly", "المراجعة بهدوء"), pages: ["revisions"] },
    { id: "out", film: "f-evenements", label: L("Sortir", "Go out", "الخروج"), said: L("sortir", "go out", "الخروج"), pages: ["evenements","activities"] },
    { id: "earn", film: "f-emplois", label: L("Gagner un peu d'argent", "Earn a little money", "كسب بعض المال"), said: L("gagner un peu d'argent", "earn a little money", "كسب بعض المال"), pages: ["emploi","offres"] },
    { id: "family", film: "communiquer", label: L("Appeler mes proches", "Call my family", "الاتصال بأهلي"), said: L("appeler mes proches", "call my family", "الاتصال بأهلي"), pages: ["communiquer"] },
  ] },
  { id: "pace", hour: "22:00", film: "f-guides", ask: L("Comment veux‑tu avancer ?", "How do you want to move forward?", "كيف تريد أن تتقدّم؟"), options: [
    { id: "one", label: L("Une chose à la fois", "One thing at a time", "خطوة واحدة في كل مرة"), said: L("une chose à la fois", "one thing at a time", "خطوة واحدة في كل مرة"), pages: [] },
    { id: "all", label: L("Tout sous la main", "Everything at hand", "كل شيء في متناولي"), said: L("tout sous la main", "everything at hand", "كل شيء أمامي"), pages: [] },
  ] },
];

/** Height of the faces in each picture (%), so that no head is cut in a wide tile. */
export const FACE: Record<string, number> = {"f-revisions":45,"f-etape":32,"logement":8,"argent":14,"manger":22,"f-home":30,"f-rafiq":46,"f-calendar":22,"f-journey":22,"f-ou-aller":12,"f-messages":52,"communiquer":62,"f-evenements":62,"f-emplois":24,"f-activities":42,"f-traducteur":36,"f-echange-langues":30,"f-ateliers":24,"f-benevolat":24,"offres":24,"f-orientation":14,"f-clubs":30,"care-t":12};
export const faceOf = (film: string) => FACE[film] ?? 18;

export const UI = {
  open: L("Raconte‑moi\nta journée.", "Tell me about\nyour day.", "احكِ لي\nعن يومك."),
  openSub: L("Cinq réponses, et ton espace se construit devant toi.", "Five answers, and your space builds itself in front of you.", "خمس إجابات، ويُبنى فضاؤك أمام عينيك."),
  back: L("Retour", "Back", "رجوع"),
  skip: L("Passer", "Skip", "تخطٍّ"),
  next: L("Continuer", "Continue", "متابعة"),
  otherCity: L("Une autre ville", "Another city", "مدينة أخرى"),
  tray: L("Ton espace", "Your space", "فضاؤك"),
  trayEmpty: L("Il se remplit avec tes réponses.", "It fills up with your answers.", "يمتلئ بإجاباتك."),
  added: L("J'ajoute {x}.", "I'm adding {x}.", "أضيف {x}."),
  ready: L("Ton espace est prêt.", "Your space is ready.", "فضاؤك جاهز."),
  first: L("À faire d'abord", "Do this first", "ابدأ بهذا"),
  then: L("Ensuite", "Then", "بعد ذلك"),
  openPage: L("Ouvrir", "Open", "افتح"),
  whyHere: L("Pourquoi c'est ici", "Why it is here", "لماذا هو هنا"),
  more: L("Tout afficher", "Show everything", "عرض الكل"),
  less: L("Afficher moins", "Show less", "عرض أقل"),
  add: L("Ajouter une page", "Add a page", "إضافة صفحة"),
  pin: L("Garder en premier", "Keep first", "إبقاء في الأول"),
  unpin: L("Ne plus garder en premier", "Stop keeping first", "إلغاء التثبيت"),
  out: L("Enlever de mon espace", "Remove from my space", "إزالة من فضائي"),
  outDone: L("{x} est enlevé.", "{x} is removed.", "أُزيل {x}."),
  undo: L("Annuler", "Undo", "تراجع"),
  close: L("Fermer", "Close", "إغلاق"),
  understood: L("Ce que j'ai compris", "What I understood", "ما فهمته"),
  fix: L("Touche un mot pour le corriger.", "Tap a word to correct it.", "المس كلمة لتصحيحها."),
  morning: L("Matin", "Morning", "صباحاً"),
  noon: L("Journée", "Daytime", "نهاراً"),
  evening: L("Soir", "Evening", "مساءً"),
  when: L("Ton espace change avec l'heure", "Your space changes with the hour", "يتغيّر فضاؤك مع الوقت"),
  start: L("Commencer", "Start", "ابدأ"),
  skipAll: L("Entrer sans répondre", "Enter without answering", "الدخول دون إجابة"),
  login: L("J'ai déjà un compte", "I already have an account", "لدي حساب"),
  create: L("Créer mon compte", "Create my account", "إنشاء حسابي"),
  private: L("Aucune réponse n'est envoyée. À la fin, tu décides de les garder ou non.", "No answer is sent. At the end, you decide whether to keep them.", "لا تُرسل أي إجابة. في النهاية تقرر أنت إن كنت تريد حفظها."),
  order: L("Organiser", "Arrange", "تنظيم"),
  done: L("Terminé", "Done", "تم"),
  talk: L("Parler à quelqu'un", "Talk to someone", "تحدّث مع شخص"),
  build: L("Construire mon espace", "Build my space", "ابنِ فضائي"),
  buildWhy: L("Cinq questions, et cette page s'adapte à toi.", "Five questions, and this page fits you.", "خمسة أسئلة، وتتكيّف هذه الصفحة معك."),
};

export const WHY = {
  who: L("Tu m'as dit : {x}.", "You told me: {x}.", "قلت لي: {x}."),
  city: L("Tu étudies à {x}.", "You study in {x}.", "تدرس في {x}."),
  worry: L("Ce qui te pèse : {x}.", "What weighs on you: {x}.", "ما يشغل بالك: {x}."),
  worry0: L("Ce qui te pèse le plus : {x}.", "What weighs on you most: {x}.", "أكثر ما يشغل بالك: {x}."),
  give: L("Tu aimerais donner : {x}.", "You would like to give: {x}.", "تودّ أن تقدّم: {x}."),
  evening: L("Ton soir idéal : {x}.", "Your ideal evening: {x}.", "أمسيتك المثالية: {x}."),
  mine: L("Tu l'as ajoutée toi-même.", "You added it yourself.", "أضفتها بنفسك."),
  fill: L("Simple suggestion, utile à beaucoup d'étudiants.", "Just a suggestion, useful to many students.", "مجرّد اقتراح، مفيد لكثير من الطلبة."),
  now: L("C'est utile à ce moment de la journée.", "It is useful at this time of day.", "مفيدة في هذا الوقت من اليوم."),
  pinned: L("Tu l'as gardée en premier.", "You kept it first.", "اخترت إبقاءها في الأول."),
};

/** The summary: each {step} becomes words to touch. */
export const SAYS = {
  student: L("{who}. J'étudie à {city}. Ce qui me pèse : {worry}. Le soir, j'aime {evening}. Montre‑moi {pace}.", "{who}. I study in {city}. What weighs on me: {worry}. In the evening I like to {evening}. Show me {pace}.", "{who}. أدرس في {city}. ما يشغل بالي: {worry}. في المساء أحب {evening}. أرني {pace}."),
  helper: L("{who}. Je suis à {city}. J'aimerais donner : {give}. Le soir, j'aime {evening}. Montre‑moi {pace}.", "{who}. I'm in {city}. I'd like to give: {give}. In the evening I like to {evening}. Show me {pace}.", "{who}. أنا في {city}. أودّ أن أقدّم: {give}. في المساء أحب {evening}. أرني {pace}."),
};
export const BLANK = L("à préciser", "to fill in", "للتحديد");
