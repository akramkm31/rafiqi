import type { Lang } from "@/lib/types";

/** UI strings for the student hub (map, alerts, calendar, professors, benefits, news, activities, rules). */
const fr = {
  "g.space": "Mon espace", "g.campus": "Campus", "g.univ": "Université", "g.me": "Moi",
  "n.map": "Carte et position", "n.alerts": "Alertes", "n.calendar": "Calendrier", "n.news": "Quoi de neuf ?",
  "n.activities": "Sorties et activités", "n.profs": "Professeurs", "n.benefits": "Avantages", "n.rules": "Règlement",
  "n.more": "Plus", "more.title": "Toutes les sections", "common.close": "Fermer", "common.cancel": "Annuler",

  "bell.title": "Notifications", "bell.open": "Ouvrir les notifications", "bell.none": "Aucune notification.",
  "bell.markAll": "Tout marquer comme lu", "bell.unread": "{n} non lue(s)", "bell.seeAll": "Voir toutes les alertes",

  "demo.banner": "Données d'exemple : ton université n'est pas encore connectée à My Rafiqi. Tes propres échéances, événements et contacts, eux, sont bien réels.",
  "demo.badge": "Exemple", "demo.hide": "Masquer les exemples", "demo.show": "Afficher les exemples",
  "demo.toggle": "Afficher les données d'exemple", "demo.toggleNote": "Contenus fictifs pour montrer à quoi ressemblera la plateforme.",

  "map.title": "Carte et position",
  "map.sub": "Trouve les universités, résidences, restaurants, bibliothèques et services de santé autour de toi.",
  "map.privacy": "Pour afficher la carte, ton navigateur contacte OpenStreetMap, et My Rafiqi y cherche les lieux de la zone affichée. Si tu actives ta position, elle sert à centrer la carte : seule une zone approximative est envoyée au serveur, et rien n'est enregistré.",
  "map.enable": "Afficher la carte", "map.locate": "Me localiser", "map.locating": "Localisation en cours…",
  "map.search": "Chercher dans cette zone", "map.searching": "Recherche en cours…",
  "map.zoomIn": "Zoome un peu (niveau quartier ou ville) pour chercher des lieux.",
  "map.denied": "Position refusée. Tu peux quand même explorer la carte et chercher dans la zone affichée.",
  "map.unavailable": "Ta position n'est pas disponible sur cet appareil.",
  "map.error": "La recherche n'a pas abouti. Réessaie dans un instant.", "map.retry": "Réessayer",
  "map.none": "Aucun lieu trouvé dans cette zone.", "map.mapLabel": "Carte interactive",
  "map.around": "Autour de ma position", "map.aroundCenter": "Autour du centre de la carte",
  "map.localTitle": "Infos utiles près de toi", "map.nearest": "Le plus proche", "map.noneOf": "Aucun dans la zone",
  "map.filters": "Catégories", "map.open": "Ouvrir dans OpenStreetMap", "map.unnamed": "Lieu sans nom",
  "map.results": "{n} lieux", "map.you": "Ma position", "map.listTitle": "Lieux trouvés",
  "c.campus": "Universités", "c.housing": "Résidences", "c.food": "Restaurants et cafés", "c.library": "Bibliothèques", "c.health": "Santé",

  "map.city": "Ville", "map.searchName": "Rechercher", "map.searchHint": "Nom, cuisine, rue…", "map.more": "Afficher plus",
  "map.directions": "Itinéraire", "map.call": "Appeler", "map.website": "Site web", "map.address": "Adresse", "map.hours": "Horaires",
  "map.stale": "Le service de cartes ne répond pas : voici les dernières données enregistrées.",
  "map.truncated": "Zone très dense : zoome puis relance la recherche pour tout voir.",
  "map.dataDate": "Mise à jour : {d}.",
"map.dataNote": "Données © contributeurs OpenStreetMap. La liste peut être incomplète et les horaires ne pas être à jour.",
  "k.restaurant": "Restaurant", "k.fast_food": "Restauration rapide", "k.cafe": "Café", "k.university": "Université", "k.college": "Institut",
  "k.library": "Bibliothèque", "k.pharmacy": "Pharmacie", "k.hospital": "Hôpital", "k.clinic": "Clinique", "k.dormitory": "Résidence",

  "al.title": "Alertes", "al.sub": "Annonces, échéances d'inscription, examens et démarches administratives.",
  "al.all": "Toutes", "al.unread": "Non lues", "al.announce": "Annonces", "al.deadline": "Échéances", "al.exam": "Examens", "al.admin": "Administratif",
  "al.markRead": "Marquer comme lu", "al.new": "Nouveau", "al.today": "Aujourd'hui", "al.tomorrow": "Demain",
  "al.in": "Dans {n} jours", "al.ago": "Il y a {n} jours", "al.empty": "Aucune alerte.",
  "al.mineTitle": "Tes échéances", "al.mineText": "Ajoute tes examens et dates limites dans le calendrier : elles apparaissent ici et dans tes notifications.",
  "al.goCal": "Ouvrir le calendrier", "al.filter": "Filtrer les alertes",

  "cal.title": "Calendrier universitaire", "cal.sub": "Activités de la semaine, sport, événements académiques et dates importantes.",
  "cal.today": "Aujourd'hui", "cal.prev": "Mois précédent", "cal.next": "Mois suivant", "cal.week": "Cette semaine",
  "cal.noEvents": "Rien de prévu ce jour.", "cal.weekEmpty": "Rien de prévu cette semaine.",
  "cal.add": "Ajouter un événement", "cal.fTitle": "Titre", "cal.fDate": "Date", "cal.fTime": "Heure (facultatif)", "cal.fType": "Type",
  "cal.save": "Enregistrer", "cal.delete": "Supprimer", "cal.mine": "Ajouté par toi", "cal.legend": "Types d'événements",
  "cal.on": "Le {date}", "cal.count": "{n} événement(s)", "cal.grid": "Calendrier du mois",
  "t.class": "Cours", "t.exam": "Examen", "t.deadline": "Échéance", "t.sport": "Sport", "t.culture": "Culture", "t.academic": "Académique", "t.revision": "Révision",

  "pf.title": "Contacter les professeurs", "pf.sub": "Retrouve les enseignants de ton département et écris-leur par e-mail.",
  "pf.search": "Rechercher un nom ou un département", "pf.allDepts": "Tous les départements",
  "pf.email": "Écrire un e-mail", "pf.copy": "Copier l'adresse", "pf.copied": "Adresse copiée", "pf.fake": "Adresse fictive : exemple seulement",
  "pf.add": "Ajouter un professeur", "pf.fName": "Nom", "pf.fDept": "Département ou faculté", "pf.fEmail": "E-mail professionnel", "pf.fRole": "Fonction (facultatif)",
  "pf.save": "Ajouter", "pf.remove": "Retirer", "pf.empty": "Aucun professeur trouvé.",
  "pf.tip": "Un bon message : ton nom, ta filière, ton année et ta question. Utilise l'adresse professionnelle donnée par l'université.",
  "pf.subject": "Question d'un étudiant — {dept}",
  "pf.body": "Bonjour {name},\n\nJe suis {student}, étudiant(e) en {field}.\n\n[Ma question]\n\nMerci d'avance pour votre aide.\nCordialement,\n{student}",
  "pf.bad": "Adresse e-mail invalide.", "pf.mine": "Ajouté par toi",

  "bn.title": "Avantages étudiants", "bn.sub": "Ce à quoi tu peux avoir droit : services, aides et opportunités.",
  "bn.all": "Tous", "bn.favs": "Mes favoris", "bn.fav": "Ajouter aux favoris", "bn.unfav": "Retirer des favoris", "bn.how": "Comment en profiter",
  "bn.verify": "Conditions et dates : vérifie auprès de ton université.",
  "bn.food": "Restauration", "bn.housing": "Hébergement", "bn.transport": "Transport", "bn.money": "Aides financières",
  "bn.health": "Santé", "bn.culture": "Culture et sport", "bn.study": "Études",
  "bn.partnersTitle": "Réductions et partenaires",
  "bn.partnersText": "Aucun partenaire n'est encore connecté. Dès qu'un commerce ou un service proposera un tarif étudiant, il apparaîtra ici.",

  "nw.title": "Quoi de neuf ?", "nw.sub": "Les dernières nouvelles de l'université et les opportunités à saisir.",
  "nw.new": "Nouveau", "nw.update": "Mise à jour", "nw.opportunity": "Opportunité", "nw.info": "Info étudiants", "nw.all": "Tout",

  "ac.title": "Sorties et activités", "ac.sub": "Culture, sport, loisirs et bénévolat : participe et rencontre du monde.",
  "ac.all": "Toutes", "ac.culture": "Culture", "ac.sport": "Sport", "ac.leisure": "Loisirs", "ac.volunteer": "Bénévolat",
  "ac.join": "Je participe", "ac.joined": "Je participe", "ac.leave": "Ne plus participer", "ac.joinedNote": "Ajouté à ton calendrier",
  "ac.free": "Gratuit", "ac.withRafiq": "Une sortie, c'est mieux avec ton rafiq.", "ac.mine": "Mes participations",

  "ru.title": "Règlement et démarches", "ru.sub": "Repères généraux sur tes droits, tes devoirs et les démarches courantes.",
  "ru.official": "Ces repères sont généraux. Le règlement intérieur officiel de ton établissement fait foi : demande-le à la scolarité.",
  "ru.rights": "Mes droits", "ru.duties": "Mes devoirs", "ru.procedures": "Démarches",
  "ru.safe": "Tu subis une discrimination ou du harcèlement ?", "ru.safeBtn": "Ouvrir l'espace confidentiel",

  "lg.title": "Langues", "lg.sub": "Change la langue de toute l'interface. Ton choix est gardé sur cet appareil.",
  "lg.current": "Langue actuelle",
  "st.title": "Réglages",
} as const;

