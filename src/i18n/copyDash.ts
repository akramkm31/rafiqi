import type { Lang } from "@/lib/types";

/**
 * Page 02 content. French is the source; EN/AR mirror the same keys.
 * IMPORTANT: the journey steps are GENERAL guidance, not official procedures. Every step carries
 * the "verify with your university" disclaimer. Replace with each university's verified data
 * once partner universities are onboarded.
 */
const fr = {
  "nav.home": "Accueil",
  "nav.journey": "Parcours",
  "nav.rafiq": "Mon rafiq",
  "nav.safe": "Confidentiel",
  "nav.profile": "Profil",
  "nav.main": "Navigation principale",
  "top.lang": "Langue",
  "top.a11y": "Accessibilité",

  "h.hello": "Salut {name}",
  "h.helloNoName": "Salut",
  "h.sub": "Tes premières semaines à {city}, une étape à la fois.",
  "h.subNoCity": "Tes premières semaines, une étape à la fois.",
  "h.progress": "{done} sur {total} étapes faites",
  "h.decide": "C'est toi qui décides de la suite.",

  "n.title": "Ton prochain pas",
  "n.prio": "Prioritaire pour toi",
  "n.week": "Semaine {n}",
  "n.week3": "Semaines 3 et 4",
  "n.how": "Comment faire",
  "n.done": "C'est fait",
  "n.later": "Plus tard",
  "n.undo": "Pas encore fait",
  "n.allDone": "Bravo, tu as fait le tour des premières étapes.",
  "n.allDoneSub": "Reviens quand tu veux : ton parcours reste là, et ton rafiq aussi.",
  "n.see": "Voir tout le parcours",

  "j.title": "Ton parcours des premières semaines",
  "j.intro": "Des repères généraux, dans l'ordre où ils servent le plus. Les règles exactes dépendent de ton université : vérifie toujours auprès du service concerné.",
  "j.all": "Tout",
  "j.todo": "À faire",
  "j.doneF": "Fait",
  "j.empty": "Rien à afficher ici.",
  "j.filter": "Filtrer les étapes",
  "j.verify": "Vérifie auprès de ton université : les documents et les dates changent.",
  "j.mark": "Marquer comme fait",

  "r.title": "Ton rafiq",
  "r.soonTitle": "Le jumelage ouvre bientôt",
  "r.soonText": "My Rafiqi te jumellera avec un étudiant plus ancien pour un échange réciproque. Ce service n'est pas encore ouvert dans ton université. Rien n'est envoyé : voici ce que nous utiliserons.",
  "r.exchange": "Votre échange",
  "r.youGet": "Tu cherches",
  "r.youGive": "Tu offres",
  "r.noneYet": "Pas encore précisé",
  "r.edit": "Modifier avec l'assistant",
  "r.how": "Comment ça marche",
  "r.s1t": "On te propose un rafiq",
  "r.s1d": "Un étudiant plus ancien dont ce que tu cherches correspond à ce qu'il sait.",
  "r.s2t": "Vous échangez",
  "r.s2d": "Darija et ville contre anglais, expérience contre amitié : chacun donne et reçoit.",
  "r.s3t": "Tu décides",
  "r.s3d": "Tu peux accepter, changer de rafiq ou arrêter à tout moment.",
  "r.shareTitle": "Ce que ton rafiq verra",
  "r.shareSub": "Rien n'est partagé tant que le jumelage n'est pas ouvert. Tu règles déjà ce que tu autoriseras.",
  "r.shareName": "Mon prénom",
  "r.sharePlace": "Ma ville et mon université",
  "r.shareField": "Ma filière",
  "r.shareNeeds": "Mes besoins d'adaptation",
  "r.shareNeedsNote": "Reste privé tant que tu ne l'actives pas toi-même.",
  "r.avail": "Aucun rafiq n'est disponible pour l'instant.",

  "s.title": "Un espace pour parler",
  "s.text": "Discrimination, harcèlement ou simple malaise : un espace confidentiel, sans compte, où rien n'est envoyé sans ton accord.",
  "s.open": "Ouvrir l'espace confidentiel",

  "d.title": "Un mot de darija",
  "d.sub": "Un nouveau mot chaque jour.",
  "d.next": "Autre mot",
  "d.meaning": "Ça veut dire",

  "p.title": "Ton profil",
  "p.sub": "Tout ce que My Rafiqi sait de toi. Tu peux le modifier ou le supprimer à tout moment.",
  "p.consentOn": "Tu as accepté que My Rafiqi garde ces informations sur cet appareil.",
  "p.consentOff": "Tu n'as pas accepté l'enregistrement : tes réponses disparaissent quand tu fermes l'onglet.",
  "p.where": "Ton profil reste sur cet appareil. Les messages d'aide et les signalements que tu envoies sont gardés sur le serveur de My Rafiqi.",
  "p.edit": "Modifier avec l'assistant",
  "p.export": "Exporter mes données",
  "p.delete": "Supprimer mes données",
  "p.deleteConfirm": "Supprimer définitivement mes données ?",
  "p.deleteText": "Ton profil, ton parcours et tes réglages seront effacés de cet appareil, ainsi que l'accès à tes demandes envoyées. Tes demandes d'amitié publiées seront retirées du site. Tes messages d'aide et tes réponses aux demandes des autres restent sur le serveur : pour les effacer, écris d'abord à l'équipe. Cette action est définitive.",
  "p.deleteYes": "Oui, tout supprimer",
  "p.cancel": "Annuler",
  "p.data": "Tes données",

  "x.noProfile": "Fais d'abord connaissance avec l'assistant.",
  "x.noProfileText": "Ton espace se prépare à partir de tes réponses. Ça prend deux minutes.",
  "x.start": "Parler à l'assistant",
  "x.rafiqSoon": "Le dashboard rafiq arrive bientôt.",
  "x.rafiqText": "Tu as choisi d'être rafiq. Cet espace sera la prochaine page. En attendant, voici ton profil.",
  "x.explorer": "Tu visites sans compte.",
  "x.explorerText": "Fais connaissance avec l'assistant pour obtenir un espace adapté, ou continue à regarder.",
  "x.back": "Retour à l'assistant",
} as const;

