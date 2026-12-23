import type { Lang } from "@/lib/types";

const fr = {
  "su.title": "Rejoindre My Rafiqi",
  "su.sub": "Choisis comment tu veux entrer. Tu pourras changer plus tard.",
  "su.o1": "Avec ma carte d'étudiant", "su.o1d": "Scanne le QR Code de ta carte : tes informations sont lues, sans rien saisir.", "su.o1b": "Compte vérifié",
  "su.o2": "Sans carte pour l'instant", "su.o2d": "Remplis un court formulaire. Tu scanneras ta carte plus tard, depuis ton profil.", "su.o2b": "Compte non vérifié",
  "su.o3": "Je visite", "su.o3d": "Découvre l'application sans compte, avec un accès limité.", "su.o3b": "Visiteur",
  "su.back": "Retour", "su.cancel": "Annuler",
  "su.local": "Pour l'instant, ton compte reste sur cet appareil : pas de mot de passe, e-mail non vérifié.",
  "su.promise": "My Rafiqi ne déduit jamais ton origine, ta communauté ou ta religion à partir de ta carte.",

  "sc.title": "Scanne ta carte d'étudiant",
  "sc.help": "Place toute la carte dans le cadre, à plat, nette et sans reflet.",
  "sc.start": "Activer la caméra", "sc.stop": "Arrêter la caméra",
  "sc.privacy": "L'image de la caméra reste sur ton téléphone : elle est analysée ici et jamais envoyée.",
  "sc.upload": "Importer une photo de la carte",
  "sc.capture": "Prendre la photo", "sc.qrRead": "QR lu. Cadre toute la carte puis touche « Prendre la photo ».",
  "cr.help": "Fais glisser les 4 points sur les coins de la carte, puis lance la lecture.", "cr.read": "Lire la carte", "cr.rotate": "Pivoter", "cr.retake": "Reprendre la photo", "cr.corner": "Coin {n} : flèches pour le déplacer",
  "sc.noCard": "Je n'ai rien pu lire. Vérifie que les 4 points sont sur les coins et que la carte est à l'endroit (Pivoter), ou reprends une photo plus nette.",
  "sc.ocrFailed": "La lecture n'a pas pu démarrer. Vérifie ta connexion et réessaie, ou utilise le formulaire.",
  "sc.noCamera": "Caméra indisponible. Tu peux importer une photo du QR Code ou utiliser le formulaire.",
  "sc.denied": "Accès à la caméra refusé. Autorise-la dans ton navigateur, ou importe une photo.",
  "sc.insecure": "La caméra demande une connexion sécurisée (https).",
  "sc.scanning": "Recherche du QR Code…",
  "sc.noQr": "Aucun QR Code lu dans cette image. Essaie avec une photo plus nette.",
  "sc.form": "Utiliser le formulaire à la place",
  "sc.frame": "Aperçu de la caméra",
  "sc.busy": "La caméra est occupée ou a été coupée. Ferme les autres applications qui l'utilisent, puis réessaie.",
  "sc.torch": "Lampe", "sc.reading": "Lecture de l'image…",
  "sc.tips": "Carte entière dans le cadre, sans reflet, puis prends la photo.", "sc.auto": "La photo se prend toute seule.", "sc.hold": "Carte détectée, ne bouge pas…", "sc.badFile": "Ce fichier n'est pas une image lisible. Choisis une photo JPG ou PNG.", "cr.found": "Carte trouvée. Si la lecture est fausse, place les 4 points sur les coins et relance.",

  "rv.title": "Voici ce que j'ai lu sur ta carte",
  "rv.printed": "Lu sur le texte imprimé : la lecture peut se tromper. Vérifie chaque lettre et chaque chiffre.",
  "rv.empty": "Je n'ai pas pu lire ton nom ou ton matricule dans ce QR Code.",
  "rv.opaque": "Ce QR Code ne contient pas d'informations lisibles directement. Il pointe sans doute vers le site de ton université.",
  "rv.link": "Ce QR Code est un lien vers {host}. My Rafiqi ne l'ouvre pas.",
  "rv.confirm": "C'est bien moi, continuer", "rv.retry": "Scanner à nouveau",
  "rv.lastName": "Nom", "rv.firstName": "Prénom", "rv.matricule": "Matricule", "rv.university": "Université", "rv.field": "Filière", "rv.level": "Niveau",
  "rv.kept": "My Rafiqi ne garde que ces champs. Le lieu et la date de naissance ne sont pas conservés.",
  "rv.useForm": "Compléter avec le formulaire",
  "rv.edit": "Vérifie chaque champ et corrige-le si besoin.", "rv.raw": "Voir le contenu du QR Code",

  "vf.checking": "Vérification auprès de l'université…",
  "vf.unreachable": "L'université n'a pas répondu. Ton compte est créé, la vérification sera retentée.",
  "vf.rejected": "Cette carte n'a pas été reconnue par l'université. Vérifie ton QR Code ou utilise le formulaire.",

  "fm.title": "Créer mon compte sans carte",
  "fm.sub": "Quelques informations suffisent. Tu pourras vérifier ton compte plus tard avec ta carte.",
  "fm.lastName": "Nom", "fm.firstName": "Prénom", "fm.matricule": "Matricule universitaire", "fm.email": "Adresse e-mail", "fm.birth": "Date de naissance",
  "fm.submit": "Créer mon compte",
  "fm.why": "Pourquoi ces informations ?",
  "fm.whyText": "Elles servent à te reconnaître et, plus tard, à les rapprocher de ta carte pour vérifier ton compte. Elles restent sur cet appareil.",
  "fm.errReq": "Ce champ est obligatoire.", "fm.errEmail": "Adresse e-mail invalide.", "fm.errBirth": "Date de naissance invalide.",
  "fm.errMat": "4 à 20 caractères : lettres, chiffres, / ou -.",

  "dn.title": "Ton compte est créé", "dn.status": "Statut du compte",
  "dn.assistant": "Continuer avec l'assistant", "dn.space": "Aller à mon espace",
  "st.verified": "Étudiant vérifié", "st.pending": "Carte validée", "st.unverified": "Étudiant non vérifié", "st.visitor": "Visiteur",

  "up.title": "Vérifier mon compte avec ma carte",
  "up.text": "Scanne le QR Code de ta carte pour compléter la vérification.",
  "up.btn": "Scanner ma carte",
  "up.account": "Compte",

  "vi.title": "Accès visiteur",
  "vi.text": "Tu peux consulter la carte, les actualités, les avantages et le règlement. Les alertes personnelles, le calendrier, les contacts des professeurs et ton parcours demandent un compte.",
  "vi.go": "Entrer comme visiteur",
  "vi.create": "Créer un compte",
  "vi.banner": "Accès visiteur : certaines sections demandent un compte.",
} as const;

