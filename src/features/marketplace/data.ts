import { L, type L3 } from "@/features/hub/kit";

export type Kind = "market" | "food" | "offer" | "activity" | "culture" | "job";
export type City = "oran" | "alger" | "constantine";
export type Group = "atelier" | "sport" | "culturel";

export interface Item {
  id: string;
  kind: Kind;
  /** Which of the three activity categories it belongs to. */
  group?: Group;
  city: City;
  emoji: string;
  title: L3;
  by: string;
  desc: L3;
  /** Price in DA; 0 is free. */
  price?: number;
  was?: number;
  /** Discount in percent. */
  off?: number;
  /** Date, opening hours or condition. */
  meta: L3;
  /** Places left, for activities and culture. */
  left?: number;
}

export const CITIES: { id: City; name: L3 }[] = [
  { id: "oran", name: L("Oran", "Oran", "وهران") },
  { id: "alger", name: L("Alger", "Algiers", "الجزائر") },
  { id: "constantine", name: L("Constantine", "Constantine", "قسنطينة") },
];

const daily = L("Tous les jours, 11h–22h", "Every day, 11am–10pm", "كل يوم، 11:00–22:00");
const lunch = L("Dim–jeu, 12h–15h", "Sun–Thu, 12–3pm", "الأحد–الخميس، 12:00–15:00");
const card = L("Sur carte d'étudiant", "With student card", "ببطاقة الطالب");

