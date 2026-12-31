/* made by tools/inclusion.py from the app: do not edit here */
const L = (fr, en, ar) => ({ fr, en, ar });
export const NEEDS = [
  {
    id: "mobility", icon: "wheel", title: L("Me déplacer", "Getting around", "التنقل"),
    ask: [
      L("Des cours et des examens au rez-de-chaussée ou dans une salle avec ascenseur.", "Classes and exams on the ground floor or in a room with a lift.", "دروس وامتحانات في الطابق الأرضي أو في قاعة بها مصعد."),
      L("Une chambre accessible en résidence universitaire, à demander avant l'attribution.", "An accessible room in the university residence, requested before rooms are assigned.", "غرفة مهيأة في الإقامة الجامعية، تُطلب قبل توزيع الغرف."),
      L("Du temps en plus entre deux cours éloignés.", "Extra time between two classes that are far apart.", "وقت إضافي للانتقال بين قاعتين متباعدتين."),
    ],
    phrases: [
      L("Est-ce qu'il y a une entrée sans escaliers ?", "Is there an entrance without stairs?", "هل يوجد مدخل بدون أدراج؟"),
      L("Pouvez-vous m'aider à monter, s'il vous plaît ?", "Could you help me get up there, please?", "هل يمكنك مساعدتي على الصعود من فضلك؟"),
    ],
  },
  {
    id: "sight", icon: "eye", title: L("Voir", "Seeing", "الرؤية"), setup: { scale: 150, contrast: true },
    ask: [
      L("Les supports de cours en fichier numérique, avant la séance.", "Course material as a digital file, before the class.", "دعائم الدروس في ملف رقمي قبل الحصة."),
      L("Des sujets d'examen en gros caractères, ou un lecteur et un secrétaire.", "Exam papers in large print, or a reader and a scribe.", "أسئلة امتحان بخط كبير، أو قارئ وكاتب مرافق."),
      L("Une place près du tableau et du temps supplémentaire.", "A seat near the board and extra time.", "مقعد قريب من السبورة ووقت إضافي."),
    ],
    phrases: [
      L("Je vois mal. Pouvez-vous me lire ce papier ?", "I can't see well. Could you read me this paper?", "بصري ضعيف. هل يمكنك أن تقرأ لي هذه الورقة؟"),
      L("Pouvez-vous me guider jusqu'au bureau ?", "Could you guide me to the office?", "هل يمكنك أن ترافقني إلى المكتب؟"),
    ],
  },
  {
    id: "hearing", icon: "ear", title: L("Entendre", "Hearing", "السمع"),
    ask: [
      L("Les consignes importantes et les changements de salle par écrit.", "Important instructions and room changes in writing.", "التعليمات المهمة وتغييرات القاعات كتابياً."),
      L("Une place face à l'enseignant, pour lire sur les lèvres.", "A seat facing the teacher, to lip-read.", "مقعد مقابل الأستاذ لقراءة الشفاه."),
      L("Une autre forme pour les examens oraux, ou la présence d'un interprète.", "Another format for oral exams, or an interpreter present.", "صيغة بديلة للامتحانات الشفهية أو حضور مترجم إشارة."),
    ],
    phrases: [
      L("J'entends mal. Pouvez-vous l'écrire ?", "I can't hear well. Could you write it down?", "سمعي ضعيف. هل يمكنك أن تكتب لي؟"),
      L("Regardez-moi quand vous parlez, je lis sur les lèvres.", "Look at me when you speak, I lip-read.", "انظر إليّ عندما تتكلم، أنا أقرأ الشفاه."),
    ],
  },
  {
    id: "speech", icon: "chat", title: L("Parler", "Speaking", "الكلام"),
    ask: [
      L("Répondre par écrit à la place d'une présentation orale.", "Answering in writing instead of an oral presentation.", "الإجابة كتابياً بدل العرض الشفهي."),
      L("Plus de temps pour les oraux, sans être interrompu.", "More time for orals, without being interrupted.", "وقت أطول في الشفهي دون مقاطعة."),
    ],
    phrases: [
      L("J'ai du mal à parler. Laissez-moi un moment, s'il vous plaît.", "Speaking is hard for me. Give me a moment, please.", "الكلام صعب عليّ. أمهلني لحظة من فضلك."),
      L("Je préfère vous répondre par écrit.", "I'd rather answer you in writing.", "أفضّل أن أجيبك كتابياً."),
    ],
  },
  {
    id: "learning", icon: "brain", title: L("Lire, me concentrer", "Reading, focusing", "القراءة والتركيز"), setup: { dyslexia: true, reduceMotion: true },
    ask: [
      L("Une salle calme et du temps supplémentaire aux examens.", "A quiet room and extra time in exams.", "قاعة هادئة ووقت إضافي في الامتحانات."),
      L("Les consignes découpées en étapes, par écrit.", "Instructions split into steps, in writing.", "تعليمات مقسمة إلى خطوات ومكتوبة."),
      L("Des pauses pendant les séances longues.", "Breaks during long sessions.", "فترات راحة أثناء الحصص الطويلة."),
    ],
    phrases: [
      L("Pouvez-vous répéter plus lentement ?", "Could you say that again, more slowly?", "هل يمكنك الإعادة ببطء أكثر؟"),
      L("J'ai besoin d'un endroit calme quelques minutes.", "I need a quiet place for a few minutes.", "أحتاج مكاناً هادئاً لبضع دقائق."),
    ],
  },
  {
    id: "health", icon: "heart", title: L("Maladie, santé mentale", "Illness, mental health", "مرض أو صحة نفسية"),
    ask: [
      L("Des absences justifiées pour les soins, avec un certificat médical.", "Excused absences for treatment, with a medical certificate.", "غيابات مبررة للعلاج بشهادة طبية."),
      L("Une session d'examen adaptée après une hospitalisation.", "An adapted exam session after a hospital stay.", "دورة امتحان مكيّفة بعد الإقامة في المستشفى."),
      L("Le droit de sortir pendant un cours pour prendre un traitement.", "Permission to step out of class to take medication.", "إمكانية الخروج من الحصة لأخذ الدواء."),
    ],
    phrases: [
      L("Je dois prendre mon traitement maintenant.", "I need to take my medication now.", "يجب أن آخذ دوائي الآن."),
      L("Je ne me sens pas bien. Où est le médecin ou l'infirmerie ?", "I don't feel well. Where is the doctor or the infirmary?", "لا أشعر أنني بخير. أين الطبيب أو العيادة؟"),
    ],
  },
];
export const FILE = [
  L("Demander un certificat médical récent qui décrit les besoins", "Get a recent medical certificate describing the needs", "استخرج شهادة طبية حديثة تصف الاحتياجات"),
  L("Algériens : se renseigner sur la carte de personne handicapée à la Direction de l'action sociale de la wilaya", "Algerian nationals: ask about the disability card at the wilaya's Social Action Directorate", "للجزائريين: استفسر عن بطاقة الشخص المعوق لدى مديرية النشاط الاجتماعي بالولاية"),
  L("Aller voir le chef de département ou la scolarité avant le début du semestre", "See the head of department or the registrar before the semester starts", "قابل رئيس القسم أو مصلحة التدريس قبل بداية السداسي"),
  L("Déposer la demande d'aménagement par écrit et garder une copie datée", "Submit the accommodation request in writing and keep a dated copy", "أودع طلب التكييف كتابياً واحتفظ بنسخة مؤرخة"),
  L("Résident en cité : demander une chambre accessible à la résidence", "Living on campus: ask the residence for an accessible room", "إن كنت مقيماً: اطلب غرفة مهيأة من الإقامة"),
  L("Vérifier la salle de chaque examen une semaine avant", "Check the room for each exam a week ahead", "تحقق من قاعة كل امتحان قبله بأسبوع"),
];
export const RIGHTS_H = [
  L("La loi n° 02-09 du 8 mai 2002 porte sur la protection et la promotion des personnes handicapées en Algérie, y compris leur accès à l'enseignement.", "Law 02-09 of 8 May 2002 covers the protection and promotion of persons with disabilities in Algeria, including access to education.", "القانون رقم 02-09 المؤرخ في 8 ماي 2002 يتعلق بحماية الأشخاص المعوقين وترقيتهم في الجزائر، بما في ذلك حقهم في التعليم."),
  L("L'Algérie a ratifié en 2009 la Convention de l'ONU relative aux droits des personnes handicapées, dont l'article 24 garantit l'accès à l'enseignement supérieur.", "Algeria ratified the UN Convention on the Rights of Persons with Disabilities in 2009. Its article 24 guarantees access to higher education.", "صادقت الجزائر سنة 2009 على اتفاقية الأمم المتحدة لحقوق الأشخاص ذوي الإعاقة، ومادتها 24 تضمن الوصول إلى التعليم العالي."),
  L("Ton diagnostic est une donnée de santé. Ne le donne qu'à qui en a besoin pour traiter ta demande.", "Your diagnosis is health data. Only give it to someone who needs it to handle your request.", "تشخيصك معطى صحي. لا تقدمه إلا لمن يحتاجه لمعالجة طلبك."),
];
export const PROBLEMS = [
  {
    id: "racism", icon: "shield", title: L("Racisme, insultes", "Racism, insults", "عنصرية أو إهانات"),
    now: [
      L("Mets-toi en sécurité d'abord. Tu n'as pas à répondre ni à convaincre.", "Get safe first. You don't have to answer back or convince anyone.", "كن في أمان أولاً. لست مضطراً للرد أو لإقناع أحد."),
      L("Note la date, le lieu, les mots exacts et les témoins. Garde les captures d'écran.", "Write down the date, place, exact words and witnesses. Keep screenshots.", "سجل التاريخ والمكان والكلام كما قيل والشهود. احتفظ بلقطات الشاشة."),
      L("Parles-en à une personne de confiance le jour même.", "Tell someone you trust the same day.", "تحدث إلى شخص تثق به في اليوم نفسه."),
    ],
    who: [
      L("À l'université : chef de département, puis le doyen ou le recteur, par écrit.", "At university: head of department, then the dean or rector, in writing.", "في الجامعة: رئيس القسم ثم العميد أو مدير الجامعة، كتابياً."),
      L("La loi n° 20-05 du 28 avril 2020 punit la discrimination et le discours de haine : une plainte est possible à la police, à la gendarmerie ou au parquet.", "Law 20-05 of 28 April 2020 punishes discrimination and hate speech: you can file a complaint with the police, the gendarmerie or the prosecutor.", "القانون 20-05 المؤرخ في 28 أفريل 2020 يعاقب على التمييز وخطاب الكراهية، ويمكنك تقديم شكوى لدى الشرطة أو الدرك أو النيابة."),
      L("Le Conseil national des droits de l'homme (CNDH) reçoit les plaintes pour atteinte aux droits.", "The National Human Rights Council (CNDH) receives complaints about rights violations.", "المجلس الوطني لحقوق الإنسان يستقبل الشكاوى المتعلقة بانتهاك الحقوق."),
    ],
    message: L("Bonjour, je souhaite signaler des propos ou un comportement discriminatoires à mon égard. Date : …  Lieu : …  Ce qui s'est passé : …  Témoins : …  Je demande une réponse écrite et des mesures pour que cela ne se reproduise pas.", "Hello, I wish to report discriminatory words or behaviour towards me. Date: …  Place: …  What happened: …  Witnesses: …  I am asking for a written answer and for measures so this does not happen again.", "السلام عليكم، أود الإبلاغ عن كلام أو تصرف تمييزي تجاهي. التاريخ: … المكان: … ما حدث: … الشهود: … أطلب رداً كتابياً واتخاذ إجراءات حتى لا يتكرر ذلك."),
  },
  {
    id: "housing", icon: "home", title: L("Refus de logement ou de service", "Refused housing or service", "رفض السكن أو الخدمة"),
    now: [
      L("Demande la raison du refus par message ou par écrit.", "Ask for the reason for the refusal by message or in writing.", "اطلب سبب الرفض برسالة أو كتابياً."),
      L("Ne paie jamais d'avance sans contrat et sans reçu, même sous pression.", "Never pay in advance without a contract and a receipt, even under pressure.", "لا تدفع مسبقاً أبداً دون عقد ووصل، حتى تحت الضغط."),
      L("Garde l'annonce, les messages et le nom de la personne.", "Keep the listing, the messages and the person's name.", "احتفظ بالإعلان والرسائل واسم الشخص."),
    ],
    who: [
      L("Résidence universitaire : la direction de la résidence, puis la direction des œuvres universitaires (ONOU).", "University residence: the residence management, then the university services office (ONOU).", "الإقامة الجامعية: إدارة الإقامة ثم الديوان الوطني للخدمات الجامعية."),
      L("Étranger : le service des étudiants étrangers de ton université, et ton ambassade.", "Foreign student: your university's international office, and your embassy.", "إن كنت أجنبياً: مصلحة الطلبة الأجانب بجامعتك وسفارتك."),
    ],
    message: L("Bonjour, ma demande a été refusée le … Pouvez-vous m'en indiquer le motif par écrit ? Je suis étudiant(e) à … et je peux fournir les documents nécessaires. Merci.", "Hello, my request was refused on … Could you give me the reason in writing? I am a student at … and can provide the necessary documents. Thank you.", "السلام عليكم، تم رفض طلبي بتاريخ … هل يمكنكم إعلامي بالسبب كتابياً؟ أنا طالب(ة) في … ويمكنني تقديم الوثائق اللازمة. شكراً."),
  },
  {
    id: "language", icon: "globe", title: L("On ne me comprend pas", "Nobody understands me", "لا أحد يفهمني"),
    now: [
      L("Demande qu'on t'écrive ce qu'il faut faire : un papier se traduit, une phrase rapide non.", "Ask them to write down what you need to do: paper can be translated, a quick sentence can't.", "اطلب أن يكتبوا لك المطلوب: الورقة تُترجم أما الكلام السريع فلا."),
      L("Ne signe rien que tu n'as pas compris. Tu peux demander à le lire plus tard.", "Don't sign anything you haven't understood. You can ask to read it later.", "لا توقع على ما لم تفهمه. يمكنك طلب قراءته لاحقاً."),
      L("Utilise les phrases de My Rafiqi, ou viens avec un étudiant qui parle les deux langues.", "Use My Rafiqi's phrases, or bring a student who speaks both languages.", "استعمل عبارات رفيقي أو اصطحب طالباً يتكلم اللغتين."),
    ],
    who: [
      L("Le tamazight est langue nationale et officielle avec l'arabe : tu peux demander quelqu'un qui le parle.", "Tamazight is a national and official language alongside Arabic: you can ask for someone who speaks it.", "الأمازيغية لغة وطنية ورسمية إلى جانب العربية، ويمكنك طلب من يتكلمها."),
      L("Le service des étudiants étrangers ou la scolarité peut souvent t'orienter en français ou en anglais.", "The international office or the registrar can often help in French or English.", "مصلحة الطلبة الأجانب أو مصلحة التدريس غالباً ما توجهك بالفرنسية أو الإنجليزية."),
    ],
    message: L("Bonjour, je maîtrise mal la langue utilisée. Pouvez-vous m'écrire les étapes et les documents à apporter ? Merci de votre patience.", "Hello, I don't speak this language well. Could you write down the steps and the documents I need to bring? Thank you for your patience.", "السلام عليكم، لا أتقن هذه اللغة جيداً. هل يمكنكم أن تكتبوا لي الخطوات والوثائق المطلوبة؟ شكراً على صبركم."),
  },
  {
    id: "faith", icon: "star", title: L("Ma religion, mes traditions", "My faith, my traditions", "ديني أو تقاليدي"),
    now: [
      L("Repère à l'avance les dates qui tombent sur un cours ou un examen.", "Spot in advance the dates that clash with a class or an exam.", "حدد مسبقاً التواريخ التي تتعارض مع حصة أو امتحان."),
      L("Fais ta demande tôt, par écrit, en proposant une solution (autre groupe, autre créneau).", "Ask early, in writing, and propose a solution (another group, another slot).", "قدم طلبك مبكراً وكتابياً مع اقتراح حل (فوج آخر أو توقيت آخر)."),
      L("Tu n'es pas obligé de parler de ta religion à quelqu'un qui te questionne.", "You don't have to discuss your religion with someone who questions you.", "لست ملزماً بالحديث عن دينك مع من يسألك."),
    ],
    who: [
      L("L'enseignant d'abord, puis le chef de département.", "The teacher first, then the head of department.", "الأستاذ أولاً ثم رئيس القسم."),
      L("Alimentation : la direction du restaurant universitaire, et la page « Manger » de My Rafiqi.", "Food: the university canteen management, and My Rafiqi's “Food” page.", "الأكل: إدارة المطعم الجامعي وصفحة «الأكل» في رفيقي."),
    ],
    message: L("Bonjour, j'ai une obligation personnelle le … qui coïncide avec … Serait-il possible de rejoindre un autre groupe ou de convenir d'un autre créneau ? Je m'engage à rattraper le travail. Merci.", "Hello, I have a personal obligation on … which clashes with … Would it be possible to join another group or agree on another slot? I will catch up on the work. Thank you.", "السلام عليكم، لدي التزام شخصي يوم … يتزامن مع … هل يمكنني الانضمام إلى فوج آخر أو الاتفاق على توقيت آخر؟ ألتزم بتدارك العمل. شكراً."),
  },
  {
    id: "study", icon: "cap", title: L("Traité différemment en cours", "Treated differently in class", "معاملة مختلفة في الدراسة"),
    now: [
      L("Demande à consulter ta copie et le barème. C'est la première chose à faire pour une note.", "Ask to see your exam paper and the marking scheme. For a mark, that is the first step.", "اطلب الاطلاع على ورقتك وسلم التنقيط. هذه أول خطوة في أمر العلامة."),
      L("Fais le recours dans le délai affiché par ta faculté : il est souvent très court.", "Appeal within the deadline posted by your faculty: it is often very short.", "قدم الطعن في الأجل المعلن بكليتك فهو غالباً قصير جداً."),
      L("Reste sur les faits : dates, notes, mots exacts.", "Stick to the facts: dates, marks, exact words.", "التزم بالوقائع: التواريخ والعلامات والكلام كما قيل."),
    ],
    who: [
      L("Le responsable du module, puis le chef de département, puis le vice-doyen chargé de la pédagogie.", "The module lead, then the head of department, then the vice-dean for teaching.", "مسؤول المقياس ثم رئيس القسم ثم نائب العميد المكلف بالبيداغوجيا."),
      L("Le délégué de ta promotion peut t'accompagner.", "Your class representative can go with you.", "يمكن لمندوب دفعتك أن يرافقك."),
    ],
    message: L("Bonjour, je souhaite consulter ma copie du module … passé le … ainsi que le barème, et déposer un recours dans les délais. Numéro d'étudiant : … Merci de m'indiquer la procédure.", "Hello, I would like to see my paper for the module … sat on … and the marking scheme, and to appeal within the deadline. Student number: … Please let me know the procedure.", "السلام عليكم، أود الاطلاع على ورقة امتحاني في مقياس … بتاريخ … وعلى سلم التنقيط، وتقديم طعن في الآجال. رقم الطالب: … أرجو إعلامي بالإجراء."),
  },
  {
    id: "alone", icon: "heart", title: L("Je me sens seul, exclu", "I feel alone or left out", "أشعر بالوحدة أو الإقصاء"),
    now: [
      L("C'est fréquent la première année, et ça ne dit rien de ta valeur.", "This is common in the first year, and it says nothing about your worth.", "هذا شائع في السنة الأولى ولا يقول شيئاً عن قيمتك."),
      L("Choisis une seule activité qui revient chaque semaine : club, sport, bénévolat.", "Pick one activity that happens every week: a club, a sport, volunteering.", "اختر نشاطاً واحداً يتكرر كل أسبوع: نادٍ أو رياضة أو تطوع."),
      L("Si ça dure ou si ça devient lourd, parle à un médecin ou à un psychologue. L'espace confidentiel est là aussi.", "If it lasts or gets heavy, talk to a doctor or a psychologist. The confidential space is here too.", "إن طال الأمر أو ثقل عليك فتحدث إلى طبيب أو أخصائي نفسي. والمساحة الآمنة هنا أيضاً."),
    ],
    who: [
      L("Les clubs, les associations d'étudiants de ton pays ou de ta région, la médecine universitaire.", "Clubs, student associations from your country or region, the university health service.", "النوادي، جمعيات طلبة بلدك أو منطقتك، والطب الجامعي."),
    ],
    message: L("Salut, je suis nouveau/nouvelle ici et j'aimerais rencontrer du monde. Est-ce que je peux venir à votre prochaine activité ?", "Hi, I'm new here and I'd like to meet people. Can I come to your next activity?", "مرحباً، أنا جديد(ة) هنا وأودّ التعرف على أشخاص. هل يمكنني الحضور في نشاطكم القادم؟"),
  },
];
export const NOTLEGAL = L("Information générale, pas un conseil juridique. Vérifie auprès de ton université ou d'un avocat avant une démarche importante.", "General information, not legal advice. Check with your university or a lawyer before any important step.", "معلومات عامة وليست استشارة قانونية. تحقق مع جامعتك أو محامٍ قبل أي إجراء مهم.");
