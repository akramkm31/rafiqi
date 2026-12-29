import type { Lang } from "@/lib/types";

/**
 * SAMPLE CONTENT. Not real announcements, dates, people or partners.
 * Everything here is shown with an "Exemple" badge and can be hidden from the UI.
 * Replace with each university's verified feed when a partner university is connected.
 */

export type L3 = Record<Lang, string>;
export type EventType = "class" | "exam" | "deadline" | "sport" | "culture" | "academic" | "revision";

export const pick = (v: string | L3, lang: Lang) => (typeof v === "string" ? v : v[lang]);

/* ───────── dates ───────── */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const parseISO = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const dayDiff = (a: Date, b: Date) => Math.round((parseISO(iso(a)).getTime() - parseISO(iso(b)).getTime()) / 86_400_000);

/* ───────── alerts ───────── */
export type AlertType = "announce" | "deadline" | "exam" | "admin";
export interface DemoAlert { id: string; type: AlertType; day: number; title: L3; text: L3 }

export const DEMO_ALERTS: DemoAlert[] = [
  { id: "al-exams", type: "exam", day: 21,
    title: { fr: "Examens du semestre : le calendrier sera publié", en: "Semester exams: the schedule will be published", ar: "امتحانات السداسي: سيتم نشر الجدول" },
    text: { fr: "Consulte l'affichage de ta faculté et note les dates dans ton calendrier.", en: "Check your faculty's notice board and add the dates to your calendar.", ar: "اطّلع على لوحة الإعلانات بكليتك وسجّل التواريخ في تقويمك." } },
  { id: "al-pedago", type: "deadline", day: 5,
    title: { fr: "Inscription pédagogique : date limite", en: "Course registration: deadline", ar: "التسجيل البيداغوجي: آخر أجل" },
    text: { fr: "Sans inscription pédagogique, tu ne peux pas passer les examens.", en: "Without course registration, you can't sit the exams.", ar: "بدون التسجيل البيداغوجي لا يمكنك اجتياز الامتحانات." } },
  { id: "al-grant", type: "deadline", day: 12,
    title: { fr: "Dossier de bourse : date limite de dépôt", en: "Scholarship file: submission deadline", ar: "ملف المنحة: آخر أجل للإيداع" },
    text: { fr: "Prépare tes documents à l'avance et dépose-les avant la date.", en: "Prepare your documents ahead and submit before the date.", ar: "حضّر وثائقك مسبقاً وأودعها قبل التاريخ." } },
  { id: "al-health", type: "admin", day: 9,
    title: { fr: "Visite médicale de rentrée", en: "Start-of-year medical check-up", ar: "الفحص الطبي الخاص بالدخول" },
    text: { fr: "Renseigne-toi sur le service de médecine préventive de ton université.", en: "Ask your university's preventive medicine service.", ar: "استفسر لدى مصلحة الطب الوقائي بجامعتك." } },
  { id: "al-library", type: "announce", day: -2,
    title: { fr: "Horaires de la bibliothèque modifiés", en: "Library opening hours changed", ar: "تغيير مواقيت المكتبة" },
    text: { fr: "Vérifie les nouveaux horaires avant de t'y rendre.", en: "Check the new hours before going.", ar: "تحقق من المواقيت الجديدة قبل الذهاب." } },
  { id: "al-office", type: "admin", day: -4,
    title: { fr: "Permanence du service de la scolarité", en: "Registrar's office drop-in hours", ar: "مناوبة مصلحة التمدرس" },
    text: { fr: "Un bon moment pour retirer tes attestations.", en: "A good time to collect your certificates.", ar: "وقت مناسب لسحب شهاداتك." } },
];

/* ───────── news ───────── */
export type NewsTag = "update" | "opportunity" | "info";
export interface DemoNews { id: string; tag: NewsTag; ago: number; title: L3; text: L3 }