export const ITEMS: Item[] = [
  // Marketplace
  { id: "m1", kind: "market", city: "oran", emoji: "💻", title: L("Laptop i5, 8 Go, SSD 256", "Laptop i5, 8 GB, 256 SSD", "حاسوب محمول i5، 8 جيغا"), by: "Yacine B.", price: 48000, desc: L("Très bon état, batterie 4 h, chargeur inclus. Idéal pour les TP.", "Very good condition, 4 h battery, charger included. Great for lab work.", "حالة ممتازة، بطارية 4 ساعات، مع الشاحن."), meta: L("Publié il y a 2 h", "Posted 2 h ago", "نُشر منذ ساعتين") },
  { id: "m2", kind: "market", city: "oran", emoji: "📐", title: L("Calculatrice scientifique", "Scientific calculator", "آلة حاسبة علمية"), by: "Amina K.", price: 3200, desc: L("Utilisée un semestre, avec sa housse.", "Used one semester, with its case.", "استُعملت فصلاً واحداً، مع غطائها."), meta: L("Publié hier", "Posted yesterday", "نُشر أمس") },
  { id: "m3", kind: "market", city: "alger", emoji: "📚", title: L("Lot de livres d'analyse L1", "First-year calculus books", "كتب تحليل للسنة الأولى"), by: "Sofiane M.", price: 1800, desc: L("4 livres avec exercices corrigés.", "4 books with solved exercises.", "4 كتب مع تمارين محلولة."), meta: L("Publié il y a 5 h", "Posted 5 h ago", "نُشر منذ 5 ساعات") },
  { id: "m4", kind: "market", city: "oran", emoji: "🚲", title: L("Vélo de ville", "City bike", "دراجة هوائية"), by: "Ibrahim D.", price: 17500, desc: L("Freins neufs, antivol offert.", "New brakes, lock included.", "مكابح جديدة، مع قفل."), meta: L("Publié il y a 3 j", "Posted 3 days ago", "نُشر منذ 3 أيام") },
  { id: "m5", kind: "market", city: "constantine", emoji: "🛋️", title: L("Bureau + chaise", "Desk + chair", "مكتب وكرسي"), by: "Lina H.", price: 9500, desc: L("Départ de résidence, à récupérer avant fin janvier.", "Leaving residence, pick up before end of January.", "مغادرة الإقامة، الاستلام قبل نهاية جانفي."), meta: L("Publié il y a 1 j", "Posted 1 day ago", "نُشر منذ يوم") },
  { id: "m6", kind: "market", city: "alger", emoji: "🎓", title: L("Cours de français, 1 h", "French tutoring, 1 h", "درس فرنسية، ساعة"), by: "Meriem T.", price: 900, desc: L("Pour étudiants internationaux, niveau A1 à B2.", "For international students, levels A1 to B2.", "للطلبة الدوليين، من A1 إلى B2."), meta: L("Soirs et samedi", "Evenings and Saturday", "مساءً والسبت") },
  // Restaurants
  { id: "f1", kind: "food", city: "oran", emoji: "🍕", title: L("Menu pizza + boisson", "Pizza + drink menu", "بيتزا ومشروب"), by: "Dar El Bahia", price: 560, was: 800, off: 30, desc: L("Pizza au choix et boisson 33 cl. Options halal et végétariennes.", "Any pizza and a 33 cl drink. Halal and vegetarian options.", "بيتزا من اختيارك ومشروب. خيارات حلال ونباتية."), meta: daily },
  { id: "f2", kind: "food", city: "oran", emoji: "🥘", title: L("Couscous du vendredi", "Friday couscous", "كسكسي الجمعة"), by: "Table de Lalla", price: 675, was: 900, off: 25, desc: L("Couscous légumes et poulet, petit-lait offert.", "Vegetable and chicken couscous, buttermilk included.", "كسكسي بالخضر والدجاج مع اللبن."), meta: L("Vendredi, 12h–16h", "Friday, 12–4pm", "الجمعة، 12:00–16:00") },
  { id: "f3", kind: "food", city: "alger", emoji: "🌯", title: L("Formule chawarma", "Shawarma deal", "وجبة شاورما"), by: "Snack El Qods Blanc", price: 450, was: 750, off: 40, desc: L("Chawarma, frites et boisson.", "Shawarma, fries and a drink.", "شاورما وبطاطا ومشروب."), meta: lunch },
  { id: "f4", kind: "food", city: "constantine", emoji: "☕", title: L("Café + mille-feuille", "Coffee + mille-feuille", "قهوة وميلفاي"), by: "Café des Deux Ponts", price: 280, was: 350, off: 20, desc: L("Salle calme avec wifi et prises pour réviser.", "Quiet room with wifi and sockets for revising.", "قاعة هادئة مع ويفي للمراجعة."), meta: daily },
  { id: "f5", kind: "food", city: "oran", emoji: "🐟", title: L("Assiette de sardines", "Sardine plate", "طبق سردين"), by: "Le Petit Chalutier", price: 650, was: 1000, off: 35, desc: L("Sardines grillées, salade et pain.", "Grilled sardines, salad and bread.", "سردين مشوي وسلطة وخبز."), meta: lunch },
  { id: "f6", kind: "food", city: "alger", emoji: "🍛", title: L("Plat africain du jour", "African dish of the day", "طبق إفريقي"), by: "Chez Mama Awa", price: 600, was: 800, off: 25, desc: L("Riz wolof, mafé ou yassa selon le jour.", "Jollof, mafé or yassa depending on the day.", "أرز جولوف أو مافي أو ياسا حسب اليوم."), meta: daily },
  // Offers
  { id: "o1", kind: "offer", city: "oran", emoji: "📱", title: L("Forfait étudiant 40 Go", "40 GB student plan", "عرض طالب 40 جيغا"), by: "Waha Mobile", price: 1200, was: 2000, off: 40, desc: L("40 Go par mois, appels locaux illimités.", "40 GB a month, unlimited local calls.", "40 جيغا شهرياً ومكالمات محلية غير محدودة."), meta: card },
  { id: "o2", kind: "offer", city: "alger", emoji: "🖨️", title: L("Impression de mémoire", "Thesis printing", "طباعة المذكرة"), by: "Copie Express 16", price: 1500, was: 3000, off: 50, desc: L("Jusqu'à 100 pages, reliure comprise.", "Up to 100 pages, binding included.", "حتى 100 صفحة مع التجليد."), meta: card },
  { id: "o3", kind: "offer", city: "oran", emoji: "🏋️", title: L("Salle de sport, 1 mois", "Gym, 1 month", "قاعة رياضة، شهر"), by: "Atlas Fit", price: 1750, was: 2500, off: 30, desc: L("Accès complet, créneaux femmes le matin.", "Full access, women-only morning slots.", "دخول كامل، فترات صباحية للنساء."), meta: card },
  { id: "o4", kind: "offer", city: "constantine", emoji: "💇", title: L("Coiffure", "Haircut", "حلاقة"), by: "Studio Cirta", price: 420, was: 600, off: 30, desc: L("Coupe homme ou femme, sur rendez-vous.", "Any haircut, by appointment.", "قصة شعر بموعد."), meta: card },
  { id: "o5", kind: "offer", city: "alger", emoji: "👓", title: L("Lunettes de vue", "Prescription glasses", "نظارات طبية"), by: "Optique Lumière", price: 6000, was: 8000, off: 25, desc: L("Monture et verres simples, examen offert.", "Frame and single-vision lenses, free eye test.", "إطار وعدسات مع فحص مجاني."), meta: card },
  // Activities
  { id: "a1", kind: "activity", group: "sport", city: "oran", emoji: "⚽", title: L("Tournoi de foot inter-facs", "Inter-faculty football", "دورة كرة قدم بين الكليات"), by: "Club Sportif Campus", price: 0, left: 12, desc: L("Équipes mixtes de 7, inscription seul ou en groupe.", "Mixed 7-a-side teams, join alone or as a group.", "فرق من 7، فردياً أو جماعياً."), meta: L("Sam. 19 décembre, 14h", "Sat 19 December, 2pm", "السبت 19 ديسمبر، 14:00") },
  { id: "a2", kind: "activity", city: "oran", emoji: "🥾", title: L("Randonnée au Murdjadjo", "Murdjadjo hike", "خرجة إلى المرجاجو"), by: "Oran Randos", price: 500, left: 8, desc: L("3 h de marche, vue sur la baie, transport compris.", "3-hour walk, bay views, transport included.", "3 ساعات مشي مع النقل."), meta: L("Ven. 25 décembre, 8h", "Fri 25 December, 8am", "الجمعة 25 ديسمبر، 08:00") },
  { id: "a3", kind: "activity", city: "alger", emoji: "💬", title: L("Café des langues", "Language café", "مقهى اللغات"), by: "Polyglottes d'Alger", price: 0, left: 21, desc: L("Darija, français, anglais autour d'un thé.", "Darija, French and English over tea.", "دارجة وفرنسية وإنجليزية مع الشاي."), meta: L("Jeu. 17 décembre, 17h30", "Thu 17 December, 5:30pm", "الخميس 17 ديسمبر، 17:30") },
  { id: "a4", kind: "activity", city: "constantine", emoji: "💡", title: L("Hackathon étudiant", "Student hackathon", "هاكاثون طلابي"), by: "Cirta Code", price: 0, left: 34, desc: L("48 h pour prototyper une idée utile au campus.", "48 hours to prototype something useful for campus.", "48 ساعة لبناء فكرة تفيد الجامعة."), meta: L("8–10 janvier", "8–10 January", "8–10 جانفي") },
  { id: "s2", kind: "activity", group: "sport", city: "oran", emoji: "🏀", title: L("Tournoi de basket", "Basketball tournament", "دورة كرة السلة"), by: "USTO-MB · Club sportif", price: 0, left: 16, desc: L("Équipes de 5, tous niveaux. Inscris-toi seul, on te trouve une équipe.", "Teams of 5, all levels. Sign up alone and we find you a team.", "فرق من 5، كل المستويات. سجّل وحدك ونجد لك فريقاً."), meta: L("Sam. 9 janvier, 14h", "Sat 9 January, 2pm", "السبت 9 جانفي، 14:00") },
  { id: "s3", kind: "activity", group: "sport", city: "oran", emoji: "🏐", title: L("Tournoi de volley", "Volleyball tournament", "دورة الكرة الطائرة"), by: "Université Oran 1 · Sport", price: 0, left: 18, desc: L("Tournoi en salle, équipes de 6, filles et garçons.", "Indoor tournament, teams of 6, women and men.", "دورة في القاعة، فرق من 6، طالبات وطلبة."), meta: L("Sam. 16 janvier, 10h", "Sat 16 January, 10am", "السبت 16 جانفي، 10:00") },
  { id: "w1", kind: "activity", group: "atelier", city: "oran", emoji: "🎤", title: L("Atelier art de la parole", "Art of speaking workshop", "ورشة فن الإلقاء"), by: "Club Développement USTO", price: 0, left: 25, desc: L("Voix, posture, gestion du trac : apprends à présenter devant un public.", "Voice, posture, stage fright: learn to present in front of an audience.", "الصوت، الوقفة، التغلب على التوتر: تعلّم التقديم أمام الجمهور."), meta: L("Mar. 5 janvier, 16h", "Tue 5 January, 4pm", "الثلاثاء 5 جانفي، 16:00") },
  { id: "w2", kind: "activity", group: "atelier", city: "oran", emoji: "🗣️", title: L("Atelier art oratoire", "Public oratory workshop", "ورشة فن الخطابة"), by: "Club Débat Oran", price: 0, left: 20, desc: L("Construire un discours, argumenter et débattre, en arabe et en français.", "Build a speech, argue and debate, in Arabic and French.", "بناء خطاب، الحجاج والمناظرة، بالعربية والفرنسية."), meta: L("Jeu. 7 janvier, 16h", "Thu 7 January, 4pm", "الخميس 7 جانفي، 16:00") },
  { id: "w3", kind: "activity", group: "atelier", city: "oran", emoji: "🌱", title: L("Coaching personnel", "Personal coaching", "التدريب الشخصي"), by: "Espace Étudiant Oran 2", price: 0, left: 14, desc: L("Confiance en soi, organisation, gestion du temps et du stress.", "Self-confidence, organisation, managing time and stress.", "الثقة بالنفس، التنظيم، تسيير الوقت والضغط."), meta: L("Lun. 11 janvier, 15h", "Mon 11 January, 3pm", "الاثنين 11 جانفي، 15:00") },
  { id: "k1", kind: "activity", group: "culturel", city: "oran", emoji: "🏛️", title: L("La culture algérienne", "Algerian culture", "الثقافة الجزائرية"), by: "Étudiants du monde", price: 0, left: 40, desc: L("Histoire, musique, darija et vie de tous les jours, racontées par des étudiants algériens.", "History, music, darija and daily life, told by Algerian students.", "التاريخ، الموسيقى، الدارجة والحياة اليومية، يرويها طلبة جزائريون."), meta: L("Mer. 6 janvier, 14h", "Wed 6 January, 2pm", "الأربعاء 6 جانفي، 14:00") },
  { id: "k2", kind: "activity", group: "culturel", city: "oran", emoji: "🥘", title: L("La cuisine algérienne", "Algerian cooking", "المطبخ الجزائري"), by: "Club Culture USTO", price: 500, left: 15, desc: L("On cuisine ensemble couscous, karantika et makrout, puis on mange.", "We cook couscous, karantika and makrout together, then we eat.", "نطبخ معاً الكسكسي والكرنتيكة والمقروط ثم نأكل."), meta: L("Ven. 8 janvier, 11h", "Fri 8 January, 11am", "الجمعة 8 جانفي، 11:00") },
  { id: "k3", kind: "activity", group: "culturel", city: "oran", emoji: "🫖", title: L("Les traditions algériennes", "Algerian traditions", "التقاليد الجزائرية"), by: "Maison Wahrania", price: 0, left: 30, desc: L("Tenues, fêtes, Yennayer, thé et hospitalité : à découvrir et à partager.", "Dress, celebrations, Yennayer, tea and hospitality: discover and share.", "اللباس، الأعياد، يناير، الشاي والضيافة: اكتشف وشارك."), meta: L("Mar. 12 janvier, 15h", "Tue 12 January, 3pm", "الثلاثاء 12 جانفي، 15:00") },
  // Culture
  { id: "c1", kind: "culture", city: "oran", emoji: "🎶", title: L("Soirée raï acoustique", "Acoustic raï night", "سهرة راي"), by: "Maison Wahrania", price: 700, was: 1000, off: 30, left: 40, desc: L("Trois jeunes groupes oranais sur scène.", "Three young Oran bands on stage.", "ثلاث فرق وهرانية شابة."), meta: L("Sam. 26 décembre, 19h", "Sat 26 December, 7pm", "السبت 26 ديسمبر، 19:00") },
  { id: "c2", kind: "culture", city: "alger", emoji: "🕌", title: L("Visite guidée de la Casbah", "Casbah guided walk", "جولة في القصبة"), by: "Pas à Pas Alger", price: 400, left: 15, desc: L("2 h 30 avec un guide, en français ou en anglais.", "2.5 hours with a guide, in French or English.", "ساعتان ونصف مع مرشد."), meta: L("Sam. 19 décembre, 10h", "Sat 19 December, 10am", "السبت 19 ديسمبر، 10:00") },
  { id: "c3", kind: "culture", city: "constantine", emoji: "🎭", title: L("Nuit du malouf", "Malouf night", "ليلة المالوف"), by: "Diwan Cirta", price: 600, left: 27, desc: L("Musique andalouse de Constantine, présentée aux nouveaux venus.", "Constantine's Andalusian music, introduced for newcomers.", "موسيقى المالوف القسنطينية."), meta: L("Jeu. 31 décembre, 20h", "Thu 31 December, 8pm", "الخميس 31 ديسمبر، 20:00") },
  { id: "c4", kind: "culture", city: "oran", emoji: "🌍", title: L("Journée des cultures", "Cultures day", "يوم الثقافات"), by: "Étudiants du monde", price: 0, left: 120, desc: L("Plats, danses et tenues de 20 pays. Viens présenter le tien.", "Food, dance and dress from 20 countries. Come present yours.", "أطباق ورقص وأزياء من 20 بلداً."), meta: L("Mer. 13 janvier, 13h", "Wed 13 January, 1pm", "الأربعاء 13 جانفي، 13:00") },
  // Jobs
  { id: "j1", kind: "job", city: "oran", emoji: "🍽️", title: L("Serveur / serveuse, temps partiel", "Part-time waiter", "نادل بدوام جزئي"), by: "Dar El Bahia", price: 28000, desc: L("Service du soir, 20 h par semaine. Repas inclus, horaires adaptés aux examens.", "Evening shifts, 20 h a week. Meals included, hours adapted to exams.", "فترة مسائية، 20 ساعة أسبوعياً مع وجبة."), meta: L("Temps partiel · par mois", "Part-time · per month", "دوام جزئي · شهرياً") },
  { id: "j2", kind: "job", city: "alger", emoji: "💻", title: L("Stage développeur web", "Web developer internship", "تربص مطوّر ويب"), by: "Nakhla Digital", price: 35000, desc: L("6 mois, React et TypeScript, encadrement par un développeur senior.", "6 months, React and TypeScript, mentored by a senior developer.", "6 أشهر، React وTypeScript مع تأطير."), meta: L("Stage · par mois", "Internship · per month", "تربص · شهرياً") },
  { id: "j3", kind: "job", city: "oran", emoji: "🎧", title: L("Support client anglophone", "English-speaking support agent", "خدمة زبائن بالإنجليزية"), by: "Bahia Connect", price: 45000, desc: L("Anglais courant demandé, le français est un plus. Formation assurée.", "Fluent English required, French is a plus. Training provided.", "إنجليزية طليقة، التكوين مضمون."), meta: L("Soir et week-end · par mois", "Evenings and weekends · per month", "مساءً ونهاية الأسبوع · شهرياً") },
  { id: "j4", kind: "job", city: "constantine", emoji: "📖", title: L("Libraire étudiant", "Student bookseller", "بائع كتب"), by: "Librairie du Rocher", price: 25000, desc: L("Conseil en rayon et caisse, samedi inclus.", "Shop floor and till, Saturdays included.", "استقبال وصندوق، بما فيه السبت."), meta: L("Temps partiel · par mois", "Part-time · per month", "دوام جزئي · شهرياً") },
  { id: "j5", kind: "job", city: "alger", emoji: "🎨", title: L("Designer réseaux sociaux", "Social media designer", "مصمم لوسائل التواصل"), by: "Studio Zellige", price: 30000, desc: L("Visuels et vidéos courtes, en télétravail. Portfolio demandé.", "Visuals and short videos, remote. Portfolio required.", "تصاميم وفيديوهات قصيرة عن بعد."), meta: L("Freelance · par mois", "Freelance · per month", "عمل حر · شهرياً") },
  { id: "j6", kind: "job", city: "oran", emoji: "🔬", title: L("Assistant de laboratoire", "Lab assistant", "مساعد مخبر"), by: "Labo El Amal", price: 32000, desc: L("Pour étudiants en biologie ou chimie, stage conventionné possible.", "For biology or chemistry students, can count as an internship.", "لطلبة البيولوجيا أو الكيمياء."), meta: L("Stage · par mois", "Internship · per month", "تربص · شهرياً") },
];