export type SKey = keyof typeof fr;
type Dict = Record<SKey, string>;

const en: Dict = {
  "su.title": "Join My Rafiqi", "su.sub": "Choose how you want to come in. You can change it later.",
  "su.o1": "With my student card", "su.o1d": "Scan your card's QR code: your details are read, nothing to type.", "su.o1b": "Verified account",
  "su.o2": "Without a card for now", "su.o2d": "Fill in a short form. You'll scan your card later from your profile.", "su.o2b": "Unverified account",
  "su.o3": "I'm just visiting", "su.o3d": "Explore the app without an account, with limited access.", "su.o3b": "Visitor",
  "su.back": "Back", "su.cancel": "Cancel",
  "su.local": "For now your account stays on this device: no password, e-mail not verified.",
  "su.promise": "My Rafiqi never infers your origin, community or religion from your card.",

  "sc.title": "Scan your student card", "sc.help": "Put the whole card in the frame, flat, sharp and without glare.",
  "sc.start": "Turn on the camera", "sc.stop": "Stop the camera",
  "sc.privacy": "The camera image stays on your phone: it is analysed here and never sent.",
  "sc.upload": "Upload a photo of the card",
  "sc.capture": "Take the photo", "sc.qrRead": "QR read. Frame the whole card, then tap “Take the photo”.",
  "cr.help": "Drag the 4 points onto the corners of the card, then read it.", "cr.read": "Read the card", "cr.rotate": "Rotate", "cr.retake": "Retake the photo", "cr.corner": "Corner {n}: use the arrow keys to move it",
  "sc.noCard": "I couldn't read anything. Check that the 4 points are on the corners and the card is upright (Rotate), or take a sharper photo.",
  "sc.ocrFailed": "Reading could not start. Check your connection and try again, or use the form.",
  "sc.noCamera": "Camera unavailable. You can upload a photo of the QR code or use the form.",
  "sc.denied": "Camera access denied. Allow it in your browser, or upload a photo.",
  "sc.insecure": "The camera needs a secure connection (https).",
  "sc.scanning": "Looking for the QR code…",
  "sc.noQr": "No QR code found in this image. Try a sharper photo.",
  "sc.form": "Use the form instead", "sc.frame": "Camera preview",
  "sc.busy": "The camera is busy or was interrupted. Close other apps using it, then try again.",
  "sc.torch": "Torch", "sc.reading": "Reading the image…",
  "sc.tips": "Whole card in the frame, no glare, then take the photo.", "sc.auto": "The photo takes itself.", "sc.hold": "Card detected, hold still…", "sc.badFile": "This file is not a readable picture. Choose a JPG or PNG photo.", "cr.found": "Card found. If the reading is wrong, put the 4 points on the corners and read again.",

  "rv.title": "Here's what I read on your card",
  "rv.printed": "Read from the printed text: it can be wrong. Check every letter and digit.",
  "rv.empty": "I couldn't read your name or student number in this QR code.",
  "rv.opaque": "This QR code has no directly readable details. It probably points to your university's website.",
  "rv.link": "This QR code is a link to {host}. My Rafiqi does not open it.",
  "rv.confirm": "That's me, continue", "rv.retry": "Scan again",
  "rv.lastName": "Last name", "rv.firstName": "First name", "rv.matricule": "Student number", "rv.university": "University", "rv.field": "Field", "rv.level": "Level",
  "rv.kept": "My Rafiqi only keeps these fields. Place and date of birth are not kept.",
  "rv.useForm": "Complete with the form",
  "rv.edit": "Check each field and correct it if needed.", "rv.raw": "Show the QR code content",

  "vf.checking": "Checking with the university…",
  "vf.unreachable": "The university didn't answer. Your account is created and verification will be retried.",
  "vf.rejected": "This card wasn't recognised by the university. Check your QR code or use the form.",

  "fm.title": "Create my account without a card", "fm.sub": "A few details are enough. You can verify your account later with your card.",
  "fm.lastName": "Last name", "fm.firstName": "First name", "fm.matricule": "Student number", "fm.email": "E-mail address", "fm.birth": "Date of birth",
  "fm.submit": "Create my account", "fm.why": "Why these details?",
  "fm.whyText": "They let us recognise you and, later, match them to your card to verify your account. They stay on this device.",
  "fm.errReq": "This field is required.", "fm.errEmail": "Invalid e-mail address.", "fm.errBirth": "Invalid date of birth.",
  "fm.errMat": "4 to 20 characters: letters, digits, / or -.",

  "dn.title": "Your account is created", "dn.status": "Account status",
  "dn.assistant": "Continue with the assistant", "dn.space": "Go to my space",
  "st.verified": "Verified student", "st.pending": "Card validated", "st.unverified": "Unverified student", "st.visitor": "Visitor",

  "up.title": "Verify my account with my card", "up.text": "Scan your card's QR code to complete verification.", "up.btn": "Scan my card", "up.account": "Account",

  "vi.title": "Visitor access",
  "vi.text": "You can browse the map, news, benefits and rules. Personal alerts, the calendar, professors' contacts and your journey need an account.",
  "vi.go": "Enter as a visitor", "vi.create": "Create an account",
  "vi.banner": "Visitor access: some sections need an account.",
};