export type DKey = keyof typeof fr;
type Dict = Record<DKey, string>;

const en: Dict = {
  "nav.home": "Home", "nav.journey": "Journey", "nav.rafiq": "My rafiq", "nav.safe": "Confidential", "nav.profile": "Profile",
  "nav.main": "Main navigation", "top.lang": "Language", "top.a11y": "Accessibility",

  "h.hello": "Hi {name}", "h.helloNoName": "Hi",
  "h.sub": "Your first weeks in {city}, one step at a time.", "h.subNoCity": "Your first weeks, one step at a time.",
  "h.progress": "{done} of {total} steps done", "h.decide": "You decide what happens next.",

  "n.title": "Your next step", "n.prio": "A priority for you", "n.week": "Week {n}", "n.week3": "Weeks 3 and 4",
  "n.how": "How to do it", "n.done": "Done", "n.later": "Later", "n.undo": "Not done yet",
  "n.allDone": "Well done, you've gone through the first steps.",
  "n.allDoneSub": "Come back whenever you like: your journey stays here, and so does your rafiq.",
  "n.see": "See the whole journey",

  "j.title": "Your first weeks, step by step",
  "j.intro": "General landmarks, in the order they help most. Exact rules depend on your university: always check with the relevant office.",
  "j.all": "All", "j.todo": "To do", "j.doneF": "Done", "j.empty": "Nothing to show here.", "j.filter": "Filter steps",
  "j.verify": "Check with your university: documents and dates change.", "j.mark": "Mark as done",

  "r.title": "Your rafiq",
  "r.soonTitle": "Matching opens soon",
  "r.soonText": "My Rafiqi will match you with a more experienced student for a two-way exchange. This service isn't open at your university yet. Nothing is sent: here is what we will use.",
  "r.exchange": "Your exchange", "r.youGet": "You're looking for", "r.youGive": "You offer", "r.noneYet": "Not specified yet",
  "r.edit": "Edit with the assistant", "r.how": "How it works",
  "r.s1t": "We suggest a rafiq", "r.s1d": "A more experienced student whose skills match what you're looking for.",
  "r.s2t": "You exchange", "r.s2d": "Darija and the city for English, experience for friendship: everyone gives and receives.",
  "r.s3t": "You decide", "r.s3d": "You can accept, switch rafiq or stop at any time.",
  "r.shareTitle": "What your rafiq will see", "r.shareSub": "Nothing is shared until matching opens. You already set what you'll allow.",
  "r.shareName": "My first name", "r.sharePlace": "My city and university", "r.shareField": "My field of study",
  "r.shareNeeds": "My adaptation needs", "r.shareNeedsNote": "Stays private unless you turn it on yourself.",
  "r.avail": "No rafiq is available yet.",

  "s.title": "A space to talk", "s.text": "Discrimination, harassment or just feeling uneasy: a confidential space, no account, nothing sent without your consent.",
  "s.open": "Open the confidential space",

  "d.title": "A word of darija", "d.sub": "A new word every day.", "d.next": "Another word", "d.meaning": "It means",

  "p.title": "Your profile", "p.sub": "Everything My Rafiqi knows about you. You can edit or delete it at any time.",
  "p.consentOn": "You agreed that My Rafiqi keeps this information on this device.",
  "p.consentOff": "You didn't agree to saving: your answers disappear when you close the tab.",
  "p.where": "Your profile stays on this device. Help messages and reports you send are kept on My Rafiqi's server.",
  "p.edit": "Edit with the assistant", "p.export": "Export my data", "p.delete": "Delete my data",
  "p.deleteConfirm": "Delete my data permanently?",
  "p.deleteText": "Your profile, journey and settings will be erased from this device, along with access to the requests you sent. Your published friendship requests will be taken off the site. Your help messages and your replies to other people's requests stay on the server: to erase them, write to the team first. This can't be undone.",
  "p.deleteYes": "Yes, delete everything", "p.cancel": "Cancel", "p.data": "Your data",

  "x.noProfile": "Get to know the assistant first.", "x.noProfileText": "Your space is built from your answers. It takes two minutes.",
  "x.start": "Talk to the assistant", "x.rafiqSoon": "The rafiq dashboard is coming soon.",
  "x.rafiqText": "You chose to be a rafiq. That space is the next page. Meanwhile, here's your profile.",
  "x.explorer": "You're visiting without an account.",
  "x.explorerText": "Talk to the assistant to get a tailored space, or keep looking around.",
  "x.back": "Back to the assistant",
};