/** Free Unsplash photos (Unsplash licence), served from Unsplash's image CDN. */
const IDS: Record<string, string> = {
  m1: "1496181133206-80ce9b88a853", m2: "1648201637025-1c77b9be3013", m3: "1495446815901-a7297e633e8d",
  m4: "1523740856324-f2ce89135981", m5: "1688578735427-994ecdea3ea4", m6: "1580894732444-8ecded7900cd",
  f1: "1513104890138-7c749659a591", f2: "1541518763669-27fef04b14ea", f3: "1719282431565-3b30bb7d2658",
  f4: "1515823662972-da6a2e4d3002", f5: "1600699899970-b1c9fadd8f9e", f6: "1665332195309-9d75071138f0",
  o1: "1512428559087-560fa5ceab42", o2: "1612815154858-60aa4c59eaa6", o3: "1534438327276-14e5300c3a48",
  o4: "1605497788044-5a32c7078486", o5: "1614715838608-dd527c46231d",
  a1: "1431324155629-1a6deb1dec8d", a2: "1629185752152-fe65698ddee4", a3: "1543269865-cbf427effbad", a4: "1563461660947-507ef49e9c47",
  j1: "1710082936223-9f60e6842a3e", j2: "1498050108023-c5249f4df085", j3: "1766066014237-00645c74e9c6",
  j4: "1571075002844-e5180c614639", j5: "1626785774625-ddcddc3445e9", j6: "1579165466949-3180a3d056d5",
  s2: "1546519638-68e109498ffc", s3: "1612872087720-bb876e2e67d1",
  w1: "1475721027785-f74eccf877e2", w2: "1505373877841-8d25f7d46678", w3: "1552664730-d307ca884978",
  k1: "1631995872935-d964797502e0", k2: "1541518763669-27fef04b14ea", k3: "1539020140153-e479b8c22e70",
  c1: "1499364615650-ec38552f4f34", c2: "1631995872935-d964797502e0", c3: "1580153511182-6cc5b662292a", c4: "1523240795612-9a054b0db644",
};

export const hasPhoto = (id: string) => id in IDS;

export const photoUrl = (id: string, width: number) => `https://images.unsplash.com/photo-${IDS[id]}?auto=format&fit=crop&w=${width}&q=70`;

/** Made-up listings that show what the page will look like. Those added on this device by a business account are not. */
export const isSample = (it: Item) => ITEMS.some((x) => x.id === it.id);
