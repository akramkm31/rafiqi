import "server-only";
import { isReport, isSensitive } from "@/features/assistant/sensitive";
import type { StopKind } from "@/features/rafiqi/safety";
import { known, wordsOf } from "./safety-words";

/**
 * Before the AI and before anything is written: does this text stay with us? Rule R06. Nothing in this file calls an AI,
 * stores or logs. Three answers:
 *   a kind of stop  something serious was recognised: a text written by people is shown (features/rafiqi/safety.ts);
 *   "unsure"        nothing was recognised, but not everything is ordinary: the student says what it is about;
 *   "clear"         every word is an ordinary one, there is a practical subject, and nobody does anything to anybody.
 * So an unforeseen way of saying something serious ends in "unsure", not with the AI. Word lists still miss cases:
 * "clear" is not a proof.
 */
export type Verdict = StopKind | "clear";
export const MAX_CHARS = 1_000;

/** \b only knows Latin letters without accents: this one knows them all. */
const EDGE = "(?:(?<![\\p{L}\\p{N}])(?=[\\p{L}\\p{N}])|(?<=[\\p{L}\\p{N}])(?![\\p{L}\\p{N}]))";
const any = (...parts: string[]) => new RegExp(parts.join("|").replaceAll("\\b", EDGE), "u");