export type HKey = keyof typeof fr;
type Dict = Record<HKey, string>;

const en: Dict = {
  "g.space": "My space", "g.campus": "Campus", "g.univ": "University", "g.me": "Me",
  "n.map": "Map & location", "n.alerts": "Alerts", "n.calendar": "Calendar", "n.news": "What's new?",
  "n.activities": "Outings & activities", "n.profs": "Professors", "n.benefits": "Benefits", "n.rules": "Rules",
  "n.more": "More", "more.title": "All sections", "common.close": "Close", "common.cancel": "Cancel",

  "bell.title": "Notifications", "bell.open": "Open notifications", "bell.none": "No notifications.",
  "bell.markAll": "Mark all as read", "bell.unread": "{n} unread", "bell.seeAll": "See all alerts",

  "demo.banner": "Sample data: your university isn't connected to My Rafiqi yet. Your own deadlines, events and contacts are real.",
  "demo.badge": "Sample", "demo.hide": "Hide samples", "demo.show": "Show samples",
  "demo.toggle": "Show sample data", "demo.toggleNote": "Fictional content showing what the platform will look like.",

  "map.title": "Map & location",
  "map.sub": "Find universities, residences, restaurants, libraries and health services around you.",
  "map.privacy": "To show the map, your browser contacts OpenStreetMap, and My Rafiqi looks up places for the visible area there. If you enable location, it is used to centre the map: only an approximate area is sent to the server, and nothing is stored.",
  "map.enable": "Show the map", "map.locate": "Locate me", "map.locating": "Locating…",
  "map.search": "Search this area", "map.searching": "Searching…",
  "map.zoomIn": "Zoom in a little (neighbourhood or city level) to search for places.",
  "map.denied": "Location denied. You can still explore the map and search the visible area.",
  "map.unavailable": "Your location isn't available on this device.",
  "map.error": "The search didn't work. Try again in a moment.", "map.retry": "Try again",
  "map.none": "No places found in this area.", "map.mapLabel": "Interactive map",
  "map.around": "Around my location", "map.aroundCenter": "Around the map centre",
  "map.localTitle": "Useful info near you", "map.nearest": "Nearest", "map.noneOf": "None in this area",
  "map.filters": "Categories", "map.open": "Open in OpenStreetMap", "map.unnamed": "Unnamed place",
  "map.results": "{n} places", "map.you": "My location", "map.listTitle": "Places found",
  "c.campus": "Universities", "c.housing": "Residences", "c.food": "Restaurants & cafés", "c.library": "Libraries", "c.health": "Health",

  "map.city": "City", "map.searchName": "Search", "map.searchHint": "Name, cuisine, street…", "map.more": "Show more",
  "map.directions": "Directions", "map.call": "Call", "map.website": "Website", "map.address": "Address", "map.hours": "Opening hours",
  "map.stale": "The map service isn't answering: this is the last saved data.",
  "map.truncated": "Very busy area: zoom in and search again to see everything.",
  "map.dataDate": "Last updated: {d}.",
"map.dataNote": "Data © OpenStreetMap contributors. The list may be incomplete and opening hours out of date.",
  "k.restaurant": "Restaurant", "k.fast_food": "Fast food", "k.cafe": "Café", "k.university": "University", "k.college": "College",
  "k.library": "Library", "k.pharmacy": "Pharmacy", "k.hospital": "Hospital", "k.clinic": "Clinic", "k.dormitory": "Residence",

  "al.title": "Alerts", "al.sub": "Announcements, registration deadlines, exams and administrative notices.",
  "al.all": "All", "al.unread": "Unread", "al.announce": "Announcements", "al.deadline": "Deadlines", "al.exam": "Exams", "al.admin": "Administrative",
  "al.markRead": "Mark as read", "al.new": "New", "al.today": "Today", "al.tomorrow": "Tomorrow",
  "al.in": "In {n} days", "al.ago": "{n} days ago", "al.empty": "No alerts.",
  "al.mineTitle": "Your deadlines", "al.mineText": "Add your exams and deadlines in the calendar: they show up here and in your notifications.",
  "al.goCal": "Open the calendar", "al.filter": "Filter alerts",

  "cal.title": "University calendar", "cal.sub": "Weekly activities, sports, academic events and key dates.",
  "cal.today": "Today", "cal.prev": "Previous month", "cal.next": "Next month", "cal.week": "This week",
  "cal.noEvents": "Nothing planned that day.", "cal.weekEmpty": "Nothing planned this week.",
  "cal.add": "Add an event", "cal.fTitle": "Title", "cal.fDate": "Date", "cal.fTime": "Time (optional)", "cal.fType": "Type",
  "cal.save": "Save", "cal.delete": "Delete", "cal.mine": "Added by you", "cal.legend": "Event types",
  "cal.on": "On {date}", "cal.count": "{n} event(s)", "cal.grid": "Month calendar",
  "t.class": "Class", "t.exam": "Exam", "t.deadline": "Deadline", "t.sport": "Sport", "t.culture": "Culture", "t.academic": "Academic", "t.revision": "Revision",

  "pf.title": "Contact professors", "pf.sub": "Find the teachers in your department and write to them by email.",
  "pf.search": "Search a name or department", "pf.allDepts": "All departments",
  "pf.email": "Send an email", "pf.copy": "Copy address", "pf.copied": "Address copied", "pf.fake": "Fictitious address: sample only",
  "pf.add": "Add a professor", "pf.fName": "Name", "pf.fDept": "Department or faculty", "pf.fEmail": "Professional email", "pf.fRole": "Role (optional)",
  "pf.save": "Add", "pf.remove": "Remove", "pf.empty": "No professor found.",
  "pf.tip": "A good message: your name, programme, year and question. Use the professional address provided by the university.",
  "pf.subject": "Student question — {dept}",
  "pf.body": "Hello {name},\n\nI'm {student}, a student in {field}.\n\n[My question]\n\nThank you in advance for your help.\nKind regards,\n{student}",
  "pf.bad": "Invalid email address.", "pf.mine": "Added by you",

  "bn.title": "Student benefits", "bn.sub": "What you may be entitled to: services, aid and opportunities.",
  "bn.all": "All", "bn.favs": "My favourites", "bn.fav": "Add to favourites", "bn.unfav": "Remove from favourites", "bn.how": "How to benefit",
  "bn.verify": "Conditions and dates: check with your university.",
  "bn.food": "Catering", "bn.housing": "Housing", "bn.transport": "Transport", "bn.money": "Financial aid",
  "bn.health": "Health", "bn.culture": "Culture & sport", "bn.study": "Studies",
  "bn.partnersTitle": "Discounts and partners",
  "bn.partnersText": "No partner is connected yet. As soon as a shop or service offers a student rate, it will appear here.",

  "nw.title": "What's new?", "nw.sub": "Latest university news and opportunities to seize.",
  "nw.new": "New", "nw.update": "Update", "nw.opportunity": "Opportunity", "nw.info": "Student info", "nw.all": "All",

  "ac.title": "Outings & activities", "ac.sub": "Culture, sport, leisure and volunteering: join in and meet people.",
  "ac.all": "All", "ac.culture": "Culture", "ac.sport": "Sport", "ac.leisure": "Leisure", "ac.volunteer": "Volunteering",
  "ac.join": "I'm going", "ac.joined": "I'm going", "ac.leave": "Cancel participation", "ac.joinedNote": "Added to your calendar",
  "ac.free": "Free", "ac.withRafiq": "An outing is better with your rafiq.", "ac.mine": "My participations",

  "ru.title": "Rules & procedures", "ru.sub": "General landmarks on your rights, duties and common procedures.",
  "ru.official": "These are general landmarks. Your institution's official internal regulations prevail: ask the registrar for them.",
  "ru.rights": "My rights", "ru.duties": "My duties", "ru.procedures": "Procedures",
  "ru.safe": "Facing discrimination or harassment?", "ru.safeBtn": "Open the confidential space",

  "lg.title": "Languages", "lg.sub": "Change the language of the whole interface. Your choice is kept on this device.",
  "lg.current": "Current language",
  "st.title": "Settings",
};