const ar: Dict = {
  "su.title": "انضم إلى رفيقي", "su.sub": "اختر كيف تريد الدخول. يمكنك التغيير لاحقاً.",
  "su.o1": "ببطاقة الطالب", "su.o1d": "امسح رمز QR الموجود على بطاقتك: تُقرأ معلوماتك دون أن تكتب شيئاً.", "su.o1b": "حساب موثَّق",
  "su.o2": "بدون بطاقة حالياً", "su.o2d": "املأ استمارة قصيرة. ستمسح بطاقتك لاحقاً من ملفك الشخصي.", "su.o2b": "حساب غير موثَّق",
  "su.o3": "أزور فقط", "su.o3d": "اكتشف التطبيق دون حساب مع وصول محدود.", "su.o3b": "زائر",
  "su.back": "رجوع", "su.cancel": "إلغاء",
  "su.local": "حالياً يبقى حسابك على هذا الجهاز: بلا كلمة مرور، والبريد غير مؤكَّد.",
  "su.promise": "لا تستنتج رفيقي أبداً أصلك أو انتماءك أو دينك من بطاقتك.",

  "sc.title": "امسح بطاقة الطالب", "sc.help": "ضع البطاقة كاملة داخل الإطار، مسطّحة وواضحة وبلا انعكاس.",
  "sc.start": "تشغيل الكاميرا", "sc.stop": "إيقاف الكاميرا",
  "sc.privacy": "صورة الكاميرا تبقى على هاتفك: تُحلَّل هنا ولا تُرسَل أبداً.",
  "sc.upload": "رفع صورة للبطاقة",
  "sc.capture": "التقاط الصورة", "sc.qrRead": "تمت قراءة الرمز. ضع البطاقة كاملة ثم اضغط «التقاط الصورة».",
  "cr.help": "اسحب النقاط الأربع إلى زوايا البطاقة ثم اقرأها.", "cr.read": "قراءة البطاقة", "cr.rotate": "تدوير", "cr.retake": "إعادة التصوير", "cr.corner": "الزاوية {n}: حرّكها بأسهم لوحة المفاتيح",
  "sc.noCard": "لم أستطع القراءة. تأكد أن النقاط الأربع على الزوايا وأن البطاقة معتدلة (تدوير)، أو التقط صورة أوضح.",
  "sc.ocrFailed": "تعذّر بدء القراءة. تحقق من الاتصال وأعد المحاولة، أو استعمل الاستمارة.",
  "sc.noCamera": "الكاميرا غير متاحة. يمكنك رفع صورة للرمز أو استعمال الاستمارة.",
  "sc.denied": "تم رفض الوصول إلى الكاميرا. اسمح به في المتصفح أو ارفع صورة.",
  "sc.insecure": "تتطلب الكاميرا اتصالاً آمناً (https).",
  "sc.scanning": "جارٍ البحث عن الرمز…",
  "sc.noQr": "لم يُعثر على رمز QR في هذه الصورة. جرّب صورة أوضح.",
  "sc.form": "استعمل الاستمارة بدلاً من ذلك", "sc.frame": "معاينة الكاميرا",
  "sc.busy": "الكاميرا مشغولة أو انقطعت. أغلق التطبيقات الأخرى التي تستعملها ثم أعد المحاولة.",
  "sc.torch": "المصباح", "sc.reading": "جارٍ قراءة الصورة…",
  "sc.tips": "البطاقة كاملة داخل الإطار وبلا انعكاس، ثم التقط الصورة.", "sc.auto": "تُلتقط الصورة تلقائياً.", "sc.hold": "تم العثور على البطاقة، لا تتحرك…", "sc.badFile": "هذا الملف ليس صورة مقروءة. اختر صورة JPG أو PNG.", "cr.found": "تم العثور على البطاقة. إذا كانت القراءة خاطئة ضع النقاط الأربع على الزوايا وأعد القراءة.",

  "rv.title": "هذا ما قرأته على بطاقتك",
  "rv.printed": "قُرئ من النص المطبوع وقد تكون فيه أخطاء. تحقق من كل حرف ورقم.",
  "rv.empty": "لم أستطع قراءة اسمك أو رقم تسجيلك في هذا الرمز.",
  "rv.opaque": "لا يحتوي هذا الرمز على معلومات مقروءة مباشرة. ربما يشير إلى موقع جامعتك.",
  "rv.link": "هذا الرمز رابط نحو {host}. رفيقي لا تفتحه.",
  "rv.confirm": "هذا أنا، تابع", "rv.retry": "امسح مجدداً",
  "rv.lastName": "اللقب", "rv.firstName": "الاسم", "rv.matricule": "رقم التسجيل", "rv.university": "الجامعة", "rv.field": "التخصص", "rv.level": "المستوى",
  "rv.kept": "تحتفظ رفيقي بهذه الحقول فقط. لا يُحفَظ مكان الميلاد ولا تاريخه.",
  "rv.useForm": "الإكمال بالاستمارة",
  "rv.edit": "تحقق من كل حقل وصحّحه عند الحاجة.", "rv.raw": "عرض محتوى الرمز",

  "vf.checking": "جارٍ التحقق لدى الجامعة…",
  "vf.unreachable": "لم تردّ الجامعة. تم إنشاء حسابك وسيُعاد التحقق لاحقاً.",
  "vf.rejected": "لم تتعرّف الجامعة على هذه البطاقة. تحقق من الرمز أو استعمل الاستمارة.",

  "fm.title": "إنشاء حسابي بدون بطاقة", "fm.sub": "بضع معلومات تكفي. يمكنك توثيق حسابك لاحقاً ببطاقتك.",
  "fm.lastName": "اللقب", "fm.firstName": "الاسم", "fm.matricule": "رقم التسجيل الجامعي", "fm.email": "البريد الإلكتروني", "fm.birth": "تاريخ الميلاد",
  "fm.submit": "إنشاء حسابي", "fm.why": "لماذا هذه المعلومات؟",
  "fm.whyText": "تُستعمل للتعرّف عليك ولاحقاً لمطابقتها مع بطاقتك لتوثيق حسابك. تبقى على هذا الجهاز.",
  "fm.errReq": "هذا الحقل إجباري.", "fm.errEmail": "بريد إلكتروني غير صالح.", "fm.errBirth": "تاريخ ميلاد غير صالح.",
  "fm.errMat": "من 4 إلى 20 حرفاً: حروف وأرقام أو / أو -.",

  "dn.title": "تم إنشاء حسابك", "dn.status": "حالة الحساب",
  "dn.assistant": "المتابعة مع المساعد", "dn.space": "الذهاب إلى فضائي",
  "st.verified": "طالب موثَّق", "st.pending": "بطاقة مقبولة", "st.unverified": "طالب غير موثَّق", "st.visitor": "زائر",

  "up.title": "توثيق حسابي ببطاقتي", "up.text": "امسح رمز QR الخاص ببطاقتك لإتمام التوثيق.", "up.btn": "امسح بطاقتي", "up.account": "الحساب",

  "vi.title": "وصول الزائر",
  "vi.text": "يمكنك تصفح الخريطة والأخبار والمزايا والقوانين. التنبيهات الشخصية والتقويم وبريد الأساتذة ومسارك تتطلب حساباً.",
  "vi.go": "الدخول كزائر", "vi.create": "إنشاء حساب",
  "vi.banner": "وصول الزائر: بعض الأقسام تتطلب حساباً.",
};

const DICTS: Record<Lang, Dict> = { fr: fr as Dict, en, ar };

export function ts(lang: Lang, key: SKey, vars?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? DICTS.fr[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