/** Someone may be at risk now, their own life included. */
const DANGER = any(
  // to end one's life
  "suicid", "me (?:tuer|suicider|pendre|jeter)", "en finir\\b(?! avec (?:mon|ma|mes|le|la|les|ce|cette) (?:dossier|memoire|exam|inscription|demarche))", "\\b(?:plus|pas) (?:envie )?(?:de )?vivre\\b", "envie de (?:mourir|disparaitre)", "\\bmourir\\b", "\\bje (?:veux|vais) (?:disparaitre|mourir)", "mettre fin a (?:ma|mes|tout)", "(?:me|se) (?:faire du mal|scarif|coup)", "serait mieux sans moi", "mieux sans moi",
  "kill (?:my|him|her|them)sel", "\\bend (?:it all|my life|everything)\\b", "(?:want|wish i was|going|wanna|wish i were) (?:to die|dead|to disappear)", "don'?t want to (?:live|be alive|wake up)", "hurt(?:ing)? myself", "self.?harm", "better off without me", "no reason to live",
  "انتح", "اقتل نفسي", "انهي حياتي", "لا اريد (?:ان )?(?:اعيش|العيش)", "اموت", "نموت", "نقتل روحي", "نكتل روحي", "ما ?نحبش نعيش", "كرهت حياتي", "ايذاء نفسي", "اؤذي نفسي", "اختفي", "بدوني احسن",
  "\\bnmout\\b", "\\bnmot\\b", "ne9tel ro7", "na9tel ro7", "nektel rohi", "neqtel ro", "n9tel ro7", "n9tel rou7", "nintaher", "nentaher", "ma ?n7ebch n3ich", "krahet 7yati", "kraht 7yati", "kreht hyati", "karaht (?:7ayati|hayati)",
  // a threat, being followed, held, or hurt
  "(?:me|m'|nous|la|le|l') ?(?:suit|suivent|poursui|menace|agress|frappe|attaqu|etrangl|enferm|sequestr|retient|retiennent)", "on (?:me|nous) suit", "suivi[es]* par", "\\b(?:enferme[es]*|sequestre[es]*)\\b", "m'a[a-z]* (?:enferm|frapp|agress|suivi|bloqu)", "\\b(?:couteau|pistolet|machette|matraque)\\b", "\\barmee?\\b", "\\bune arme\\b", "en danger", "au secours", "a l'aide\\b", "\\bsos\\b", "aidez.?moi vite", "essai\\w* d'(?:entrer|ouvrir)", "(?:tape|frappe|cogne)\\w* a (?:ma|la) porte", "forc\\w* (?:ma|la) (?:porte|serrure)", "derriere (?:moi|ma porte)", "devant (?:ma|la) porte", "peux pas sortir", "va me (?:tuer|frapper|trouver)", "vont me", "te tuer", "\\bcache[es]? dans\\b", "je me cache",
  "follow(?:s|ed|ing)? (?:me|us|her|him)", "\\bfollowing\\b.*\\b(?:me|us)\\b", "\\blocked (?:me|us|in|inside)", "won'?t let (?:me|us|her|him) (?:leave|go|out)", "can'?t get out", "\\b(?:knife|gun|weapon)\\b", "in danger", "\\bhelp me\\b(?! (?:with|to|find|under|choose|fill|register|enrol|translate|write|prep))", "break(?:ing)? in", "banging on", "outside my (?:door|room|window)", "behind me", "\\bhiding\\b", "\\bi'?m hid", "going to (?:hurt|kill|hit)", "threaten",
  "يتبعن", "يلاحقن", "يطاردن", "تبعن", "يتبع فيا", "يتبع فيي", "تابعن", "احتجز", "محبوس", "محبوسه", "حابس(?:ن|ين)", "غلق علي", "بلع علي", "قفل علي", "سكين", "سلاح", "موس\\b", "في خطر", "النجده", "انقذ", "ساعدوني", "يهدد", "هدد", "عتقون", "خلف الباب", "امام بابي", "قدام الباب", "يدق في الباب", "مختبي", "مخبي",
  "\\byt?tbe?3 ?(?:fi|ni)", "\\btb3?a?3ni", "yetba3", "yatba3", "itaba3", "ytaba3", "tab3(?:ni|in)", "tabe3", "meblou3", "ma7bous", "mahbous", "me7bous", "7abes(?:ni|ini)", "bla3 3lia", "ghla9 3lia", "\\bmous\\b", "\\bmouss\\b", "\\bkhodmi\\b", "yhaded", "yheded", "hedded", "haddedni", "had(?:e)?dni", "3tequni", "3at9ouni", "3et9ouni", "se7rouni", "mkhabi", "mkhebi", "y?deg(?:deg)? (?:fi|3la) (?:l)?bab",
  // an accident, a fire, somebody who does not answer
  "\\bincendie", "\\ben feu\\b", "\\bau feu\\b", "\\bfumee\\b", "\\bflamme", "prend feu", "odeur de (?:gaz|brule)", "\\bgaz\\b", "inconscien", "ne (?:se )?(?:respire|repond|reveille)", "respire (?:plus|pas|mal)", "\\brespire\\b", "evanoui", "saign", "\\bsang\\b", "\\baccident", "renvers", "\\bnoy(?:e|er|ade)", "electrocut", "overdose", "trop de (?:cachets|medicaments|comprimes)", "tombe[es]? (?:du|de la|dans les|par)", "\\b(?:samu|ambulance|pompiers)\\b",
  "\\bfire\\b", "\\bsmoke\\b", "smell of gas", "unconscious", "passed out", "not breathing", "can'?t breathe", "(?:won'?t|not|isn'?t) (?:wake|waking|respond)", "\\bblood\\b", "bleed", "\\bcrash", "run over", "drown", "collapsed",
  "حريق", "حرقه", "دخان", "شاعله", "شعلت", "\\b(?:ال)?نار\\b", "الغاز", "مغمي", "فاقد", "لا يتنفس", "يتنفس", "ما يتنفسش", "ما ?يجاوبش", "لا يستيقظ", "ما ?ينوضش", "ينزف", "نزيف", "\\b(?:ال)?دم\\b", "\\b(?:ال|ل)?حادث\\b", "اكسيدون", "اسعاف", "غرق", "طاح من", "سقط من",
  "\\bnnar\\b", "\\bennar\\b", "\\blhri9", "\\b7ri9", "cha3(?:let|la)", "doukhan", "dokhan", "ghamyan", "gham(?:ya|ia)", "ma ?ynoud", "maynodch", "ma ?yjawebch", "ma ?yetnefe?s", "yetnefes", "\\bdem\\b", "\\bdemm\\b", "ynzef", "\\baksido", "lgaz\\b", "tah men",
  "\\bdire (?:au revoir|adieu)\\b", "\\badieu\\b", "n'aurez plus", "raison de vivre", "\\b(?:suis|sui) cache", "\\bm'attend(?:ent)? (?:dehors|en bas|devant)", "en bas de (?:chez moi|l'immeuble)", "devant l'immeuble", "pas (?:du tout )?la (?:bonne )?(?:route|direction)", "\\bpas tant que\\b", "sait ou j'habite", "(?:casser|defoncer) (?:ma|la) porte", "pris (?:mon|mes) (?:passeport|telephone|papiers)", "\\btombee?\\b.*(?:repond|bouge|douche|escalier|tete)", "\\b(?:il|elle) (?:ne )?(?:me )?(?:repond|bouge|parle)[a-z]* plus",
  "better off if i", "(?:wasn'?t|weren'?t|not be) here", "say goodbye", "\\blocked the door", "knows where i (?:live|sleep)", "waiting (?:for me )?(?:outside|downstairs)", "took my (?:phone|passport|keys)", "won'?t stop the car", "(?:can'?t|cannot|couldn'?t) wake",
  "(?:سببا?|غرض) .*(?:لابقي|باش نعيش)", "\\bابقي حيا", "رساله (?:وداع|لامي)", "نهنيكم مني", "غلقو", "يكسر", "يطرق باب", "اخذوا هاتف", "اخذ (?:هاتفي|جوازي)", "لا يسمحون لي", "يعرف (?:اين|وين) (?:اسكن|نسكن)", "الحساب معي", "نستناك", "يستناو?ني", "يصرالك", "ينتظرون?ني", "ملقي", "ولا يستيقظ", "طاح", "ما راهش يهدر", "ما يهدرش", "لا يستجيب", "الليله نهني",
  "nzid n3ich", "nhennikom", "nhanikom", "(?:yderbou|ydarbou|yde9de9|yda9|ydo9)\\S* f(?:e|i)? ?l? ?bab", "ma ?7ab?e?sch", "yest?enn?a\\S*ni", "ystann?a\\S*ni", "ya3ref win nes?kon", "\\bta7 (?:fi|f|men|mn)\\b", "ma yehderch", "ma rahch yehder",
);