export const DEMO_NEWS: DemoNews[] = [
  { id: "nw-1", tag: "update", ago: 1,
    title: { fr: "My Rafiqi s'ouvre à de nouvelles universités", en: "My Rafiqi is opening to new universities", ar: "رفيقي تنفتح على جامعات جديدة" },
    text: { fr: "Bientôt, les annonces de ton université arriveront ici directement.", en: "Soon, your university's announcements will arrive here directly.", ar: "قريباً ستصلك إعلانات جامعتك هنا مباشرة." } },
  { id: "nw-2", tag: "opportunity", ago: 3,
    title: { fr: "Stages et premières expériences", en: "Internships and first experiences", ar: "التربصات والتجارب الأولى" },
    text: { fr: "Un espace pour repérer stages et offres pour étudiants. Ajoute tes centres d'intérêt dans ton profil.", en: "A space to spot internships and student offers. Add your interests to your profile.", ar: "فضاء لرصد التربصات وعروض الطلبة. أضف اهتماماتك في ملفك." } },
  { id: "nw-3", tag: "opportunity", ago: 6,
    title: { fr: "Concours et défis étudiants", en: "Student contests and challenges", ar: "مسابقات وتحديات للطلبة" },
    text: { fr: "Hackathons, concours d'éloquence, projets associatifs : un bon moyen de se faire des amis.", en: "Hackathons, debating contests, society projects: a good way to make friends.", ar: "هاكاثون ومسابقات خطابة ومشاريع جمعوية: طريقة جيدة لتكوين الصداقات." } },
  { id: "nw-4", tag: "info", ago: 8,
    title: { fr: "Le guide de la vie étudiante", en: "The student life guide", ar: "دليل الحياة الطلابية" },
    text: { fr: "Repères sur les démarches, les services et les bons réflexes des premières semaines.", en: "Landmarks on procedures, services and good habits for the first weeks.", ar: "معالم حول الإجراءات والخدمات والعادات الجيدة في الأسابيع الأولى." } },
];

/* ───────── activities ───────── */
export type ActType = "culture" | "sport" | "leisure" | "volunteer";
export interface DemoActivity { id: string; type: ActType; day: number; time: string; title: L3; text: L3; place: L3 }
const campus: L3 = { fr: "Campus (exemple)", en: "Campus (sample)", ar: "الحرم الجامعي (مثال)" };

export const DEMO_ACTIVITIES: DemoActivity[] = [
  { id: "ac-theatre", type: "culture", day: 4, time: "15:00", place: campus,
    title: { fr: "Atelier de théâtre universitaire", en: "University theatre workshop", ar: "ورشة مسرح جامعي" },
    text: { fr: "Rencontre d'initiation, ouverte à tous les niveaux.", en: "Introductory session, open to all levels.", ar: "لقاء تعريفي مفتوح لجميع المستويات." } },
  { id: "ac-football", type: "sport", day: 6, time: "16:30", place: campus,
    title: { fr: "Tournoi de football inter-facultés", en: "Inter-faculty football tournament", ar: "دورة كرة القدم بين الكليات" },
    text: { fr: "Forme une équipe ou rejoins-en une.", en: "Form a team or join one.", ar: "كوّن فريقاً أو انضم إلى فريق." } },
  { id: "ac-city", type: "leisure", day: 8, time: "10:00", place: { fr: "Centre-ville (exemple)", en: "City centre (sample)", ar: "وسط المدينة (مثال)" },
    title: { fr: "Sortie découverte de la ville", en: "City discovery outing", ar: "خرجة لاكتشاف المدينة" },
    text: { fr: "Une balade entre étudiants pour repérer les lieux utiles.", en: "A walk with other students to find useful places.", ar: "نزهة بين الطلبة للتعرف على الأماكن المفيدة." } },
  { id: "ac-clean", type: "volunteer", day: 11, time: "09:00", place: campus,
    title: { fr: "Journée de nettoyage du campus", en: "Campus clean-up day", ar: "يوم تنظيف الحرم الجامعي" },
    text: { fr: "Un geste simple, une bonne occasion de rencontrer du monde.", en: "A simple gesture and a good way to meet people.", ar: "مبادرة بسيطة وفرصة جيدة للتعرف على الناس." } },
  { id: "ac-cine", type: "culture", day: 13, time: "18:00", place: campus,
    title: { fr: "Ciné-club étudiant", en: "Student film club", ar: "نادي السينما الطلابي" },
    text: { fr: "Projection suivie d'un échange.", en: "Screening followed by a discussion.", ar: "عرض فيلم يليه نقاش." } },
  { id: "ac-run", type: "sport", day: 15, time: "07:30", place: campus,
    title: { fr: "Course à pied du campus", en: "Campus fun run", ar: "سباق الجري بالحرم الجامعي" },
    text: { fr: "Pour tous, à ton rythme.", en: "For everyone, at your own pace.", ar: "للجميع، وبوتيرتك." } },
];

/* ───────── calendar (demo events generated relative to today) ───────── */
export interface CalEvent { id: string; date: string; time?: string; type: EventType; title: string | L3; demo?: boolean }