const ar: Dict = {
  "nav.home": "الرئيسية", "nav.journey": "المسار", "nav.rafiq": "رفيقي", "nav.safe": "سرّي", "nav.profile": "الملف",
  "nav.main": "التنقل الرئيسي", "top.lang": "اللغة", "top.a11y": "إمكانية الوصول",

  "h.hello": "أهلاً {name}", "h.helloNoName": "أهلاً",
  "h.sub": "أسابيعك الأولى في {city}، خطوة بخطوة.", "h.subNoCity": "أسابيعك الأولى، خطوة بخطوة.",
  "h.progress": "{done} من {total} خطوات منجزة", "h.decide": "أنت من يقرر الخطوة التالية.",

  "n.title": "خطوتك التالية", "n.prio": "أولوية بالنسبة لك", "n.week": "الأسبوع {n}", "n.week3": "الأسبوعان 3 و4",
  "n.how": "كيف تفعل ذلك", "n.done": "تم", "n.later": "لاحقاً", "n.undo": "لم يتم بعد",
  "n.allDone": "أحسنت، أنهيت الخطوات الأولى.", "n.allDoneSub": "عد متى شئت: مسارك باقٍ هنا، ورفيقك كذلك.",
  "n.see": "عرض المسار كاملاً",

  "j.title": "أسابيعك الأولى، خطوة بخطوة",
  "j.intro": "معالم عامة، مرتبة حسب فائدتها. القواعد الدقيقة تختلف من جامعة لأخرى: تحقق دائماً من المصلحة المعنية.",
  "j.all": "الكل", "j.todo": "للإنجاز", "j.doneF": "منجز", "j.empty": "لا شيء لعرضه هنا.", "j.filter": "تصفية الخطوات",
  "j.verify": "تحقق من جامعتك: الوثائق والمواعيد تتغير.", "j.mark": "وضع علامة «تم»",

  "r.title": "رفيقك",
  "r.soonTitle": "التوأمة تنطلق قريباً",
  "r.soonText": "ستربطك رفيقي بطالب أقدم منك لتبادل متكافئ. هذه الخدمة غير مفتوحة بعد في جامعتك. لم يُرسَل شيء: هذا ما سنعتمد عليه.",
  "r.exchange": "تبادلكما", "r.youGet": "ما تبحث عنه", "r.youGive": "ما تقدّمه", "r.noneYet": "لم يُحدَّد بعد",
  "r.edit": "التعديل مع المساعد", "r.how": "كيف يعمل",
  "r.s1t": "نقترح عليك رفيقاً", "r.s1d": "طالب أقدم تتوافق خبرته مع ما تبحث عنه.",
  "r.s2t": "تتبادلان", "r.s2d": "الدارجة والمدينة مقابل الإنجليزية، والخبرة مقابل الصداقة: كلٌّ يعطي ويأخذ.",
  "r.s3t": "أنت تقرر", "r.s3d": "يمكنك القبول أو تغيير الرفيق أو التوقف في أي وقت.",
  "r.shareTitle": "ما سيراه رفيقك", "r.shareSub": "لا يُشارَك شيء قبل فتح التوأمة. حدّد منذ الآن ما تسمح به.",
  "r.shareName": "اسمي الأول", "r.sharePlace": "مدينتي وجامعتي", "r.shareField": "تخصصي",
  "r.shareNeeds": "احتياجاتي للتهيئة", "r.shareNeedsNote": "يبقى خاصاً ما لم تفعّله بنفسك.",
  "r.avail": "لا يوجد رفيق متاح حالياً.",

  "s.title": "فضاء للحديث", "s.text": "تمييز أو مضايقة أو مجرد شعور بالضيق: فضاء سرّي دون حساب، ولا يُرسَل شيء دون موافقتك.",
  "s.open": "افتح الفضاء السرّي",

  "d.title": "كلمة من الدارجة", "d.sub": "كلمة جديدة كل يوم.", "d.next": "كلمة أخرى", "d.meaning": "معناها",

  "p.title": "ملفك", "p.sub": "كل ما تعرفه رفيقي عنك. يمكنك تعديله أو حذفه في أي وقت.",
  "p.consentOn": "وافقت على أن تحتفظ رفيقي بهذه المعلومات على هذا الجهاز.",
  "p.consentOff": "لم توافق على الحفظ: تختفي إجاباتك عند إغلاق التبويب.",
  "p.where": "يبقى ملفك على هذا الجهاز. أما رسائل المساعدة والبلاغات التي ترسلها فتُحفظ على خادم رفيقي.",
  "p.edit": "التعديل مع المساعد", "p.export": "تصدير بياناتي", "p.delete": "حذف بياناتي",
  "p.deleteConfirm": "حذف بياناتي نهائياً؟",
  "p.deleteText": "سيتم مسح ملفك ومسارك وإعداداتك من هذا الجهاز، ومعها الوصول إلى طلباتك المرسلة. ستُسحب طلبات الصداقة المنشورة من الموقع. تبقى رسائل المساعدة وردودك على طلبات الآخرين على الخادم: لمسحها راسل الفريق أولاً. لا يمكن التراجع.",
  "p.deleteYes": "نعم، احذف كل شيء", "p.cancel": "إلغاء", "p.data": "بياناتك",

  "x.noProfile": "تعرّف أولاً على المساعد.", "x.noProfileText": "يُبنى فضاؤك من إجاباتك. يستغرق ذلك دقيقتين.",
  "x.start": "تحدّث إلى المساعد", "x.rafiqSoon": "لوحة الرفيق قادمة قريباً.",
  "x.rafiqText": "اخترت أن تكون رفيقاً. هذا الفضاء هو الصفحة التالية. في الأثناء، هذا ملفك.",
  "x.explorer": "أنت تزور الموقع دون حساب.", "x.explorerText": "تحدّث إلى المساعد للحصول على فضاء مخصّص، أو واصل التصفح.",
  "x.back": "العودة إلى المساعد",
};