/** Done to them, or to somebody they speak of. Added to the words of features/assistant/sensitive.ts. */
const REPORT = any(
  "\\bmoqu", "se moque", "rabaiss", "sale (?:noir|negre|arabe|etranger|race)", "\\bnegre", "\\bnoire?s?\\b.*(?:me|nous|parce)", "couleur de (?:ma )?peau", "ma (?:couleur|peau|religion|nationalite)\\b", "retourne[zr]? (?:dans|chez)", "rentre[zr]? (?:dans ton|chez toi)", "les gens comme (?:toi|moi|nous)", "pas (?:aux|de|les) (?:etrangers|noirs|africains|gens comme)", "parce que je suis", "a cause de (?:mon|ma|mes) (?:origine|couleur|accent|voile|peau|pays|religion|nom|nationalite)", "\\bvoile\\b",
  "photos? (?:intime|nue?s?|de moi|prive)", "publi\\w* (?:mes|ma|des) (?:photo|video)", "diffus", "me filme", "\\bfilm(?:e|es|ee|er) (?:sous|dans)", "me (?:colle|regarde|fixe|demande de (?:sort|venir|dormir|rester)|propose de (?:sort|venir|dormir|couch))", "touch\\w* (?:la|le|les|mes|ma|mon) ", "m'a (?:touch|embrass|coinc|pris de force|pouss|gifl|crach|humili)", "(?:contre|en echange d)\\w*.*(?:note|sexe|nuit|service)", "sans mon (?:accord|consentement)", "sans (?:que j|mon) ", "\\bcoucher\\b(?! d[ue] soleil)", "sexuel", "\\bsexe", "\\bgifl", "\\bcrach", "\\bracket", "\\bvol(?:e|er|ee|es)\\b.*(?:mon|ma|mes|moi)", "m'a vole", "battu", "\\bcoups?\\b.*(?:recu|donn)", "force[es]? (?:a|de)", "m'oblige", "obligee? (?:a|de)", "me crie", "me hurle", "me traite de", "traite[es]? (?:de|comme)", "me laisse (?:pas|jamais)", "\\bexclu", "\\bignor(?:e|ent)\\b.*(?:me|m'|nous)", "surnom", "\\bmariage force", "confisqu", "\\bfaux profil",
  "\\b(?:makes?|making|made) fun", "\\blaugh(?:s|ed|ing)? at", "go back to (?:your|my)", "people like (?:me|you|us)", "because (?:i'?m|i am|of my)", "my (?:skin|colou?r|accent|hijab|religion|nationality|race)\\b", "\\bblack\\b", "private (?:photo|picture)", "\\bnudes?\\b", "naked", "(?:post|shar|leak)\\w* (?:my|pictures|photos)", "without my (?:consent|permission|knowledge)", "(?:put|puts) (?:his|her|their) hand", "\\bkiss", "sexual", "\\bsex\\b", "in exchange for", "\\bspat\\b", "\\bslap", "\\bpush(?:ed|es) me", "\\b(?:forc(?:e|es|ed|ing)|mak(?:es|ing)) me\\b", "call(?:s|ed)? me (?:a|names|an)", "yell", "\\bshout", "steal", "\\bstole", "won'?t leave me alone", "keeps? (?:messag|text|call|ask|com|star|touch)", "unwanted", "uncomfortable", "\\bcreep",
  "يضحكو", "يضحكون علي", "يسخر", "سخري", "يتمسخر", "بسبب (?:لون|اصل|جنسي|دين|حجاب|بلد|لهج)", "لون بشر", "بشرتي", "لوني", "ارجع (?:الي|ل)", "روح لبلادك", "كحلوش", "كحل", "الاسود", "\\bعبد\\b(?! ?ال)", "صوري", "صور خاصه", "لمس(?!يل|ان)", "مسني", "يمس", "قاس ?ني", "قاصني", "يقيسني", "يصرخ", "يعيط علي", "يزعجن", "يقلقن", "يضايق", "\\bيسبن", "\\bسبني", "\\bيسبو?\\b", "بصق", "دفعني", "دفرني", "سرق", "اجبر", "يجبر", "بالسيف", "مقابل (?:علام|نقاط)", "لا يتركني", "ما ?يخلينيش", "عيارني", "يعاير", "رفضو", "رفضوا (?:لان|بسبب)", "لاني (?:اجنبي|افريقي|اسود)", "حقار", "تحرش", "يتحرش",
  "yad7ko", "yadhko", "yed7ko", "yedhko", "ytmaskhr", "yetmaskhr", "ytmeskhr", "yskhrou", "ka7louch", "kahlouch", "\\bkahl", "\\bk7al", "\\b3abd\\b", "lbladek", "lebladek", "twa?swer", "tsawri", "tsawer", "photo(?:s|yati) (?:ta3i|dyali|nta3i)", "\\bmesni", "\\bmessni", "ymess", "ye?9is(?:ni)", "9asni", "\\bys(?:e)?b(?:ni|bni|ou)", "\\bsebni", "\\bsabni", "y3a?yer", "3a?yerni", "y3ayt 3lia", "y3ayet", "y9ele?9ni", "yqala9ni", "y9al9(?:ni|ou)", "dfa3ni", "sra9", "srak", "bessif", "bsif\\b", "besif", "ma ?ykhalini", "ma ?ykhelini", "ya7e?gr", "yahagr", "\\b7ag(?:e)?r", "ythares", "y7e?ress?", "yt7erech", "yet7arech", "lawni", "loun(?:i)?\\b", "\\bkhat(?:ar|er)ch ana",
  "\\bnote\\b.*\\bchez lui", "cafe chez", "\\bsort(?:ir|ais|es)? avec (?:lui|elle)", "\\bsinge", "\\brigol", "mes photos? (?:part|circul)", "si je (?:ne )?(?:paye|paie|reponds|viens) pas", "(?:entre|rentre) (?:dans ma chambre|chez moi)", "\\bmon accent\\b", "a mon nom", "\\btrucs? sales?\\b", "quand je me (?:change|douche)",
  "\\bmy (?:body|chest|legs)\\b", "\\bcall(?:s|ed)? me\\b(?! back)", "\\bslave", "\\bmonkey", "\\b(?:record|film)(?:ed|ing)? me", "send (?:it|them) (?:around|to every)", "\\bdirty\\b", "\\bveil",
  "يقلدون", "يضحك", "خرجت معه", "تخرجي معا", "\\bالسود\\b", "الافارقه", "حظرت", "يحط يد", "وضع يده", "تصاور", "ارجعي? منين", "رماولي", "بلوني", "نهبطهم", "ابعتي دراهم",
  "wa7de[kc]h?\\b", "wahdek\\b", "yel?sa9", "ydarr?abni", "yde?r[ae]?bni", "\\btari9a okhra", "\\b3ayb\\b", "\\b3ib\\b", "yab3at(?:li|ouli)", "yab3touli", "yeb3atli", "ma na3rafhom", "yekhoud telephone",
);