export function buildDemoEvents(today: Date): CalEvent[] {
  const ev: CalEvent[] = [];
  // Recurring weekly activities (Sun–Thu is the academic week in Algeria).
  for (let i = -21; i <= 60; i++) {
    const d = addDays(today, i);
    const dow = d.getDay(); // 0 Sun … 6 Sat
    if (dow === 2) ev.push({ id: `w-sport-${iso(d)}`, date: iso(d), time: "17:00", type: "sport", demo: true,
      title: { fr: "Séance de sport universitaire", en: "University sports session", ar: "حصة رياضة جامعية" } });
    if (dow === 3) ev.push({ id: `w-orient-${iso(d)}`, date: iso(d), time: "10:00", type: "academic", demo: true,
      title: { fr: "Permanence d'orientation", en: "Guidance drop-in", ar: "مناوبة التوجيه" } });
    if (dow === 4) ev.push({ id: `w-club-${iso(d)}`, date: iso(d), time: "14:00", type: "culture", demo: true,
      title: { fr: "Rencontre des clubs étudiants", en: "Student clubs meet-up", ar: "لقاء النوادي الطلابية" } });
  }
  for (const a of DEMO_ALERTS) {
    if (a.type === "deadline" || a.type === "exam") {
      ev.push({ id: `a-${a.id}`, date: iso(addDays(today, a.day)), type: a.type, title: a.title, demo: true });
    }
  }
  // Outings & activities only reach the calendar once the user joins them (see ActivitiesView).
  return ev;
}

/* ───────── professors ───────── */
export interface Prof { id: string; name: string; dept: string | L3; role?: string | L3; email: string; demo?: boolean }

// `.example` is a reserved TLD: these addresses can never reach a real person.
export const DEMO_PROFS: Prof[] = [
  { id: "p1", name: "Pr. Amina Benali", demo: true, email: "amina.benali@universite.example",
    dept: { fr: "Informatique", en: "Computer science", ar: "الإعلام الآلي" }, role: { fr: "Professeure", en: "Professor", ar: "أستاذة" } },
  { id: "p2", name: "Dr. Karim Mansouri", demo: true, email: "karim.mansouri@universite.example",
    dept: { fr: "Mathématiques", en: "Mathematics", ar: "الرياضيات" }, role: { fr: "Maître de conférences", en: "Senior lecturer", ar: "أستاذ محاضر" } },
  { id: "p3", name: "Pr. Sofiane Haddad", demo: true, email: "sofiane.haddad@universite.example",
    dept: { fr: "Économie et gestion", en: "Economics & management", ar: "الاقتصاد والتسيير" }, role: { fr: "Professeur", en: "Professor", ar: "أستاذ" } },
  { id: "p4", name: "Dr. Lilia Cherif", demo: true, email: "lilia.cherif@universite.example",
    dept: { fr: "Droit", en: "Law", ar: "الحقوق" }, role: { fr: "Maîtresse de conférences", en: "Senior lecturer", ar: "أستاذة محاضرة" } },
  { id: "p5", name: "Dr. Yacine Boudjema", demo: true, email: "yacine.boudjema@universite.example",
    dept: { fr: "Sciences de l'ingénieur", en: "Engineering", ar: "علوم المهندس" }, role: { fr: "Enseignant-chercheur", en: "Lecturer-researcher", ar: "أستاذ باحث" } },
];

/* ───────── benefits ───────── */
export type BenefitCat = "food" | "housing" | "transport" | "money" | "health" | "culture" | "study";
export interface Benefit { id: string; cat: BenefitCat; title: L3; text: L3; how: L3 }