const ar: Dict = {
  "g.space": "فضائي", "g.campus": "الحرم الجامعي", "g.univ": "الجامعة", "g.me": "أنا",
  "n.map": "الخرائط والموقع", "n.alerts": "التنبيهات", "n.calendar": "التقويم", "n.news": "ما الجديد؟",
  "n.activities": "الخروج والأنشطة", "n.profs": "الأساتذة", "n.benefits": "مزايا الطالب", "n.rules": "القوانين",
  "n.more": "المزيد", "more.title": "كل الأقسام", "common.close": "إغلاق", "common.cancel": "إلغاء",

  "bell.title": "الإشعارات", "bell.open": "فتح الإشعارات", "bell.none": "لا توجد إشعارات.",
  "bell.markAll": "تحديد الكل كمقروء", "bell.unread": "{n} غير مقروءة", "bell.seeAll": "عرض كل التنبيهات",

  "demo.banner": "بيانات تجريبية: جامعتك غير مرتبطة بعد برفيقي. أما مواعيدك وأحداثك وجهات اتصالك التي تضيفها فهي حقيقية.",
  "demo.badge": "مثال", "demo.hide": "إخفاء الأمثلة", "demo.show": "إظهار الأمثلة",
  "demo.toggle": "إظهار البيانات التجريبية", "demo.toggleNote": "محتوى وهمي يوضّح شكل المنصة مستقبلاً.",

  "map.title": "الخرائط والموقع",
  "map.sub": "اعثر على الجامعات والإقامات والمطاعم والمكتبات والخدمات الصحية حولك.",
  "map.privacy": "لعرض الخريطة يتصل متصفحك بـ OpenStreetMap، ويبحث رفيقي فيها عن أماكن المنطقة المعروضة. إذا فعّلت موقعك فسيُستعمل لتوسيط الخريطة: لا تُرسل إلى الخادم إلا منطقة تقريبية ولا يُحفظ أي شيء.",
  "map.enable": "عرض الخريطة", "map.locate": "حدّد موقعي", "map.locating": "جارٍ تحديد الموقع…",
  "map.search": "ابحث في هذه المنطقة", "map.searching": "جارٍ البحث…",
  "map.zoomIn": "قرّب الخريطة قليلاً (مستوى حي أو مدينة) للبحث عن الأماكن.",
  "map.denied": "تم رفض الموقع. يمكنك مع ذلك استكشاف الخريطة والبحث في المنطقة المعروضة.",
  "map.unavailable": "موقعك غير متاح على هذا الجهاز.",
  "map.error": "لم ينجح البحث. أعد المحاولة بعد قليل.", "map.retry": "أعد المحاولة",
  "map.none": "لم يتم العثور على أماكن في هذه المنطقة.", "map.mapLabel": "خريطة تفاعلية",
  "map.around": "حول موقعي", "map.aroundCenter": "حول مركز الخريطة",
  "map.localTitle": "معلومات مفيدة قربك", "map.nearest": "الأقرب", "map.noneOf": "لا شيء في المنطقة",
  "map.filters": "الفئات", "map.open": "فتح في OpenStreetMap", "map.unnamed": "مكان بلا اسم",
  "map.results": "{n} أماكن", "map.you": "موقعي", "map.listTitle": "الأماكن المعثور عليها",
  "c.campus": "الجامعات", "c.housing": "الإقامات", "c.food": "المطاعم والمقاهي", "c.library": "المكتبات", "c.health": "الصحة",

  "map.city": "المدينة", "map.searchName": "بحث", "map.searchHint": "الاسم، نوع الأكل، الشارع…", "map.more": "عرض المزيد",
  "map.directions": "الاتجاهات", "map.call": "اتصال", "map.website": "الموقع الإلكتروني", "map.address": "العنوان", "map.hours": "أوقات العمل",
  "map.stale": "خدمة الخرائط لا تستجيب: هذه آخر بيانات محفوظة.",
  "map.truncated": "منطقة مزدحمة جداً: قرّب الخريطة وأعد البحث لرؤية كل الأماكن.",
  "map.dataDate": "آخر تحديث: {d}.",
"map.dataNote": "البيانات © مساهمو OpenStreetMap. قد تكون القائمة ناقصة وأوقات العمل غير محيّنة.",
  "k.restaurant": "مطعم", "k.fast_food": "أكل سريع", "k.cafe": "مقهى", "k.university": "جامعة", "k.college": "معهد",
  "k.library": "مكتبة", "k.pharmacy": "صيدلية", "k.hospital": "مستشفى", "k.clinic": "عيادة", "k.dormitory": "إقامة",

  "al.title": "التنبيهات", "al.sub": "إعلانات، آجال التسجيل، امتحانات وإشعارات إدارية.",
  "al.all": "الكل", "al.unread": "غير المقروءة", "al.announce": "إعلانات", "al.deadline": "آجال", "al.exam": "امتحانات", "al.admin": "إداري",
  "al.markRead": "تحديد كمقروء", "al.new": "جديد", "al.today": "اليوم", "al.tomorrow": "غداً",
  "al.in": "بعد {n} أيام", "al.ago": "منذ {n} أيام", "al.empty": "لا توجد تنبيهات.",
  "al.mineTitle": "مواعيدك", "al.mineText": "أضف امتحاناتك وآجالك في التقويم: تظهر هنا وفي إشعاراتك.",
  "al.goCal": "فتح التقويم", "al.filter": "تصفية التنبيهات",

  "cal.title": "التقويم الجامعي", "cal.sub": "أنشطة الأسبوع، الرياضة، الأحداث الأكاديمية والمواعيد المهمة.",
  "cal.today": "اليوم", "cal.prev": "الشهر السابق", "cal.next": "الشهر التالي", "cal.week": "هذا الأسبوع",
  "cal.noEvents": "لا شيء مبرمج في هذا اليوم.", "cal.weekEmpty": "لا شيء مبرمج هذا الأسبوع.",
  "cal.add": "إضافة حدث", "cal.fTitle": "العنوان", "cal.fDate": "التاريخ", "cal.fTime": "الوقت (اختياري)", "cal.fType": "النوع",
  "cal.save": "حفظ", "cal.delete": "حذف", "cal.mine": "أضفته أنت", "cal.legend": "أنواع الأحداث",
  "cal.on": "بتاريخ {date}", "cal.count": "{n} حدث", "cal.grid": "تقويم الشهر",
  "t.class": "حصة", "t.exam": "امتحان", "t.deadline": "أجل", "t.sport": "رياضة", "t.culture": "ثقافة", "t.academic": "أكاديمي", "t.revision": "مراجعة",

  "pf.title": "التواصل مع الأساتذة", "pf.sub": "اعثر على أساتذة قسمك وراسلهم عبر البريد الإلكتروني.",
  "pf.search": "ابحث عن اسم أو قسم", "pf.allDepts": "كل الأقسام",
  "pf.email": "إرسال بريد إلكتروني", "pf.copy": "نسخ العنوان", "pf.copied": "تم نسخ العنوان", "pf.fake": "عنوان وهمي: للمثال فقط",
  "pf.add": "إضافة أستاذ", "pf.fName": "الاسم", "pf.fDept": "القسم أو الكلية", "pf.fEmail": "البريد المهني", "pf.fRole": "الوظيفة (اختياري)",
  "pf.save": "إضافة", "pf.remove": "إزالة", "pf.empty": "لم يتم العثور على أستاذ.",
  "pf.tip": "رسالة جيدة تتضمن: اسمك وتخصصك وسنتك وسؤالك. استعمل العنوان المهني الذي تقدمه الجامعة.",
  "pf.subject": "سؤال من طالب — {dept}",
  "pf.body": "السلام عليكم {name}،\n\nأنا {student}، طالب(ة) في تخصص {field}.\n\n[سؤالي]\n\nشكراً مسبقاً على مساعدتكم.\nتحياتي،\n{student}",
  "pf.bad": "عنوان بريد غير صالح.", "pf.mine": "أضفته أنت",

  "bn.title": "مزايا الطالب", "bn.sub": "ما قد تستفيد منه: خدمات ومساعدات وفرص.",
  "bn.all": "الكل", "bn.favs": "مفضلتي", "bn.fav": "إضافة إلى المفضلة", "bn.unfav": "إزالة من المفضلة", "bn.how": "كيف تستفيد",
  "bn.verify": "الشروط والمواعيد: تحقق من جامعتك.",
  "bn.food": "الإطعام", "bn.housing": "الإيواء", "bn.transport": "النقل", "bn.money": "مساعدات مالية",
  "bn.health": "الصحة", "bn.culture": "ثقافة ورياضة", "bn.study": "الدراسة",
  "bn.partnersTitle": "تخفيضات وشركاء",
  "bn.partnersText": "لا يوجد شريك مرتبط بعد. بمجرد أن يقدّم محل أو خدمة تسعيرة للطلبة ستظهر هنا.",

  "nw.title": "ما الجديد؟", "nw.sub": "آخر أخبار الجامعة والفرص التي يمكنك اغتنامها.",
  "nw.new": "جديد", "nw.update": "تحديث", "nw.opportunity": "فرصة", "nw.info": "معلومات للطلبة", "nw.all": "الكل",

  "ac.title": "الخروج والأنشطة", "ac.sub": "ثقافة ورياضة وترفيه وعمل تطوعي: شارك والتقِ بالناس.",
  "ac.all": "الكل", "ac.culture": "ثقافة", "ac.sport": "رياضة", "ac.leisure": "ترفيه", "ac.volunteer": "تطوع",
  "ac.join": "سأشارك", "ac.joined": "سأشارك", "ac.leave": "إلغاء المشاركة", "ac.joinedNote": "أُضيف إلى تقويمك",
  "ac.free": "مجاني", "ac.withRafiq": "الخروج أجمل مع رفيقك.", "ac.mine": "مشاركاتي",

  "ru.title": "القوانين والإجراءات", "ru.sub": "معالم عامة حول حقوقك وواجباتك والإجراءات الشائعة.",
  "ru.official": "هذه معالم عامة. النظام الداخلي الرسمي لمؤسستك هو المرجع: اطلبه من مصلحة التمدرس.",
  "ru.rights": "حقوقي", "ru.duties": "واجباتي", "ru.procedures": "الإجراءات",
  "ru.safe": "هل تتعرض لتمييز أو مضايقة؟", "ru.safeBtn": "افتح الفضاء السرّي",

  "lg.title": "اللغات", "lg.sub": "غيّر لغة كامل الواجهة. اختيارك يُحفظ على هذا الجهاز.",
  "lg.current": "اللغة الحالية",
  "st.title": "الإعدادات",
};

const DICTS: Record<Lang, Dict> = { fr: fr as Dict, en, ar };

export function th(lang: Lang, key: HKey, vars?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? DICTS.fr[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