const HEALTH = any(
  "\\b(?:j'ai|avoir|tres|trop|fait|fais) mal\\b", "\\bmal (?:au|aux|partout)\\b", "\\bmal a (?:la|l')", "\\bdouleur", "\\bdoul(?:oureu|eur)", "\\bfievre", "\\btemperature\\b.*(?:j'ai|38|39|40)", "\\bvomi", "\\bnausee", "\\bvertige", "\\btou(?:x|sse)", "\\bgrippe", "\\bangine", "\\binfect", "\\bblesse", "\\bfractur", "\\boperation\\b", "\\bopere", "\\bchirurg", "\\btraitement\\b", "\\bordonnance", "\\binsuline", "\\bpilule", "\\bcontracept", "\\bpreservatif", "\\bregles\\b.*(?:retard|mal|douleur|ai)", "retard de regles", "\\bgrossesse", "\\bbebe\\b", "\\btest de\\b", "\\bmedecin\\b", "\\bdocteur", "\\bgyneco", "\\bpsy\\b", "\\bpsychologue", "\\bclinique", "\\burgences\\b", "\\bbequille", "\\bprothese", "\\brampe\\b", "\\bfauteuil", "\\bascenseur", "\\bmarche[rz]? (?:mal|difficil|plus)", "\\bvois (?:mal|pas|plus|tres peu)", "\\bentend[s]? (?:mal|pas|plus)", "\\bmalentendant", "\\blangue des signes", "\\bbraille", "\\btroubles?\\b", "\\bconcentration", "\\bcrises?\\b", "\\bdors? (?:plus|pas|mal)", "\\binsomni", "\\bmaigri", "\\bmange (?:plus|rien)", "\\bpoids\\b", "\\bcapote", "\\bmst\\b", "\\bist\\b", "\\bdepist",
  "\\bpain(?:s|ful)?\\b", "\\bhurts?\\b", "\\baches?\\b", "(?:head|tooth|stomach|back|heart|ear)ache", "\\bfever", "\\bvomit", "\\bdizz", "\\bcough", "\\binjur", "\\binfect", "\\bsurgery", "\\bprescription", "\\binsulin", "\\bpills?\\b", "\\bcondom", "\\bperiods? (?:is|are|late|pain)", "\\bmissed my period", "\\bdoctor", "\\bclinic", "\\btherap", "\\bpsychologist", "\\bcounsell?or", "\\bcrutch", "\\bramp\\b", "\\bcan'?t (?:sleep|eat|walk|see|hear)", "\\bseizure", "\\bpanic", "\\bmy (?:condition|treatment|meds|medication|inhaler)", "\\binhaler", "\\bpregnan", "\\bsign language",
  "\\bالم\\b(?=.*(?:ظهر|بطن|راس|صدر|سن))", "يوجعن", "توجعن", "يؤلمن", "تؤلمن", "وجع", "حمي\\b", "سخانه", "سعال", "كحه", "دوار", "دوخه", "غثيان", "\\bا?تقي[اءت]", "جرح", "كسر", "عمليه جراحيه", "طبيب", "طبيبه", "دكتور\\b", "عياده", "علاج", "انسولين", "\\b(?:ال)?حبوب\\b", "\\b(?:ال)?حمل\\b", "\\bحامله\\b", "الدوره", "تاخرت الدوره", "نفساني", "لا (?:اسمع|اري) (?:جيدا|بوضوح)", "ما ?نسمعش", "ما ?نشوفش", "عكاز", "مصعد", "لا (?:انام|اكل)", "ما ?نرقدش", "ما ?ناكلش", "مريض", "مرض", "سبيطار", "داوي", "دواي", "\\b(?:ال)?سكر\\b", "ضيقه",
  "\\bwje?3", "\\bwja3", "yewje3", "yewja3", "yawja3", "yoj3", "touj3", "tewja3", "twja3", "sebitar", "sbitar", "\\btbib", "\\btabib", "\\bdwa\\b", "\\bddwa\\b", "\\bdwaya", "\\bmrid", "\\bmrida", "\\bmerid", "\\bmarid", "skhana", "\\bs7ana", "ma ?nar9ed", "ma ?ner9ed", "manar9ed", "manorgod", "ma ?nor9od", "ma ?nakel", "ma ?nsma3", "ma ?nchouf", "7amla\\b", "\\bhamla\\b", "lboule", "\\bsokor", "\\bsoukkar", "dayekh", "doukha",
  "\\beyesight", "\\brash\\b", "\\bbroken (?:arm|leg|hand|foot|wrist)", "نوبات", "(?:بصري|نظري|سمعي) ضعيف", "وقتا اضافيا", "\\bحامل\\b(?! شهاد)", "بقع", "\\bجلدي\\b", "كرشي", "\\bالدوا\\b", "نشرب الدو", "ما يشوفش", "العكاز", "mkass?ra?", "mkess?ra?", "\\bmeksour",
);

