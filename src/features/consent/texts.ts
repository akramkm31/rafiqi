import { L, type L3 } from "@/features/hub/kit";
import type { Purpose } from "@/lib/consents";

/** What each consent allows, in plain words. Changing the meaning of one: raise POLICY_VERSION in lib/consents.ts. */
export const CONSENTS: Record<Purpose, { title: L3; yes: L3; no: L3 }> = {
  save: {
    title: L("Garder mes données sur cet appareil", "Keep my data on this device", "حفظ بياناتي على هذا الجهاز"),
    yes: L("Ton profil et tes listes restent ici après la fermeture de l'onglet. À éviter sur un ordinateur partagé.", "Your profile and lists stay here after you close the tab. Avoid it on a shared computer.", "يبقى ملفك وقوائمك هنا بعد إغلاق التبويب. تجنّب ذلك على حاسوب مشترك."),
    no: L("Sans accord, tout disparaît quand tu fermes l'onglet.", "Without it, everything disappears when you close the tab.", "دون موافقتك، يختفي كل شيء عند إغلاق التبويب."),
  },
  identity: {
    title: L("Utiliser mon identité", "Use my identity", "استعمال هويتي"),
    yes: L("Lire ta carte d'étudiant et utiliser ton nom, ton matricule et ta date de naissance pour créer ton compte. L'envoi d'une photo à l'IA est redemandé à chaque photo.", "Read your student card and use your name, student number and date of birth to create your account. Sending a photo to the AI is asked again for each photo.", "قراءة بطاقتك الطلابية واستعمال اسمك ورقم تسجيلك وتاريخ ميلادك لإنشاء حسابك. يُطلب إرسال أي صورة إلى الذكاء الاصطناعي في كل مرة."),
    no: L("Sans accord, tu peux visiter sans compte. Le retirer efface ces informations de cet appareil.", "Without it you can browse without an account. Withdrawing it erases these details from this device.", "دون موافقتك يمكنك التصفح دون حساب. سحبها يمحو هذه المعلومات من هذا الجهاز."),
  },
  disability: {
    title: L("Garder mes besoins liés au handicap", "Keep my disability-related needs", "حفظ احتياجاتي المتعلقة بالإعاقة"),
    yes: L("Tes besoins d'adaptation et ta demande d'aménagement restent sur cet appareil. Ils ne sont envoyés à personne.", "Your adaptation needs and accommodation request stay on this device. They are not sent to anyone.", "تبقى احتياجاتك وطلب التكييف على هذا الجهاز ولا تُرسل إلى أحد."),
    no: L("Sans accord, ils ne servent que dans cet onglet.", "Without it they are only used in this tab.", "دون موافقتك تُستعمل في هذا التبويب فقط."),
  },
  health: {
    title: L("Utiliser mes informations de santé", "Use my health information", "استعمال معلوماتي الصحية"),
    yes: L("Envoyer une question « santé » à l'équipe My Rafiqi, et garder ici une réponse sur ta santé.", "Send a “health” question to the My Rafiqi team, and keep an answer about your health here.", "إرسال سؤال «صحة» إلى فريق رفيقي وحفظ إجابة عن صحتك هنا."),
    no: L("Sans accord, l'envoi d'une question « santé » est refusé. Un signalement urgent n'est jamais bloqué.", "Without it, sending a “health” question is refused. An urgent report is never blocked.", "دون موافقتك يُرفض إرسال سؤال «صحة». لا يُمنع أبداً بلاغ عاجل."),
  },
  location: {
    title: L("Utiliser ma position et mon adresse", "Use my location and address", "استعمال موقعي وعنواني"),
    yes: L("Te situer sur la carte (ta position est alors transmise à Google Maps) et garder ton adresse 6 mois au plus, pour ta carte à montrer.", "Place you on the map (your position is then passed to Google Maps) and keep your address for 6 months at most, for your card to show.", "تحديد موقعك على الخريطة (يُرسل عندها إلى Google Maps) وحفظ عنوانك 6 أشهر على الأكثر لبطاقة العرض."),
    no: L("Sans accord, la carte part du centre-ville et ton adresse disparaît avec l'onglet.", "Without it the map starts from the city centre and your address disappears with the tab.", "دون موافقتك تبدأ الخريطة من وسط المدينة ويختفي عنوانك مع التبويب."),
  },
  assistant: {
    title: L("Faire lire mes messages par une IA", "Let an AI read my messages", "السماح لذكاء اصطناعي بقراءة رسائلي"),
    yes: L("Certains messages simples du chat sont envoyés à Claude (Anthropic, hors d'Algérie) pour mieux te comprendre. Ce qui parle de santé, de violence ou de toi en détail reste sur ton appareil.", "Some simple chat messages are sent to Claude (Anthropic, outside Algeria) to understand you better. Anything about health, violence or personal details stays on your device.", "تُرسل بعض رسائل المحادثة البسيطة إلى Claude (من Anthropic خارج الجزائر) لفهمك أفضل. ما يخص الصحة أو العنف أو تفاصيلك يبقى على جهازك."),
    no: L("Sans accord, l'assistant répond seul, sur ton appareil.", "Without it the assistant answers on its own, on your device.", "دون موافقتك يجيب المساعد وحده على جهازك."),
  },
  revision_ai: {
    title: L("Expliquer mes cours avec une IA", "Explain my courses with an AI", "شرح دروسي بالذكاء الاصطناعي"),
    yes: L("La notion que tu demandes est envoyée à un fournisseur d'IA hors d'Algérie, sans ton nom. Un message qui parle de détresse, de violence ou de santé n'est jamais envoyé.", "The notion you ask about is sent to an AI provider outside Algeria, without your name. A message about distress, violence or health is never sent.", "يُرسل المفهوم الذي تسأل عنه إلى مزوّد ذكاء اصطناعي خارج الجزائر دون اسمك. لا تُرسل أبداً رسالة عن ضيق أو عنف أو صحة."),
    no: L("Sans accord, le planning fonctionne, sans explications.", "Without it the planner works, without explanations.", "دون موافقتك يعمل البرنامج دون شروحات."),
  },
  rafiqi_personnalisation: {
    title: L("Personnaliser les réponses de Rafiqi", "Personalise Rafiqi's answers", "تخصيص إجابات رفيقي"),
    yes: L("Ta ville, ton université, tes études, tes démarches, tes rappels et tes favoris sont copiés, chiffrés, sur le serveur My Rafiqi. Rafiqi pourra s'en servir avec ton prénom pour te répondre, par une IA (Claude, d'Anthropic, hors d'Algérie). Jamais ton origine, ta santé ni un handicap.", "Your city, university, studies, steps, reminders and favourites are copied, encrypted, to the My Rafiqi server. Rafiqi can use them with your first name to answer you, through an AI (Claude, by Anthropic, outside Algeria). Never your origin, your health or a disability.", "تُنسخ مدينتك وجامعتك ودراستك وإجراءاتك وتذكيراتك ومفضلتك مشفّرة إلى خادم رفيقي. يمكن لرفيقي استعمالها مع اسمك الأول للإجابة عبر ذكاء اصطناعي (Claude من Anthropic، خارج الجزائر). لا يُرسل أبداً أصلك أو صحتك أو إعاقتك."),
    no: L("Sans accord, tout reste sur cet appareil. Le retirer efface la copie du serveur.", "Without it everything stays on this device. Withdrawing it erases the copy on the server.", "دون موافقتك يبقى كل شيء على هذا الجهاز. سحبها يمحو النسخة من الخادم."),
  },
  rafiqi_voix: {
    title: L("Parler à Rafiqi", "Talk to Rafiqi", "التحدث إلى رفيقي"),
    yes: L("Le micro sert seulement quand tu appuies dessus.", "The microphone is only used when you press it.", "يُستعمل الميكروفون فقط عندما تضغط عليه."),
    no: L("Sans accord, tu écris à Rafiqi.", "Without it, you write to Rafiqi.", "دون موافقتك تكتب إلى رفيقي."),
  },
  rafiqi_gps: {
    title: L("Chercher près de moi avec Rafiqi", "Search near me with Rafiqi", "البحث بالقرب مني مع رفيقي"),
    yes: L("Ta position sert à trouver les lieux proches, puis elle est oubliée. L'IA ne la reçoit pas.", "Your position is used to find nearby places, then forgotten. The AI does not receive it.", "يُستعمل موقعك لإيجاد الأماكن القريبة ثم يُنسى. لا يتلقاه الذكاء الاصطناعي."),
    no: L("Sans accord, Rafiqi cherche autour de ton université.", "Without it, Rafiqi searches around your university.", "دون موافقتك يبحث رفيقي حول جامعتك."),
  },
};