export const BENEFITS: Benefit[] = [
  { id: "b-food", cat: "food",
    title: { fr: "Restauration universitaire", en: "University catering", ar: "المطعم الجامعي" },
    text: { fr: "Des repas à tarif étudiant dans les restaurants universitaires.", en: "Meals at student rates in university canteens.", ar: "وجبات بسعر الطالب في المطاعم الجامعية." },
    how: { fr: "Présente ta carte d'étudiant et renseigne-toi sur les horaires et le mode de paiement.", en: "Show your student card and ask about hours and payment.", ar: "قدّم بطاقة الطالب واستفسر عن المواقيت وطريقة الدفع." } },
  { id: "b-housing", cat: "housing",
    title: { fr: "Résidence universitaire", en: "University residence", ar: "الإقامة الجامعية" },
    text: { fr: "Un hébergement à coût réduit, sous conditions.", en: "Reduced-cost housing, subject to conditions.", ar: "إيواء بتكلفة مخفضة وفق شروط." },
    how: { fr: "Demande les conditions et les délais à la direction de la résidence ou aux œuvres universitaires.", en: "Ask the residence management or university welfare office for conditions and deadlines.", ar: "اسأل إدارة الإقامة أو الخدمات الجامعية عن الشروط والآجال." } },
  { id: "b-transport", cat: "transport",
    title: { fr: "Transport universitaire", en: "University transport", ar: "النقل الجامعي" },
    text: { fr: "Des lignes et des tarifs pensés pour les étudiants.", en: "Lines and fares designed for students.", ar: "خطوط وتعريفات مخصصة للطلبة." },
    how: { fr: "Informe-toi sur les lignes qui desservent ton campus et les abonnements.", en: "Find out which lines serve your campus and about passes.", ar: "استعلم عن الخطوط التي تخدم حرمك الجامعي وعن الاشتراكات." } },
  { id: "b-grant", cat: "money",
    title: { fr: "Bourse d'études", en: "Study grant", ar: "المنحة الدراسية" },
    text: { fr: "Une aide financière selon les critères en vigueur.", en: "Financial aid according to current criteria.", ar: "مساعدة مالية وفق المعايير المعمول بها." },
    how: { fr: "Demande les critères, les documents et les dates limites à la scolarité.", en: "Ask the registrar for criteria, documents and deadlines.", ar: "اسأل مصلحة التمدرس عن المعايير والوثائق والآجال." } },
  { id: "b-health", cat: "health",
    title: { fr: "Médecine préventive", en: "Preventive medicine", ar: "الطب الوقائي" },
    text: { fr: "Un suivi de santé et des conseils pour les étudiants.", en: "Health follow-up and advice for students.", ar: "متابعة صحية ونصائح للطلبة." },
    how: { fr: "Renseigne-toi sur le service de médecine préventive de ton université.", en: "Ask about your university's preventive medicine service.", ar: "استفسر عن مصلحة الطب الوقائي بجامعتك." } },
  { id: "b-sport", cat: "culture",
    title: { fr: "Activités culturelles et sportives", en: "Cultural and sports activities", ar: "الأنشطة الثقافية والرياضية" },
    text: { fr: "Clubs, ateliers et équipes pour se faire des amis.", en: "Clubs, workshops and teams to make friends.", ar: "نوادٍ وورشات وفرق لتكوين الصداقات." },
    how: { fr: "Regarde les affichages de ta faculté et l'onglet Sorties et activités.", en: "Check your faculty's notices and the Outings & activities tab.", ar: "اطّلع على إعلانات كليتك وقسم الخروج والأنشطة." } },
  { id: "b-library", cat: "study",
    title: { fr: "Bibliothèque et ressources", en: "Library and resources", ar: "المكتبة والموارد" },
    text: { fr: "Livres, salles de travail et ressources en ligne.", en: "Books, study rooms and online resources.", ar: "كتب وقاعات عمل وموارد رقمية." },
    how: { fr: "Fais-toi inscrire à la bibliothèque avec ta carte d'étudiant.", en: "Register at the library with your student card.", ar: "سجّل في المكتبة ببطاقة الطالب." } },
];

/* ───────── rules (GENERAL landmarks; the official internal regulation prevails) ───────── */
export type RuleTab = "rights" | "duties" | "procedures";
export interface Rule { id: string; tab: RuleTab; title: L3; text: L3 }