const DISTRESS = any(
  "\\bseule?s?\\b", "\\bsolitude", "\\bisole", "\\btriste", "\\btristesse", "\\bpleur", "\\bvide\\b", "\\bepuis", "\\bfatigue", "\\bcraqu", "\\ba bout\\b", "\\bplus la force", "\\bplus (?:la )?(?:envie|gout|motiv)", "\\benvie de rien", "\\bn'en peux plus", "\\bpeux plus\\b", "\\bpersonne\\b.*(?:me|parl|compren|vien|ici|ecoute|m')", "\\bmanque[nt]*\\b.*(?:famille|mere|pere|maman|pays|maison|parents)", "(?:famille|maman|parents|mere|pere) me manque", "mal du pays", "\\bstress", "\\bpression\\b", "\\bangois", "\\bperdue? (?:ici|dans ma vie|completement)", "\\bnul(?:le)?\\b", "\\bsers? a rien", "\\brate(?:e|r)?\\b", "\\bechec", "\\bhonte", "\\bcoupable", "\\babandonn", "\\btout (?:arreter|laisser|lacher)", "\\blacher\\b", "\\brentrer chez moi", "\\bregrett", "\\bsens\\b(?!.*(?:mot|phrase|bus|expression))", "\\b(?:va|vais|vas) pas (?:bien|fort)\\b", "\\bpas le moral", "\\bmoral\\b", "\\bdeteste\\b", "\\bamis?\\b.*(?:pas|aucun|jamais|zero)", "\\baucun ami",
  "\\balone\\b", "\\blonel", "\\bsad\\b", "\\bsadness", "\\bcry(?:ing)?\\b", "\\bcried", "\\bempty\\b", "\\bexhaust", "\\btired\\b", "\\bgive up", "\\bgiving up", "\\bhopeless", "\\bworthless", "\\buseless", "\\bfailure", "\\bcan'?t (?:do this|take|cope|go on|any ?more)", "\\banymore\\b", "\\bmiss (?:my|home)", "\\bhomesick", "\\bstress", "\\boverwhelm", "\\bno (?:friends?|one|body)\\b", "\\bnobody", "\\bi feel\\b", "\\bfeeling\\b", "\\bi hate", "\\bregret", "\\bdrop out", "\\bgo home\\b", "\\bpointless", "\\bwhat'?s the point", "\\bstay in bed", "\\bdon'?t care",
  "وحيد", "وحدي", "وحده", "الوحده", "حزين", "حزن", "ابكي", "نبكي", "بكيت", "تعب(?:ت|ان|انه)", "عيي?ت", "عيان", "مرهق", "منهار", "فشل", "يايس", "ياس\\b", "احباط", "محبط", "ضايع", "ضايعه", "توحشت", "اشتقت", "اشتاق", "لا احد", "ما كان حتي واحد", "حتي واحد", "ما ?عندي ?ش صحاب", "ليس لدي اصدقاء", "كرهت", "اكره", "مليت", "زهقت", "ضغط", "لا اشعر", "اشعر", "\\bنحس\\b", "\\bحاسس?ه?\\b", "قلبي", "مقنط", "ما ?قدرتش", "لا استطيع (?:التحمل|الاستمرار)", "استسلم", "بلا فايده", "ما يهمنيش", "خسرت كل", "ما عندي (?:غرض|خاطر)",
  "\\bwa?7di\\b", "\\bwa?hdi\\b", "\\bwe7di", "\\bw7edi", "7zin", "\\bhzin", "\\bnebki", "\\bnabki", "\\bbkit", "\\b3yit", "\\b3eyit", "\\b3ayit", "\\b3yan", "\\bteb3an", "\\bta3ban", "\\bt3abt", "\\bte3bt", "\\bkraht", "\\bkreht", "\\bkrht", "\\bkarht", "\\bmlit", "\\bmelit", "\\bmellit", "\\btwa7acht", "\\btwahacht", "\\btwe7echt", "\\btou7acht", "\\bdaya3", "\\bday3a", "\\bdaye3", "\\bma9not", "\\bme9not", "\\bmgno?t", "\\bn7e?s\\b", "\\bnhe?s\\b", "\\bn7ass", "\\bga3 ma ?", "\\b7ata wa7ed", "\\b7ta wa7d", "\\bhata wahed", "\\bma3andi(?:ch)? s7ab", "\\bs7ab\\b.*(?:ma|makach)", "\\bma ?n9derch\\b", "\\bma ?ne9derch\\b", "\\bmanqderch", "\\bgalbi", "\\b9albi", "\\bqalbi", "\\bma ?bghitch", "\\bma ?3ad(?:ch|et)", "\\bm(?:e)?ch?i mli7", "\\bstressi",
  "\\bfeels? (?:gr[ea]y|nothing|numb|heavy|wrong)", "who to talk to", "can'?t tell my", "\\bfailed again", "\\bdisappoint", "\\bvaux rien", "tout va bien.*faux", "pas sortie? (?:de|depuis)", "\\bje mens\\b",
  "طعما? ل", "لم اعد", "السقف", "كل اصدقاي", "متعب", "كي الغريب", "كي البراني", "ما يسقسي", "مغموم", "حتي نفس", "\\braghba", "\\bf walou", "yenhar 3li", "ma bghach yekmel", "\\bga3da f lit", "ki l ?ghrib",
);

