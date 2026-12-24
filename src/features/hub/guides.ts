import { L, type L3 } from "./kit";

/**
 * Content of the information pages. Only general, safe advice is written here.
 * Anything local (price, line, address, opening hour, procedure) stays in `pending`
 * until someone types it in with its source and date.
 */
export interface Guide {
  intro: L3;
  blocks: { title: L3; items: L3[]; check?: boolean }[];
  pending?: L3[];
  links?: { href: string; label: L3 }[];
  warn?: L3;
}

const toMap = { href: "#map", label: L("Voir sur la carte", "See on the map", "اعرض على الخريطة") };
const toWhere = { href: "#ou-aller", label: L("Où aller ?", "Where to go?", "أين أذهب؟") };
const toJourney = { href: "#journey", label: L("Mes démarches", "My paperwork", "إجراءاتي") };
const toPhrases = { href: "#traducteur", label: L("Phrases utiles", "Useful phrases", "عبارات مفيدة") };
const toHelp = { href: "#aide", label: L("Écrire à l'équipe", "Write to the team", "راسل الفريق") };
const toEmergency = { href: "/urgence", label: L("Numéros d'urgence", "Emergency numbers", "أرقام الطوارئ") };

export const GUIDES: Record<string, Guide> = {
  guides: {
    intro: L("My Rafiqi complète les plateformes officielles. Voici à quoi sert chacune.", "My Rafiqi complements the official platforms. Here is what each one is for.", "رفيقي يكمّل المنصات الرسمية. إليك دور كل منها."),
    blocks: [
      { title: L("Study in Algeria : l'admission", "Study in Algeria: admission", "Study in Algeria: القبول"), items: [
        L("C'est la plateforme d'admission des étudiants étrangers.", "It is the admission platform for international students.", "هي منصة قبول الطلبة الأجانب."),
        L("Garde une copie de ta lettre d'admission, sur ton téléphone et sur papier.", "Keep a copy of your admission letter, on your phone and on paper.", "احتفظ بنسخة من رسالة القبول في هاتفك وعلى الورق."),
      ] },
      { title: L("PROGRES : la vie étudiante", "PROGRES: student life", "PROGRES: الحياة الطلابية"), items: [
        L("La plateforme de l'ONOU sert pour la bourse, l'hébergement, le transport et les repas.", "ONOU's platform handles the grant, housing, transport and meals.", "منصة الديوان تُستعمل للمنحة والإيواء والنقل والإطعام."),
        L("Vérifie que ton nom et ta date de naissance sont identiques à ceux de tes documents.", "Check your name and birth date match your documents.", "تأكد أن اسمك وتاريخ ميلادك مطابقان لوثائقك."),
        L("Ne donne ton mot de passe à personne, même à un autre étudiant.", "Never give your password to anyone, even another student.", "لا تعطِ كلمة سرك لأحد ولو كان طالباً."),
      ] },
    ],
    pending: [L("Captures d'écran et étapes exactes de chaque demande", "Screenshots and exact steps for each request", "لقطات الشاشة والخطوات الدقيقة لكل طلب")],
    links: [toJourney, toHelp],
  },
  "pack-arrivee": {
    intro: L("De quoi tenir les premiers jours, avec des conditions claires avant de payer quoi que ce soit.", "What you need for the first days, with clear terms before you pay anything.", "ما تحتاجه للأيام الأولى بشروط واضحة قبل أي دفع."),
    blocks: [{ title: L("Ce que le pack doit contenir", "What the pack will include", "محتوى الحزمة"), items: [
      L("Hébergement temporaire", "Temporary accommodation", "إيواء مؤقت"), L("Repas", "Meals", "وجبات"), L("Kit de bienvenue", "Welcome kit", "حقيبة ترحيب"), L("Un peu de dinars", "Some dinars", "قليل من الدنانير"),
    ] }],
    pending: [L("Prix, partenaire et conditions d'annulation", "Price, partner and cancellation terms", "السعر والشريك وشروط الإلغاء")],
    links: [toHelp],
  },
  transport: {
    intro: L("Se déplacer entre la résidence et la faculté, sans mauvaise surprise.", "Getting between residence and faculty without surprises.", "التنقل بين الإقامة والكلية دون مفاجآت."),
    blocks: [
      { title: L("Bons réflexes", "Good habits", "عادات مفيدة"), items: [
        L("Demande le prix d'un taxi avant de monter, ou vérifie le compteur.", "Ask a taxi fare before getting in, or check the meter.", "اسأل عن سعر الطاكسي قبل الركوب أو راقب العداد."),
        L("Garde de la petite monnaie pour le bus.", "Keep small change for the bus.", "احتفظ بالفكة للحافلة."),
        L("La nuit, rentre à plusieurs et préviens quelqu'un.", "At night, travel together and tell someone.", "ليلاً تنقّلوا جماعةً وأخبر أحداً."),
      ] },
      { title: L("Si tu es perdu(e)", "If you are lost", "إن ضللت الطريق"), items: [
        L("Montre ta carte avec l'adresse en arabe.", "Show your card with the address in Arabic.", "أظهر بطاقتك بالعنوان العربي."),
      ] },
    ],
    pending: [L("Lignes autour de la résidence et de la faculté", "Lines around the residence and faculty", "الخطوط قرب الإقامة والكلية"), L("Arrêts, horaires et prix de référence", "Stops, times and reference prices", "المواقف والأوقات والأسعار المرجعية"), L("Assistant « je suis ici, je vais là »", "“I'm here, going there” assistant", "مساعد «أنا هنا وذاهب إلى هناك»")],
    links: [toMap, { href: "#carte-a-montrer", label: L("Carte à montrer", "Card to show", "بطاقة للعرض") }, toPhrases],
  },
  logement: {
    intro: L("Résidence universitaire d'abord ; location privée avec prudence.", "University residence first; private renting with care.", "الإقامة الجامعية أولاً، والكراء الخاص بحذر."),
    blocks: [
      { title: L("Résidence universitaire", "University residence", "الإقامة الجامعية"), items: [L("La demande passe par PROGRES (ONOU).", "The request goes through PROGRES (ONOU).", "الطلب يمر عبر PROGRES (الديوان).")] },
      { check: true, title: L("Avant de louer, je vérifie", "Before renting, I check", "قبل الكراء أتحقق من"), items: [
        L("J'ai visité le logement moi-même", "I visited the place myself", "زرت السكن بنفسي"),
        L("Je n'ai rien payé avant la visite", "I paid nothing before visiting", "لم أدفع شيئاً قبل الزيارة"),
        L("Le contrat est écrit et j'en garde une copie", "The contract is written and I keep a copy", "العقد مكتوب ولدي نسخة"),
        L("Le prix, la durée et la caution sont indiqués", "Price, duration and deposit are stated", "السعر والمدة والضمان محددة"),
        L("J'ai testé l'eau, l'électricité et la serrure", "I tested water, power and the lock", "جربت الماء والكهرباء والقفل"),
      ] },
    ],
    pending: [L("Annonces vérifiées par une visite", "Listings checked by a visit", "إعلانات تم التحقق منها بزيارة"), L("Modèle de contrat et droits du locataire", "Contract template and tenant rights", "نموذج عقد وحقوق المستأجر"), L("Colocation entre étudiants vérifiés", "Flat-sharing between verified students", "السكن المشترك بين طلبة موثقين")],
    links: [toJourney, toWhere],
  },
  sante: {
    intro: L("Où aller quand ça ne va pas, et comment le dire.", "Where to go when you feel unwell, and how to say it.", "أين تذهب حين تمرض وكيف تعبّر."),
    warn: L("Information seulement, jamais un avis médical. En cas de danger, appelle les secours.", "Information only, never medical advice. In danger, call emergency services.", "معلومات فقط وليست استشارة طبية. عند الخطر اتصل بالإسعاف."),
    blocks: [{ check: true, title: L("À avoir avec moi", "To keep with me", "ما أحمله معي"), items: [
      L("La liste de mes traitements et allergies", "My medicines and allergies, written down", "قائمة أدويتي وحساسيتي"),
      L("Mon groupe sanguin, si je le connais", "My blood group, if I know it", "فصيلة دمي إن عرفتها"),
      L("Ma carte d'étudiant et une pièce d'identité", "My student card and an ID", "بطاقة الطالب وبطاقة هوية"),
      L("Le numéro d'un proche", "A relative's number", "رقم أحد الأقارب"),
    ] }],
    pending: [L("Lieux gratuits puis privés, horaires et langues parlées", "Free then private places, hours and languages spoken", "الأماكن المجانية ثم الخاصة والمواعيد واللغات"), L("Assurance étudiante", "Student insurance", "تأمين الطالب")],
    links: [toEmergency, toPhrases, toMap],
  },
  argent: {
    intro: L("Garder ton argent en sécurité et savoir d'où vient la bourse.", "Keep your money safe and know where the grant comes from.", "احمِ مالك واعرف مصدر المنحة."),
    blocks: [{ title: L("Bons réflexes", "Good habits", "عادات مفيدة"), items: [
      L("Change ton argent dans un guichet officiel et garde le reçu.", "Exchange money at an official counter and keep the receipt.", "صرّف مالك في شباك رسمي واحتفظ بالوصل."),
      L("Ne garde pas tout sur toi.", "Don't carry everything on you.", "لا تحمل كل مالك معك."),
      L("Ne communique jamais ton code de carte.", "Never share your card code.", "لا تُعطِ رمز بطاقتك أبداً."),
    ] }],
    pending: [L("Ouvrir un compte à la poste ou à la banque", "Opening a post office or bank account", "فتح حساب في البريد أو البنك"), L("Dates et montant de la bourse", "Grant dates and amount", "تواريخ المنحة ومبلغها")],
    links: [{ href: "#budget", label: L("Faire mon budget", "Plan my budget", "خطط ميزانيتي") }, toWhere],
  },
  manger: {
    intro: L("Manger bien, pas cher, selon ce que tu peux manger.", "Eating well and cheaply, within what you can eat.", "أكل جيد ورخيص يناسبك."),
    blocks: [{ title: L("Bons réflexes", "Good habits", "عادات مفيدة"), items: [
      L("Demande les ingrédients si tu as une allergie.", "Ask about ingredients if you have an allergy.", "اسأل عن المكونات إن كانت لديك حساسية."),
      L("Pendant le Ramadan, les horaires changent beaucoup.", "Opening hours change a lot during Ramadan.", "تتغير المواعيد كثيراً في رمضان."),
    ] }],
    pending: [L("Horaires des restaurants universitaires", "Campus canteen hours", "مواعيد المطاعم الجامعية"), L("Restaurants partenaires, filtres végétarien et allergies", "Partner restaurants, vegetarian and allergy filters", "مطاعم شريكة وفلاتر نباتي وحساسية"), L("Magasins de produits de ton pays", "Shops with products from your country", "متاجر منتجات بلدك")],
    links: [toMap, toPhrases],
  },
  communiquer: {
    intro: L("Avoir un numéro et internet dès les premiers jours.", "Get a number and internet in your first days.", "احصل على رقم وإنترنت في أيامك الأولى."),
    blocks: [{ title: L("Bons réflexes", "Good habits", "عادات مفيدة"), items: [
      L("Achète ta SIM dans une agence officielle avec ta pièce d'identité.", "Buy your SIM at an official shop with your ID.", "اشترِ الشريحة من وكالة رسمية ببطاقة هويتك."),
      L("Sur un wifi public, évite les paiements et les mots de passe.", "On public wifi, avoid payments and passwords.", "في الواي فاي العام تجنّب الدفع وكلمات السر."),
    ] }],
    pending: [L("Comparatif des offres étudiantes", "Comparison of student plans", "مقارنة عروض الطلبة"), L("Wifi du campus", "Campus wifi", "واي فاي الجامعة")],
    links: [toMap],
  },
  securite: {
    intro: L("Quoi porter sur toi et quoi faire si tu perds tes papiers.", "What to carry and what to do if you lose your papers.", "ماذا تحمل معك وماذا تفعل إن ضاعت وثائقك."),
    warn: L("Information générale, pas un conseil juridique.", "General information, not legal advice.", "معلومات عامة وليست استشارة قانونية."),
    blocks: [
      { title: L("Vol ou papiers perdus", "Theft or lost papers", "سرقة أو ضياع الوثائق"), items: [
        L("Mets-toi en sécurité d'abord.", "Get to safety first.", "ضع سلامتك أولاً."),
        L("Déclare la perte au commissariat le plus proche et garde le récépissé.", "Report it at the nearest police station and keep the receipt.", "صرّح بالضياع في أقرب مركز شرطة واحتفظ بالوصل."),
        L("Fais bloquer ta carte bancaire et ta SIM.", "Block your bank card and SIM.", "أوقف بطاقتك البنكية وشريحتك."),
        L("Étranger : contacte ton ambassade ou consulat.", "Foreign students: contact your embassy or consulate.", "الأجانب: اتصلوا بسفارتكم أو قنصليتكم."),
      ] },
      { check: true, title: L("Mes copies", "My copies", "نسخي"), items: [
        L("Photo de mon passeport ou de ma carte d'identité", "Photo of my passport or ID", "صورة جواز السفر أو الهوية"),
        L("Photo de ma carte d'étudiant", "Photo of my student card", "صورة بطاقة الطالب"),
        L("Une copie envoyée à mon adresse e-mail", "A copy sent to my own e-mail", "نسخة أرسلتها إلى بريدي"),
      ] },
    ],
    pending: [L("Procédure du titre de séjour (à confirmer)", "Residence permit procedure (to be confirmed)", "إجراء بطاقة الإقامة (قيد التأكيد)"), L("Conseils par quartier", "Advice by neighbourhood", "نصائح حسب الحي")],
    links: [toEmergency, toHelp],
  },
  culture: {
    intro: L("Quelques repères pour se sentir à l'aise.", "A few markers to feel at ease.", "معالم بسيطة لتشعر بالراحة."),
    blocks: [{ title: L("Au quotidien", "Everyday", "يومياً"), items: [
      L("Saluer avant de demander quelque chose ouvre toutes les portes : « Salam ».", "Greet before asking: “Salam” opens doors.", "السلام قبل الطلب يفتح الأبواب."),
      L("Le week-end est le vendredi et le samedi.", "The weekend is Friday and Saturday.", "عطلة الأسبوع هي الجمعة والسبت."),
      L("Le vendredi vers midi, beaucoup de commerces ferment pour la prière.", "Around Friday noon many shops close for prayer.", "ظهر الجمعة تغلق متاجر كثيرة للصلاة."),
      L("Pendant le Ramadan, évite de manger dans la rue en journée.", "During Ramadan, avoid eating in the street by day.", "في رمضان تجنّب الأكل في الشارع نهاراً."),
      L("Demande avant de photographier quelqu'un.", "Ask before photographing someone.", "استأذن قبل تصوير أحد."),
    ] }],
    pending: [L("Calendrier des jours fériés de l'année", "This year's public holidays", "أيام العطل لهذه السنة")],
    links: [toPhrases, { href: "#clubs", label: L("Clubs", "Clubs", "النوادي") }],
  },
  "echange-langues": {
    intro: L("Un Algérien progresse en anglais, un étranger apprend l'arabe et le dialecte.", "An Algerian improves English, an international student learns Arabic and dialect.", "جزائري يطوّر إنجليزيته وأجنبي يتعلم العربية واللهجة."),
    blocks: [{ title: L("Comment ça marchera", "How it will work", "كيف سيعمل"), items: [L("Tu indiques la langue que tu offres et celle que tu cherches.", "You say which language you offer and which you want.", "تحدد اللغة التي تقدمها والتي تريدها."), L("Première rencontre dans un lieu public.", "First meeting in a public place.", "اللقاء الأول في مكان عام.")] }],
    links: [toPhrases],
  },
  orientation: {
    intro: L("Spécialités, universités qui les proposent et débouchés.", "Fields, the universities that offer them and where they lead.", "التخصصات والجامعات التي توفرها وآفاقها."),
    blocks: [{ check: true, title: L("Les questions à me poser", "Questions to ask myself", "أسئلة أطرحها على نفسي"), items: [L("Quelles matières j'aime vraiment ?", "Which subjects do I really enjoy?", "ما المواد التي أحبها حقاً؟"), L("Quel métier je me vois faire ?", "What job can I see myself doing?", "ما المهنة التي أتصور نفسي فيها؟"), L("Puis-je étudier dans la langue d'enseignement ?", "Can I study in the teaching language?", "هل أستطيع الدراسة بلغة التدريس؟"), L("Ai-je parlé à un étudiant de cette filière ?", "Have I talked to a student in that field?", "هل تحدثت مع طالب في هذا التخصص؟")] }],
    pending: [L("Catalogue des spécialités par université, avec source", "Catalogue of fields per university, with source", "دليل التخصصات لكل جامعة مع المصدر")],
    links: [toHelp],
  },
  tutorat: {
    intro: L("Un étudiant en aide un autre dans une matière.", "One student helps another with a subject.", "طالب يساعد آخر في مادة."),
    blocks: [{ title: L("Les règles", "The rules", "القواعد"), items: [L("Aider à comprendre, jamais faire à la place.", "Help to understand, never do it for them.", "المساعدة على الفهم لا القيام بالعمل عنه."), L("Lieu public ou bibliothèque.", "Public place or library.", "مكان عام أو المكتبة.")] }],
    links: [{ href: "#marche", label: L("Voir le marché étudiant", "See the student market", "سوق الطلبة") }],
  },
  forum: {
    intro: L("Poser une question à son université, et donner un avis anonyme sur un cours.", "Ask your university a question, and review a course anonymously.", "اطرح سؤالاً على جامعتك وقيّم درساً دون اسم."),
    blocks: [{ title: L("Avant l'ouverture", "Before it opens", "قبل الافتتاح"), items: [L("Chaque message sera modéré.", "Every message will be moderated.", "كل رسالة ستخضع للإشراف."), L("Aucune attaque contre une personne.", "No attacks on a person.", "لا إساءة لأي شخص."), L("Signalement en un geste.", "One-tap reporting.", "إبلاغ بلمسة واحدة.")] }],
    links: [toHelp],
  },
  ateliers: {
    intro: L("Ateliers animés par des étudiants, soirées d'accueil et excursions.", "Student-led workshops, welcome evenings and trips.", "ورشات يقدمها طلبة وسهرات استقبال ورحلات."),
    blocks: [{ title: L("Par exemple", "For example", "مثلاً"), items: [L("La cuisine du Niger, animée par un étudiant, contre un prix symbolique.", "Cooking from Niger, led by a student, for a small fee.", "طبخ من النيجر يقدمه طالب بسعر رمزي."), L("Anglais parlé mêlé à la culture algérienne, places limitées.", "Spoken English mixed with Algerian culture, limited places.", "إنجليزية محكية مع الثقافة الجزائرية بأماكن محدودة.")] }],
    links: [{ href: "#activities", label: L("Voir les activités", "See activities", "الأنشطة") }],
  },
  voiture: {
    intro: L("Une voiture adaptée à la demande, avec le prix avant de confirmer.", "An adapted car on demand, with the price shown before you confirm.", "سيارة مكيّفة عند الطلب مع السعر قبل التأكيد."),
    blocks: [{ title: L("Ce que tu verras", "What you will see", "ما ستراه"), items: [L("Le nom, la photo et la plaque du conducteur", "The driver's name, photo and plate", "اسم السائق وصورته ولوحته"), L("Le trajet en direct", "The ride live", "المسار مباشرة"), L("Un code de sécurité à donner à l'arrivée", "A safety code to give on arrival", "رمز أمان تعطيه عند الوصول")] }],
    pending: [L("Transporteurs partenaires vérifiés à Oran : enquête à faire", "Verified partner carriers in Oran: survey still to do", "ناقلون شركاء موثقون في وهران: التحقيق لم يتم بعد")],
    links: [{ href: "#trajet", label: L("Guide de trajet", "Route guide", "دليل المسار") }, toHelp],
  },
  remises: {
    intro: L("Une carte avec un code QR qui change toutes les 60 secondes, scanné par le partenaire.", "A card with a QR code that changes every 60 seconds, scanned by the partner.", "بطاقة برمز QR يتغير كل 60 ثانية يمسحه الشريك."),
    blocks: [{ title: L("Ta protection", "Your protection", "حمايتك"), items: [L("Le partenaire ne voit aucune donnée personnelle.", "The partner sees no personal data.", "لا يرى الشريك أي بيانات شخصية."), L("Une limite par jour évite les abus.", "A daily limit prevents abuse.", "حد يومي يمنع التلاعب.")] }],
    pending: [L("Le code doit être vérifié par un serveur et des partenaires inscrits", "The code needs a server check and signed-up partners", "الرمز يحتاج خادماً للتحقق وشركاء مسجلين")],
    links: [{ href: "#benefits", label: L("Avantages étudiants", "Student benefits", "امتيازات الطلبة") }],
  },
  emplois: {
    intro: L("Stages et emplois, candidature en un clic et suivi.", "Internships and jobs, one-tap application and tracking.", "تربصات ووظائف وترشح بلمسة مع المتابعة."),
    blocks: [{ title: L("Nos règles", "Our rules", "قواعدنا"), items: [L("Une entreprise ne te contacte que pour un besoin précis, avec un motif.", "A company contacts you only for a precise need, with a reason.", "لا تتصل بك شركة إلا لحاجة محددة مع ذكر السبب."), L("Tes coordonnées ne sont données qu'après ton accord.", "Your details are shared only after you agree.", "لا تُعطى بياناتك إلا بموافقتك."), L("Aucun filtre par nationalité, handicap, religion ou genre.", "No filtering by nationality, disability, religion or gender.", "لا تصفية حسب الجنسية أو الإعاقة أو الدين أو الجنس.")] }],
    pending: [L("Droit de travail des étudiants étrangers (à vérifier)", "International students' right to work (to be checked)", "حق عمل الطلبة الأجانب (قيد التحقق)")],
    links: [{ href: "#profil-pro", label: L("Préparer mon profil", "Prepare my profile", "جهّز ملفي") }],
  },
  reseau: {
    intro: L("Connexions, groupes par faculté, pays ou langue, anciens et mentors.", "Connections, groups by faculty, country or language, alumni and mentors.", "علاقات ومجموعات حسب الكلية أو البلد أو اللغة وقدامى ومرشدون."),
    blocks: [{ title: L("En attendant", "Meanwhile", "في الانتظار"), items: [L("Complète ton profil et choisis qui voit quoi.", "Fill in your profile and choose who sees what.", "أكمل ملفك واختر من يرى ماذا.")] }],
    links: [{ href: "#profil-pro", label: L("Mon profil étudiant", "My student profile", "ملفي الطلابي") }],
  },
  partenaires: {
    intro: L("Restaurant, commerçant, employeur, transporteur, club, logement ou santé : ouvrez votre profil.", "Restaurant, shop, employer, carrier, club, housing or health: open your profile.", "مطعم أو تاجر أو مشغّل أو ناقل أو نادٍ أو سكن أو صحة: افتحوا ملفكم."),
    blocks: [
      { title: L("Comment ça se passe", "How it works", "كيف تتم العملية"), items: [L("Vous envoyez vos pièces justificatives.", "You send your supporting documents.", "ترسلون الوثائق الثبوتية."), L("My Rafiqi vérifie à la main avant toute publication.", "My Rafiqi checks by hand before anything is published.", "يتحقق رفيقي يدوياً قبل أي نشر."), L("Le contenu est modéré et marqué « partenaire », sans classement payé.", "Content is moderated and labelled “partner”, with no paid ranking.", "المحتوى مُراقَب وموسوم «شريك» دون ترتيب مدفوع.")] },
    ],
    pending: [L("Formulaire d'inscription en ligne et espace partenaire", "Online sign-up form and partner area", "استمارة التسجيل وفضاء الشريك")],
    links: [toHelp],
  },
  legal: {
    intro: L("Ce que cette version fait de tes données.", "What this version does with your data.", "ماذا تفعل هذه النسخة ببياناتك."),
    warn: L("Texte provisoire : les conditions officielles doivent être validées par un juriste (loi 18-07) avant l'ouverture.", "Draft text: the official terms need a lawyer's approval (law 18-07) before opening.", "نص مؤقت: الشروط الرسمية تحتاج مصادقة قانوني (القانون 18-07) قبل الإطلاق."),
    blocks: [
      { title: L("Tes données", "Your data", "بياناتك"), items: [L("Ton profil et tes listes sont gardés sur ton appareil, avec ton accord.", "Your profile and lists are kept on your device, with your consent.", "يُحفظ ملفك وقوائمك على جهازك بموافقتك."), L("Les messages d'aide et les signalements que tu envoies sont gardés sur le serveur de My Rafiqi et lus par son équipe.", "Help messages and reports you send are kept on My Rafiqi's server and read by its team.", "رسائل المساعدة والبلاغات التي ترسلها تُحفظ على خادم رفيقي ويقرؤها فريقه."), L("La photo de ta carte d'étudiant est envoyée à une IA (Claude, d'Anthropic) seulement si tu acceptes, à chaque photo. Sinon elle est lue sur ton appareil.", "The photo of your student card is sent to an AI (Claude, by Anthropic) only if you agree, for each photo. Otherwise it is read on your device.", "لا تُرسل صورة بطاقتك إلى ذكاء اصطناعي (Claude من Anthropic) إلا بموافقتك في كل مرة، وإلا فتُقرأ على جهازك."), L("Le texte libre écrit à l'assistant peut être envoyé à un service d'IA situé hors d'Algérie.", "Free text typed to the assistant may be sent to an AI service outside Algeria.", "قد يُرسل ما تكتبه للمساعد إلى خدمة ذكاء اصطناعي خارج الجزائر."), L("Si tu acceptes la lecture de ta carte par l'IA, la photo est envoyée à ce même service. My Rafiqi ne la garde pas ; ce service peut conserver ce qu'il reçoit jusqu'à 30 jours, plus longtemps en cas d'abus ou d'obligation légale.", "If you agree to have your card read by the AI, the photo is sent to that same service. My Rafiqi does not keep it; the service may keep what it receives for up to 30 days, longer in case of abuse or a legal duty.", "إذا وافقت على قراءة بطاقتك بالذكاء الاصطناعي، تُرسل الصورة إلى الخدمة نفسها. لا يحتفظ بها رفيقي، وقد تحتفظ الخدمة بما تتلقاه مدة تصل إلى 30 يوماً، وأكثر عند إساءة الاستعمال أو بموجب القانون."), L("Une demande publiée dans Mon Rafiqi est visible par les étudiants connectés, sous un pseudonyme, sans ton nom ni ton université. Elle est effacée avec ses réponses après 6 mois (accueil à l'arrivée : 24 h après le jour d'arrivée). Le numéro WhatsApp de ceux qui répondent n'est montré qu'à l'auteur.", "A request posted in My Rafiqi is visible to signed-in students, under a pseudonym, without your name or university. It is erased with its replies after 6 months (arrival pickup: 24 hours after the arrival day). The WhatsApp number of people who answer is shown only to its author.", "الطلب المنشور في «رفيقي» يراه الطلبة المسجلون فقط، باسم مستعار، دون اسمك أو جامعتك. يُمحى مع الردود بعد 6 أشهر (الاستقبال: بعد 24 ساعة من يوم الوصول). رقم واتساب من يردّ لا يظهر إلا لصاحب الطلب."), L("Si l'administration t'a ajouté, ton matricule, ton nom et ta date de naissance sont sur le serveur pour te connecter.", "If the administration added you, your student number, name and date of birth are on the server so you can log in.", "إذا أضافتك الإدارة، فإن رقم تسجيلك واسمك وتاريخ ميلادك محفوظة على الخادم لتسجيل دخولك."), L("Les cartes viennent de Google Maps et certaines photos d'Unsplash : ces services voient ton adresse IP.", "Maps come from Google Maps and some photos from Unsplash: those services see your IP address.", "الخرائط من Google Maps وبعض الصور من Unsplash: ترى هاتان الخدمتان عنوان IP الخاص بك."), L("Tu peux exporter ou supprimer tes données depuis ton profil.", "You can export or delete your data from your profile.", "يمكنك تصدير بياناتك أو حذفها من ملفك.")] },
      { title: L("Ce que My Rafiqi n'est pas", "What My Rafiqi is not", "ما ليس عليه رفيقي"), items: [L("Pas un service officiel de l'université ni de l'ONOU.", "Not an official service of the university or ONOU.", "ليس خدمة رسمية للجامعة أو الديوان."), L("Pas un conseil médical ou juridique.", "Not medical or legal advice.", "ليس استشارة طبية أو قانونية.")] },
    ],
    links: [{ href: "#moi", label: L("Gérer mes données", "Manage my data", "إدارة بياناتي") }],
  },
};