const DICTS: Record<Lang, Dict> = { fr: fr as Dict, en, ar };

export function td(lang: Lang, key: DKey, vars?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? DICTS.fr[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/* ───────────────────────── Journey ───────────────────────── */

export interface JourneyStep {
  id: string;
  week: 1 | 2 | 3;
  foreignOnly?: boolean;
  /** Seeking ids (from the assistant) that make this step a priority for the person. */
  boost: string[];
  c: Record<Lang, { title: string; why: string; how: string[] }>;
}

export const JOURNEY: JourneyStep[] = [
  {
    id: "enroll", week: 1, boost: ["admin"],
    c: {
      fr: { title: "Confirmer ton inscription administrative", why: "Sans elle, pas de carte d'étudiant, de bourse ni d'hébergement.",
        how: ["Rassemble tes documents d'inscription : pièce d'identité, diplôme ou relevé du bac, photos.", "Va au service de la scolarité de ta faculté, aux horaires affichés.", "Garde le justificatif d'inscription : on te le demandera partout."] },
      en: { title: "Confirm your administrative enrolment", why: "Without it, no student card, scholarship or housing.",
        how: ["Gather your enrolment documents: ID, diploma or baccalaureate transcript, photos.", "Go to your faculty's registrar office during posted hours.", "Keep the proof of enrolment: you'll be asked for it everywhere."] },
      ar: { title: "تأكيد تسجيلك الإداري", why: "بدونه لا بطاقة طالب ولا منحة ولا إقامة.",
        how: ["اجمع وثائق التسجيل: بطاقة الهوية، الشهادة أو كشف البكالوريا، صور.", "توجّه إلى مصلحة التمدرس بكليتك في أوقات العمل المعلَنة.", "احتفظ بشهادة التسجيل: ستُطلب منك في كل مكان."] },
    },
  },
  {
    id: "card", week: 1, boost: ["admin"],
    c: {
      fr: { title: "Récupérer ta carte d'étudiant", why: "Elle ouvre l'accès à la bibliothèque, au restaurant et aux services.",
        how: ["Demande à la scolarité quand elle sera prête.", "Vérifie que ton nom et ta filière sont corrects.", "Prends-la en photo, au cas où tu la perdrais."] },
      en: { title: "Collect your student card", why: "It opens the library, the canteen and other services.",
        how: ["Ask the registrar when it will be ready.", "Check that your name and field are correct.", "Take a photo of it in case you lose it."] },
      ar: { title: "استلام بطاقة الطالب", why: "تفتح لك المكتبة والمطعم وخدمات أخرى.",
        how: ["اسأل مصلحة التمدرس متى تكون جاهزة.", "تأكد من صحة اسمك وتخصصك.", "صوّرها تحسّباً لضياعها."] },
    },
  },
  {
    id: "faculty", week: 1, boost: ["city", "study"],
    c: {
      fr: { title: "Repérer ta faculté, ton emploi du temps et la bibliothèque", why: "Arriver à l'heure, au bon endroit, enlève beaucoup de stress.",
        how: ["Trouve ton emploi du temps, affiché ou en ligne.", "Fais le trajet une fois avant ton premier cours.", "Repère la bibliothèque et les salles de travail."] },
      en: { title: "Find your faculty, timetable and library", why: "Arriving on time, in the right place, removes a lot of stress.",
        how: ["Find your timetable, posted or online.", "Do the trip once before your first class.", "Locate the library and study rooms."] },
      ar: { title: "التعرّف على كليتك وجدول حصصك والمكتبة", why: "الوصول في الوقت المناسب وإلى المكان الصحيح يخفف كثيراً من التوتر.",
        how: ["اعثر على جدول حصصك، معلَّقاً أو على الإنترنت.", "جرّب الطريق مرة قبل أول حصة.", "حدّد مكان المكتبة وقاعات العمل."] },
    },
  },
  {
    id: "housing", week: 1, boost: ["housing"],
    c: {
      fr: { title: "Régler ton hébergement", why: "Résidence universitaire ou logement privé : mieux vaut s'y prendre tôt.",
        how: ["Renseigne-toi sur la résidence et les œuvres universitaires de ta ville : conditions, documents, délais.", "Si tu cherches un logement privé, visite toujours avant de verser de l'argent.", "Demande des pistes à ton rafiq ou à d'autres étudiants."] },
      en: { title: "Sort out your housing", why: "University residence or private housing: better to start early.",
        how: ["Ask the residence and university welfare office in your city about conditions, documents and deadlines.", "For private housing, always visit before paying anything.", "Ask your rafiq or other students for leads."] },
      ar: { title: "ترتيب سكنك", why: "إقامة جامعية أو سكن خاص: الأفضل أن تبدأ مبكراً.",
        how: ["استفسر عن الإقامة الجامعية والخدمات الجامعية في مدينتك: الشروط والوثائق والآجال.", "إن بحثت عن سكن خاص فعاين المكان دائماً قبل دفع أي مبلغ.", "اطلب نصائح من رفيقك أو من طلبة آخرين."] },
    },
  },
  {
    id: "residence", week: 1, foreignOnly: true, boost: ["admin"],
    c: {
      fr: { title: "Régulariser ton séjour", why: "Ton statut d'étudiant étranger demande des papiers en règle.",
        how: ["Demande au bureau des étudiants étrangers de ton université quels documents sont exigés.", "Prends rendez-vous auprès de l'administration qu'il t'indique.", "Garde des copies de tout : passeport, visa, inscription."] },
      en: { title: "Sort out your residence status", why: "As an international student, your papers need to be in order.",
        how: ["Ask your university's international students' office which documents are required.", "Book an appointment with the administration they point you to.", "Keep copies of everything: passport, visa, enrolment."] },
      ar: { title: "تسوية وضعية إقامتك", why: "بصفتك طالباً أجنبياً، يجب أن تكون أوراقك سليمة.",
        how: ["اسأل مكتب الطلبة الأجانب بجامعتك عن الوثائق المطلوبة.", "احجز موعداً لدى الإدارة التي يدلّك عليها.", "احتفظ بنسخ من كل شيء: جواز السفر، التأشيرة، التسجيل."] },
    },
  },
  {
    id: "bank", week: 2, foreignOnly: true, boost: ["admin"],
    c: {
      fr: { title: "Ouvrir un compte bancaire et une ligne mobile", why: "Pour payer, recevoir de l'argent et rester joignable.",
        how: ["Demande à ton rafiq quelles banques et quels opérateurs les étudiants utilisent.", "Renseigne-toi sur les documents exigés avant de t'y rendre.", "Évite de verser de l'argent à quelqu'un qui promet de « tout arranger »."] },
      en: { title: "Open a bank account and get a mobile line", why: "To pay, receive money and stay reachable.",
        how: ["Ask your rafiq which banks and operators students use.", "Check the required documents before going.", "Don't pay anyone who promises to “sort everything out”."] },
      ar: { title: "فتح حساب بنكي وخط هاتف", why: "للدفع واستلام المال وللبقاء على اتصال.",
        how: ["اسأل رفيقك عن البنوك والمتعاملين الذين يستعملهم الطلبة.", "استفسر عن الوثائق المطلوبة قبل التوجه.", "لا تدفع مالاً لأي شخص يعدك بـ«ترتيب كل شيء»."] },
    },
  },
  {
    id: "scholarship", week: 2, boost: ["admin"],
    c: {
      fr: { title: "Savoir si tu peux avoir une bourse", why: "Une aide peut exister, mais les dates limites passent vite.",
        how: ["Demande à la scolarité ou aux œuvres universitaires les conditions et les dates limites.", "Note les documents à fournir et où les déposer.", "Pose la question à ton rafiq : qui a déjà fait la démarche ?"] },
      en: { title: "Find out whether you can get a scholarship", why: "Help may exist, but deadlines pass quickly.",
        how: ["Ask the registrar or the university welfare office about conditions and deadlines.", "Note the documents to provide and where to submit them.", "Ask your rafiq: who has already done this?"] },
      ar: { title: "معرفة إن كان بإمكانك الحصول على منحة", why: "قد تتوفر مساعدة، لكن الآجال تمرّ بسرعة.",
        how: ["اسأل مصلحة التمدرس أو الخدمات الجامعية عن الشروط والآجال.", "دوّن الوثائق المطلوبة ومكان إيداعها.", "اسأل رفيقك: من أنجز هذا الإجراء من قبل؟"] },
    },
  },
  {
    id: "health", week: 2, boost: [],
    c: {
      fr: { title: "Savoir où te soigner", why: "Mieux vaut le savoir avant d'en avoir besoin.",
        how: ["Demande si ton université a un service de médecine préventive.", "Repère l'hôpital ou la polyclinique la plus proche de ton logement.", "Note les contacts utiles dans ton téléphone."] },
      en: { title: "Know where to get care", why: "Better to know before you need it.",
        how: ["Ask whether your university has a preventive medicine service.", "Locate the hospital or clinic closest to where you live.", "Save useful contacts in your phone."] },
      ar: { title: "معرفة أين تتلقى العلاج", why: "الأفضل أن تعرف ذلك قبل أن تحتاجه.",
        how: ["اسأل إن كانت جامعتك تتوفر على مصلحة للطب الوقائي.", "حدّد أقرب مستشفى أو عيادة من سكنك.", "احفظ أرقام الاتصال المفيدة في هاتفك."] },
    },
  },
  {
    id: "orient", week: 2, boost: ["study"],
    c: {
      fr: { title: "Rencontrer ton enseignant référent ou le service d'orientation", why: "Une personne à qui poser les questions d'études, sans gêne.",
        how: ["Demande à la scolarité qui est ton référent.", "Prépare deux ou trois questions sur ta filière.", "Note les horaires de permanence."] },
      en: { title: "Meet your tutor or the guidance office", why: "Someone to ask your study questions, with no embarrassment.",
        how: ["Ask the registrar who your tutor is.", "Prepare two or three questions about your programme.", "Note their office hours."] },
      ar: { title: "لقاء الأستاذ المرشد أو مصلحة التوجيه", why: "شخص تطرح عليه أسئلة الدراسة دون حرج.",
        how: ["اسأل مصلحة التمدرس عن أستاذك المرشد.", "حضّر سؤالين أو ثلاثة عن تخصصك.", "دوّن مواعيد استقباله."] },
    },
  },
  {
    id: "clubs", week: 3, boost: ["friends"],
    c: {
      fr: { title: "Rejoindre un club ou une activité", why: "C'est là que les amitiés se font, loin de la pression des cours.",
        how: ["Regarde les clubs et associations affichés à la faculté.", "Essaie une activité, sans t'engager.", "Propose à ton rafiq de t'y accompagner."] },
      en: { title: "Join a club or activity", why: "That's where friendships form, away from class pressure.",
        how: ["Look at the clubs and associations posted at your faculty.", "Try one activity without committing.", "Ask your rafiq to come along."] },
      ar: { title: "الانضمام إلى نادٍ أو نشاط", why: "هناك تتكوّن الصداقات، بعيداً عن ضغط الدروس.",
        how: ["اطّلع على النوادي والجمعيات المعلَّقة بكليتك.", "جرّب نشاطاً دون التزام.", "اقترح على رفيقك مرافقتك."] },
    },
  },
];

/* ───────────────────────── Darija word of the day ───────────────────────── */

export const PHRASES: { lat: string; ar: string; fr: string; en: string }[] = [
  { lat: "Mrahba", ar: "مرحبا", fr: "Bienvenue", en: "Welcome" },
  { lat: "Sbah el khir", ar: "صباح الخير", fr: "Bonjour (le matin)", en: "Good morning" },
  { lat: "Wesh rak ?", ar: "واش راك؟", fr: "Comment ça va ?", en: "How are you?" },
  { lat: "Choukran", ar: "شكرا", fr: "Merci", en: "Thank you" },
  { lat: "Chhal ?", ar: "شحال؟", fr: "Combien ?", en: "How much?" },
  { lat: "Win ?", ar: "وين؟", fr: "Où ?", en: "Where?" },
  { lat: "Kifach ?", ar: "كيفاش؟", fr: "Comment ?", en: "How?" },
  { lat: "Ma fhamtch", ar: "ما فهمتش", fr: "Je n'ai pas compris", en: "I didn't understand" },
  { lat: "Rani hna", ar: "راني هنا", fr: "Je suis là", en: "I'm here" },
  { lat: "Bsahtek", ar: "بصحتك", fr: "Bon appétit / à ta santé", en: "Enjoy your meal / cheers" },
];