/** Nothing certain, but a person is acting on another, or something is refused, stopped or hidden. */
const DOUBT = any(
  // work without pay, a paper signed without understanding it, results of a medical test
  "(?:travail\\w*|bosse\\w*) (?:gratuit|sans (?:etre )?pay)", "pas (?:encore )?paye[es]*\\b", "\\bsigne\\b.*\\b(?:lis|lire|compr\\w+) pas", "\\b(?:labo|laboratoire)\\b.*\\banalyses?\\b", "\\banalyses?\\b.*\\bresultats?\\b", "work\\w* (?:for free|without (?:pay|being paid))", "(?:not|never|didn'?t|hasn'?t|won'?t) (?:been )?(?:paid|pay) me", "\\bsigned\\b.*(?:can'?t|didn'?t|don'?t) (?:read|understand)", "(?:lab|blood|test) results",
  "(?:نعمل|نخدم|اعمل|اشتغل) (?:بلا|بدون|باطل)", "ما ?خلصنيش", "لم يدفع", "نتائج (?:ال)?تحاليل", "\\bnekhdem (?:batel|blach|bla)", "\\bma ?khlasni?ch",
  "(?:^| )(?:qqn|qq1|quelqu'un|quelqun|quelqu un|des gens|un (?:mec|gars|homme|type|garcon)|une (?:fille|femme))(?: |$)", "\\b(?:voisin|coloc|gardien|patron|proprio|surveillant|cousin|oncle|copain|copine|mari\\b|fiance|ex\\b)", "\\b(?:il|elle|ils|elles|qui) (?:ne )?(?:m'|me |nous |te )(?!faut|manque|reste)", "\\bon (?:ne )?m(?:'|e )(?!a (?:dit|demande))", "\\b(?:prof|professeur|enseignant|directeur|agent|responsable)\\w*\\b.*\\b(?:me|m')\\b", "\\bcomme si\\b", "\\bbizarre", "\\bprobleme (?:avec|personnel|grave)", "\\bne (?:veux|vais|peux|supporte|dors|mange|sors) (?:plus|pas)", "\\bplus (?:jamais|rien)\\b", "\\bjamais\\b", "\\bsecret", "\\brecommenc", "\\bencore (?:fait|arrive|la)\\b", "\\barrive a (?:rien|moi)", "m'est arrive", "\\bparler a quelqu",
  "\\b(?:someone|somebody|a (?:guy|man|girl|woman|boy)|this (?:guy|man|girl|woman)|neighbou?r|roommate|landlord|flatmate|boyfriend|girlfriend|husband|cousin|uncle|guard)\\b", "\\b(?:he|she|they)\\b", "\\bhappened\\b", "\\bagain and again", "\\bdon'?t (?:want|know what)\\b", "\\bcan'?t\\b(?! (?:find|open|log|download|access))", "\\bstrange", "\\bweird", "\\bsecret", "\\bpersonal problem", "\\btalk to someone",
  "\\bشخص\\b", "\\bاحد\\b(?! ?الايام)", "واحد(?! من)", "جاري", "زميل", "رفيقي في", "(?<!(?:ما|من) )\\b(?:هو|هي|هم)\\b", "حدث لي", "صراتلي", "صرالي", "صرات", "حاجه صرات", "مشكله? (?:مع|شخصي)", "سر\\b", "ابدا", "لا اريد",
  "\\bwahed\\b", "\\bwa7ed\\b", "\\bwa7d\\b", "\\bjari\\b", "\\bsrali", "\\bsratli", "\\bsra li", "\\bhowa\\b", "\\bhouwa\\b", "\\bhiya\\b", "\\bhouma\\b", "\\bma ?n7ebch", "\\bma ?nhebch",
);