export const RULES: Rule[] = [
  { id: "r-respect", tab: "rights",
    title: { fr: "Être respecté(e), sans discrimination", en: "To be respected, without discrimination", ar: "الحق في الاحترام دون تمييز" },
    text: { fr: "Personne ne doit te traiter différemment à cause de ton origine, de ton genre, de ton handicap ou de tes convictions.", en: "Nobody should treat you differently because of your origin, gender, disability or beliefs.", ar: "لا يجوز معاملتك بشكل مختلف بسبب أصلك أو جنسك أو إعاقتك أو معتقداتك." } },
  { id: "r-info", tab: "rights",
    title: { fr: "Être informé(e)", en: "To be informed", ar: "الحق في الإعلام" },
    text: { fr: "Tu as le droit de connaître le calendrier, les règles d'examen et les modalités d'évaluation de ta filière.", en: "You have the right to know the calendar, exam rules and assessment methods for your programme.", ar: "من حقك معرفة الرزنامة وقواعد الامتحانات وطرق التقييم الخاصة بتخصصك." } },
  { id: "r-grades", tab: "rights",
    title: { fr: "Consulter ses notes et contester", en: "To see your grades and appeal", ar: "الاطلاع على النقاط والطعن فيها" },
    text: { fr: "Tu peux demander à consulter ta copie et déposer une réclamation selon la procédure de ton établissement.", en: "You can ask to see your paper and file an appeal following your institution's procedure.", ar: "يمكنك طلب الاطلاع على ورقتك وتقديم طعن وفق إجراء مؤسستك." } },
  { id: "r-support", tab: "rights",
    title: { fr: "Être accompagné(e)", en: "To be supported", ar: "الحق في المرافقة" },
    text: { fr: "Orientation, enseignant référent, aides sociales : tu peux demander de l'aide.", en: "Guidance, tutor, social aid: you can ask for help.", ar: "التوجيه والأستاذ المرشد والمساعدات الاجتماعية: يمكنك طلب المساعدة." } },
  { id: "d-attend", tab: "duties",
    title: { fr: "Assiduité et justification des absences", en: "Attendance and justifying absences", ar: "المواظبة وتبرير الغيابات" },
    text: { fr: "Sois présent(e) aux séances obligatoires et justifie toute absence avec un document, dans les délais.", en: "Attend compulsory sessions and justify any absence with a document, on time.", ar: "احضر الحصص الإجبارية وبرّر أي غياب بوثيقة وفي الآجال." } },
  { id: "d-exam", tab: "duties",
    title: { fr: "Honnêteté aux examens", en: "Honesty in exams", ar: "النزاهة في الامتحانات" },
    text: { fr: "La fraude et le plagiat sont sanctionnés. En cas de doute, demande à l'enseignant avant.", en: "Cheating and plagiarism are sanctioned. If in doubt, ask the teacher beforehand.", ar: "الغش والسرقة العلمية معاقب عليهما. وإن شككت فاسأل الأستاذ مسبقاً." } },
  { id: "d-respect", tab: "duties",
    title: { fr: "Respecter les personnes et les lieux", en: "Respect people and places", ar: "احترام الأشخاص والأماكن" },
    text: { fr: "Le respect s'applique aux enseignants, au personnel, aux autres étudiants et aux locaux.", en: "Respect applies to teachers, staff, other students and premises.", ar: "الاحترام واجب تجاه الأساتذة والموظفين والطلبة الآخرين والمرافق." } },
  { id: "d-docs", tab: "duties",
    title: { fr: "Fournir des documents exacts", en: "Provide accurate documents", ar: "تقديم وثائق صحيحة" },
    text: { fr: "Les documents fournis à l'administration doivent être vrais et à jour.", en: "Documents given to the administration must be true and up to date.", ar: "يجب أن تكون الوثائق المقدمة للإدارة صحيحة ومحيّنة." } },
  { id: "p-enrol", tab: "procedures",
    title: { fr: "Inscription administrative et pédagogique", en: "Administrative and course registration", ar: "التسجيل الإداري والبيداغوجي" },
    text: { fr: "L'inscription administrative te donne le statut d'étudiant ; l'inscription pédagogique te permet de suivre les cours et de passer les examens. Renseigne-toi sur les dates.", en: "Administrative registration gives you student status; course registration lets you attend classes and sit exams. Check the dates.", ar: "يمنحك التسجيل الإداري صفة الطالب، ويتيح لك التسجيل البيداغوجي متابعة الدروس واجتياز الامتحانات. استعلم عن التواريخ." } },
  { id: "p-absence", tab: "procedures",
    title: { fr: "Justifier une absence", en: "Justify an absence", ar: "تبرير غياب" },
    text: { fr: "Garde ton justificatif (médical ou autre) et dépose-le au service concerné dans le délai indiqué.", en: "Keep your proof (medical or other) and hand it to the relevant office within the stated deadline.", ar: "احتفظ بوثيقة التبرير (طبية أو غيرها) وأودعها لدى المصلحة المعنية في الأجل المحدد." } },
  { id: "p-cert", tab: "procedures",
    title: { fr: "Demander une attestation", en: "Request a certificate", ar: "طلب شهادة" },
    text: { fr: "Les attestations (scolarité, réussite) se demandent au service de la scolarité, souvent avec ta carte d'étudiant.", en: "Certificates (enrolment, success) are requested from the registrar, often with your student card.", ar: "تُطلب الشهادات (المدرسية، النجاح) من مصلحة التمدرس، غالباً ببطاقة الطالب." } },
  { id: "p-appeal", tab: "procedures",
    title: { fr: "Faire une réclamation sur une note", en: "Appeal a grade", ar: "تقديم طعن في نقطة" },
    text: { fr: "Écris ta réclamation dans le délai prévu, en indiquant le module et la raison. Demande la procédure exacte à ta scolarité.", en: "Write your appeal within the allowed time, naming the module and reason. Ask your registrar for the exact procedure.", ar: "اكتب طعنك في الأجل المحدد مع ذكر المقياس والسبب. اسأل مصلحة التمدرس عن الإجراء الدقيق." } },
];