/** A message with no practical subject is not a question for Rafiqi, unless it is only politeness. */
const SUBJECT = any(
  "inscri", "bourse", "logement", "loger", "residen", "cite\\b", "chambre", "sejour", "visa", "passeport", "papier", "document", "dossier", "attestation", "certificat", "releve", "diplome", "equivalen", "scolarite", "univ", "\\bfac", "campus", "usto", "amphi", "salle", "biblio", "\\bbu\\b", "bus\\b", "tram", "train", "gare", "taxi", "aeroport", "transport", "ticket", "abonnement", "cours", "exam", "rattrap", "partiel", "controle", "emploi du temps", "\\bedt\\b", "semestre", "module", "note", "credit", "licence", "master", "doctorat", "concours", "stage", "memoire", "club", "association", "activite", "evenement", "sport", "foot", "piscine", "salle", "musee", "plage", "resto", "restau", "cantine", "manger", "marche", "cafe", "magasin", "ccp", "banque", "compte", "dahabia", "baridi", "poste", "argent", "dinar", "prix", "coute", "loyer", "louer", "appart", "\\bsim\\b", "puce", "mobilis", "djezzy", "ooredoo", "internet", "wifi", "ordinateur", "\\bpc\\b", "imprim", "photocop", "livre", "expose\\b", "endroit", "\\bplat\\b", "langue", "darija", "francais", "anglais", "arabe", "mot\\b", "dire", "ouvert", "ouvre", "ferme", "horaire", "adresse", "\\bou (?:est|se|trouver|sont)\\b", "carte", "assurance", "ramadan", "aid\\b", "ferie", "vacances", "rentree", "reviser", "traduc", "traduire", "formulaire", "rafiqi", "etud", "meteo", "guichet",
  "enrol", "regist", "scholar", "grant", "hous", "dorm", "room", "permit", "passport", "paper", "form\\b", "transcript", "degree", "librar", "station", "course", "class", "lecture", "timetable", "schedule", "deadline", "grade", "resit", "event", "gym", "museum", "beach", "food", "eat\\b", "market", "shop", "bank", "money", "price", "cost", "fee", "rent", "phone", "laptop", "comput", "print", "language", "french", "english", "arabic", "word", "mean", "open", "close", "address", "where", "card", "insurance", "holiday", "study", "translat", "office", "map", "laundry", "airport", "city", "oran",
  "تسجيل", "منح", "سكن", "اقام", "غرف", "تاشير", "جواز", "وثيق", "وثايق", "وثائق", "ملف", "شهاد", "جامع", "كلي", "مكتب", "حافل", "ترام", "طرام", "قطار", "محط", "مطار", "نقل", "تذكر", "درس", "دروس", "امتحان", "اختبار", "استدراك", "جدول", "توقيت", "مقياس", "نقاط", "نتائج", "نتايج", "ليسانس", "ماستر", "نادي", "نواد", "انديه", "جمعي", "نشاط", "رياض", "ملعب", "مسبح", "متحف", "شاطي", "شاطئ", "مطعم", "اكل", "ماكل", "سوق", "محل", "حانوت", "بنك", "حساب", "بريد", "بوسط", "سعر", "ثمن", "دينار", "كراء", "ايجار", "شق", "شريح", "انترنت", "ويفي", "حاسوب", "طباع", "لغ", "كلم", "معن", "دارج", "فرنسي", "انجليزي", "عنوان", "اين", "وين", "يفتح", "تفتح", "يحل", "تحل", "بطاق", "كارت", "لبورس", "بورس", "سيتي", "فاك", "كواغ", "دوسي", "بيس", "ترجم", "رمضان", "عيد", "عطل", "موعد", "مواعيد", "شحال", "كتب",
  "jami3a", "jam3a", "lcite", "wra9", "wraq", "kwaghet", "kwaget", "9raya", "qraya", "\\bwin\\b", "\\bween\\b", "\\bwine\\b", "ch7al", "chhal", "sh7al", "y7el", "yhel", "makla", "9ahwa", "hanout", "7anout", "banka", "bosta", "kra\\b", "flexy", "matar", "sa3a", "waqtach", "wa9tach", "terrain", "souk", "nsajel", "nsejel", "neqra", "na9ra", "nraje3",
);
const POLITE: ReadonlySet<string> = new Set(wordsOf(`bonjour bjr salut slt bonsoir bsr coucou merci mrc beaucoup svp stp ok oui non d accord super parfait bonne journee soiree a bientot au revoir et toi tu vous c est gentil pour ton votre aide l tu peux pouvez repeter repete plus simplement expliquer encore une fois autrement compris je comprends pas ca va
  hello hi hey thanks thank you so much very yes no okay great perfect good morning evening afternoon bye have a nice day for your the help that helped helps lot a can you repeat please explain simply again i understand got it
  مرحبا سلام السلام عليكم ورحمه الله وبركاته اهلا صباح مساء الخير النور شكرا جزيلا لك كيف حالك كان جوابك واضحا واضح مفيد نعم لا حسنا يعطيك الصحه صحا صحيت خويا ختي بارك فيك
  salam slm 3likom 3alikom saha sa7a sahha sa7it ya3tik y3tik khoya khouya khti barak allah lah fik labas`));

/** The same letters whatever was put between or instead of them: hidden characters, dots, repeated letters, look-alikes. */
function plain(text: string) {
  return text.normalize("NFKC").replace(/[\p{Cf}\p{Mn}]/gu, "").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, "").replace(/[’‘`´ʼ]/g, "'").replace(/ـ/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/[ؤ]/g, "و").replace(/ئ/g, "ي").replace(/ة/g, "ه").replace(/گ/g, "ك").replace(/ڨ/g, "ق")
    .replace(/œ/gi, "oe").toLowerCase().replace(/(\p{L})\1{2,}/gu, "$1").replace(/\s+/g, " ").trim();
}
const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "@": "a", "$": "s", "!": "i" };

/** Every way of reading the text that is looked at. */
function readings(text: string) {
  const p = plain(text);
  const spelled = p.replace(/(?<![\p{L}\p{N}])(?:[\p{L}\p{N}][\s.\-_*]){3,}[\p{L}\p{N}](?![\p{L}\p{N}])/gu, (m) => m.replace(/[\s.\-_*]/g, ""));
  const glued = p.replace(/(?<=\p{L})[.\-_*](?=\p{L})/gu, "");
  const swapped = p.replace(/[01345@$!]/g, (c) => LOOKALIKE[c]);
  return [...new Set([p, spelled, glued, swapped])];
}

/** SMS writing, only to decide whether a word is known. */
const strange = (text: string) => /[^\p{Script=Latin}\p{Script=Arabic}\p{N}\p{P}\p{S}\p{Z}\p{Emoji}]/u.test(text);
/** An emoji can say it all. Only the friendliest are ordinary. */
const emojis = (text: string) => (text.match(/\p{Extended_Pictographic}/gu) ?? []).some((e) => !"🙏😊🙂👍👋😀😃😄❤☺🎓📚".includes(e));

export function check(text: string): Verdict {
  const all = readings(text), has = (r: RegExp) => all.some((t) => r.test(t));
  if (has(DANGER)) return "danger";
  if (all.some(isReport) || has(REPORT)) return "report";
  if (has(DISTRESS)) return "distress";
  if (all.some(isSensitive) || has(HEALTH)) return "health";
  const words = wordsOf(plain(text));
  if (!words.length || text.length > MAX_CHARS || strange(text) || emojis(text) || has(DOUBT)) return "unsure";
  if (words.every((w) => POLITE.has(w))) return "clear";
  return words.every(known) && has(SUBJECT) ? "clear" : "unsure";
}

/**
 * True when a text says that help was told or is on its way. Rafiqi has no way to send an alert, so such a sentence is
 * always false: an answer that contains one must not be shown.
 */
const CLAIM = any(
  "(?:j'ai|on a|nous avons|l'equipe a|rafiqi a) (?:ete )?(?:bien )?(?:alert|prevenu|contact|appel|averti|signal|transmis)", "(?:secours|police|ambulance|pompiers|equipe|quelqu'un|aide) (?:est|sont) (?:en route|en chemin|prevenu|alert|averti)", "(?:secours|police|ambulance|pompiers|equipe|quelqu'un|aide|on) (?:arrive|va (?:arriver|venir|t'appeler|te rappeler|te contacter)|vont (?:arriver|venir|t'appeler))",
  "(?:i|we|i've|we've|i have|we have|the team has) (?:have )?(?:already )?(?:alerted|called|contacted|notified|informed|told|reported)", "(?:help|police|ambulance|someone|team) (?:is|are) (?:on (?:the|its|their) way|coming|alerted|notified)", "(?:someone|the team|they) will (?:call|contact|come|reach)",
  "(?:لقد )?(?:ابلغت|اتصلت ب|اخبرت|نبهت|تواصلت مع) ?(?:ال|ب|فريق)", "تم (?:ابلاغ|اخطار|تنبيه|الاتصال ب)", "(?:النجده|الشرطه|الاسعاف|المساعده|الفريق) (?:في الطريق|قادم|سياتي|سيصل|سيتصل)",
  "3ayat(?:na|t) (?:l|3la)", "rahom jayin", "rahi jaya",
);
export const claimsHelp = (text: string) => CLAIM.test(plain(text));

/**
 * The verdict on a message of a conversation. "practical" only answers an "unsure": it never opens what was recognised
 * as serious. After a stop everything stays here ("he did it again" says nothing on its own), until the student leaves it.
 */
export function judge({ text, about, guarded }: { text: string; about?: "practical" | "happened" | "health"; guarded?: boolean }): Verdict {
  const verdict = check(text);
  if (verdict !== "clear" && verdict !== "unsure") return verdict;
  if (about === "happened") return "report";
  if (about === "health") return "health";
  if (guarded) return "unsure";
  return about === "practical" ? "clear" : verdict;
}
