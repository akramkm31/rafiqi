"use client";

import { AskConsent } from "@/features/consent/Consent";
import Link from "next/link";
import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { Icon, type IconId } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import type { Lang, Prefs } from "@/lib/types";
import { Check, L, Note, Page, Saved, Section, useStored, type L3 } from "../kit";

/* ───────── Shared pieces ───────── */

const S = {
  copy: L("Copier", "Copy", "نسخ"),
  copied: L("Copié", "Copied", "تم النسخ"),
  noCopy: L("Copie impossible : sélectionne le texte à la main.", "Couldn't copy: select the text by hand.", "تعذر النسخ: حدد النص يدوياً."),
  urgent: L("En danger maintenant ? Protection civile 14, police 17, gendarmerie 1055.", "In danger now? Civil protection 14, police 17, gendarmerie 1055.", "في خطر الآن؟ الحماية المدنية 14، الشرطة 17، الدرك الوطني 1055."),
  urgentLink: L("Page urgence", "Emergency page", "صفحة الطوارئ"),
  notLegal: L("Information générale, pas un conseil juridique. Vérifie auprès de ton université ou d'un avocat avant une démarche importante.", "General information, not legal advice. Check with your university or a lawyer before any important step.", "معلومات عامة وليست استشارة قانونية. تحقق مع جامعتك أو محامٍ قبل أي إجراء مهم."),
};

function Urgent({ lang }: { lang: Lang }) {
  return (
    <p role="note" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-danger-600/30 bg-danger-100 px-4 py-2 text-sm font-semibold text-danger-600">
      <span>{S.urgent[lang]}</span>
      <Link href="/urgence" className="inline-flex min-h-11 items-center underline underline-offset-4">{S.urgentLink[lang]}</Link>
    </p>
  );
}

function CopyButton({ lang, text }: { lang: Lang; text: string }) {
  const [state, setState] = useState<"" | "ok" | "no">("");
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className={btnSecondary} onClick={() => navigator.clipboard.writeText(text).then(() => setState("ok"), () => setState("no"))}>
        <Icon name={state === "ok" ? "check" : "doc"} size={18} />
        {(state === "ok" ? S.copied : S.copy)[lang]}
      </button>
      <span role="status" className="text-sm font-semibold text-danger-600">{state === "no" ? S.noCopy[lang] : ""}</span>
    </span>
  );
}

function Picker<T extends string>({ label, options, value, onChange, lang }: { label: string; options: { id: T; icon: IconId; title: L3 }[]; value: T; onChange: (v: T) => void; lang: Lang }) {
  return (
    <fieldset>
      <legend className="mb-2 px-1 font-display text-xl font-semibold">{label}</legend>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {options.map((o) => (
          <label key={o.id} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white p-3 text-sm font-semibold leading-snug has-focus-visible:outline-2 has-focus-visible:outline-brand-500 ${value === o.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 hover:border-brand-200"}`}>
            <input type="radio" name={label} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="sr-only" />
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name={o.icon} size={22} /></span>
            <span className="min-w-0 break-words">{o.title[lang]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Steps({ items, lang }: { items: L3[]; lang: Lang }) {
  return (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">{i + 1}</span>
          <span>{it[lang]}</span>
        </li>
      ))}
    </ol>
  );
}

/** A sentence to show to someone: Arabic first and large, because that is who will read it. */
function ShowPhrase({ phrase, lang }: { phrase: L3; lang: Lang }) {
  return (
    <li className="rounded-2xl bg-ink-50 p-4">
      <p lang="ar" dir="rtl" className="text-xl font-semibold leading-relaxed">{phrase.ar}</p>
      <p lang="fr" dir="ltr" className="mt-2 text-start text-ink-700">{phrase.fr}</p>
      {lang === "en" && <p lang="en" dir="ltr" className="mt-1 text-start text-sm text-ink-500">{phrase.en}</p>}
      <div className="mt-3"><CopyButton lang={lang} text={`${phrase.ar}\n${phrase.fr}`} /></div>
    </li>
  );
}

/* ───────────────────────── Students with disabilities ───────────────────────── */

type Need = "mobility" | "sight" | "hearing" | "speech" | "learning" | "health";

const NEEDS: { id: Need; icon: IconId; title: L3; ask: L3[]; phrases: L3[]; setup?: Partial<Prefs> }[] = [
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

const H = {
  title: L("Étudiants en situation de handicap", "Students with disabilities", "الطلبة ذوو الإعاقة"),
  sub: L("Ce que tu peux demander, comment le dire, et les outils pour le faire. Pas besoin de compte ni de donner ton diagnostic.", "What you can ask for, how to say it, and the tools to do it. No account needed, and no need to share your diagnosis.", "ما يمكنك طلبه وكيف تقوله والأدوات لفعل ذلك. دون حساب ودون الإفصاح عن تشخيصك."),
  pick: L("Qu'est-ce qui est difficile ?", "What is difficult?", "ما الذي يصعب عليك؟"),
  ask: L("Ce que tu peux demander à l'université", "What you can ask the university for", "ما يمكنك طلبه من الجامعة"),
  askNote: L("Les aménagements dépendent de ton établissement : c'est lui qui décide.", "Accommodations depend on your institution: it makes the decision.", "التكييفات تختلف حسب مؤسستك، وهي صاحبة القرار."),
  prepare: L("Préparer ma demande", "Prepare my request", "حضّر طلبي"),
  phrases: L("Phrases à montrer", "Sentences to show", "عبارات لعرضها"),
  adapt: L("Adapter My Rafiqi maintenant", "Adapt My Rafiqi now", "كيّف رفيقي الآن"),
  scale: L("Texte très grand", "Very large text", "نص كبير جداً"),
  contrast: L("Contraste fort", "High contrast", "تباين قوي"),
  dyslexia: L("Lecture facilitée (dyslexie)", "Easier reading (dyslexia)", "قراءة أسهل (عسر القراءة)"),
  read: L("Lecture vocale", "Read aloud", "القراءة الصوتية"),
  motion: L("Moins d'animations", "Less motion", "حركة أقل"),
  apply: L("Appliquer les réglages conseillés", "Apply the suggested settings", "طبّق الإعدادات المقترحة"),
  path: L("Mon dossier, étape par étape", "My file, step by step", "ملفي خطوة بخطوة"),
  progress: L("{a} sur {b} faits", "{a} of {b} done", "{a} من {b}"),
  rights: L("Tes droits", "Your rights", "حقوقك"),
  tools: L("Outils", "Tools", "أدوات"),
  route: L("Guide de trajet", "Route guide", "دليل المسار"),
  obstacle: L("Signaler un obstacle", "Report an obstacle", "الإبلاغ عن عائق"),
  team: L("Écrire à l'équipe", "Write to the team", "راسل الفريق"),
};

const FILE: L3[] = [
  L("Demander un certificat médical récent qui décrit les besoins", "Get a recent medical certificate describing the needs", "استخرج شهادة طبية حديثة تصف الاحتياجات"),
  L("Algériens : se renseigner sur la carte de personne handicapée à la Direction de l'action sociale de la wilaya", "Algerian nationals: ask about the disability card at the wilaya's Social Action Directorate", "للجزائريين: استفسر عن بطاقة الشخص المعوق لدى مديرية النشاط الاجتماعي بالولاية"),
  L("Aller voir le chef de département ou la scolarité avant le début du semestre", "See the head of department or the registrar before the semester starts", "قابل رئيس القسم أو مصلحة التدريس قبل بداية السداسي"),
  L("Déposer la demande d'aménagement par écrit et garder une copie datée", "Submit the accommodation request in writing and keep a dated copy", "أودع طلب التكييف كتابياً واحتفظ بنسخة مؤرخة"),
  L("Résident en cité : demander une chambre accessible à la résidence", "Living on campus: ask the residence for an accessible room", "إن كنت مقيماً: اطلب غرفة مهيأة من الإقامة"),
  L("Vérifier la salle de chaque examen une semaine avant", "Check the room for each exam a week ahead", "تحقق من قاعة كل امتحان قبله بأسبوع"),
];

const RIGHTS_H: L3[] = [
  L("La loi n° 02-09 du 8 mai 2002 porte sur la protection et la promotion des personnes handicapées en Algérie, y compris leur accès à l'enseignement.", "Law 02-09 of 8 May 2002 covers the protection and promotion of persons with disabilities in Algeria, including access to education.", "القانون رقم 02-09 المؤرخ في 8 ماي 2002 يتعلق بحماية الأشخاص المعوقين وترقيتهم في الجزائر، بما في ذلك حقهم في التعليم."),
  L("L'Algérie a ratifié en 2009 la Convention de l'ONU relative aux droits des personnes handicapées, dont l'article 24 garantit l'accès à l'enseignement supérieur.", "Algeria ratified the UN Convention on the Rights of Persons with Disabilities in 2009. Its article 24 guarantees access to higher education.", "صادقت الجزائر سنة 2009 على اتفاقية الأمم المتحدة لحقوق الأشخاص ذوي الإعاقة، ومادتها 24 تضمن الوصول إلى التعليم العالي."),
  L("Ton diagnostic est une donnée de santé. Ne le donne qu'à qui en a besoin pour traiter ta demande.", "Your diagnosis is health data. Only give it to someone who needs it to handle your request.", "تشخيصك معطى صحي. لا تقدمه إلا لمن يحتاجه لمعالجة طلبك."),
];

export function DisabilityView({ lang, prefs, setPrefs }: { lang: Lang; prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void }) {
  const [id, setId] = useState<Need>("mobility");
  const [done, setDone, failed] = useStored<number[]>("disability.file", [], "disability");
  const need = NEEDS.find((n) => n.id === id)!;
  return (
    <Page lang={lang} title={H.title[lang]} sub={H.sub[lang]}>
      <Urgent lang={lang} />
      <Picker label={H.pick[lang]} options={NEEDS} value={id} onChange={setId} lang={lang} />

      <Section title={H.ask[lang]}>
        <Steps items={need.ask} lang={lang} />
        <p className="mt-4 text-sm text-ink-500">{H.askNote[lang]}</p>
        <a href="#amenagement" className={`${btnPrimary} mt-3`}>{H.prepare[lang]}</a>
      </Section>

      <Section title={H.phrases[lang]}>
        <ul className="grid gap-3 lg:grid-cols-2">
          {need.phrases.map((p) => <ShowPhrase key={p.fr} phrase={p} lang={lang} />)}
        </ul>
      </Section>

      <Section title={H.adapt[lang]}>
        <div className="divide-y divide-ink-100">
          <Switch checked={prefs.scale === 150} onChange={(v) => setPrefs({ scale: v ? 150 : 100 })} label={H.scale[lang]} />
          <Switch checked={prefs.contrast} onChange={(v) => setPrefs({ contrast: v })} label={H.contrast[lang]} />
          <Switch checked={prefs.dyslexia} onChange={(v) => setPrefs({ dyslexia: v })} label={H.dyslexia[lang]} />
          <Switch checked={prefs.readAloud} onChange={(v) => setPrefs({ readAloud: v })} label={H.read[lang]} />
          <Switch checked={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} label={H.motion[lang]} />
        </div>
        {need.setup && <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setPrefs(need.setup!)}>{H.apply[lang]}</button>}
      </Section>

      <Section title={H.path[lang]}>
        <p role="status" className="text-sm font-semibold text-brand-700">{H.progress[lang].replace("{a}", String(done.length)).replace("{b}", String(FILE.length))}</p>
        <div className="mt-1">
          {FILE.map((step, i) => (
            <Check key={i} label={step[lang]} checked={done.includes(i)} onChange={(v) => setDone(v ? [...done, i] : done.filter((x) => x !== i))} />
          ))}
        </div>
        {done.length > 0 && <AskConsent lang={lang} purpose="disability" className="mt-3" />}
        <Saved lang={lang} show={false} failed={failed} />
      </Section>

      <Section title={H.rights[lang]}>
        <ul className="space-y-2.5">
          {RIGHTS_H.map((r, i) => <li key={i} className="flex gap-3"><Icon name="shield" size={20} className="mt-0.5 shrink-0 text-brand-500" /><span>{r[lang]}</span></li>)}
        </ul>
        <p className="mt-4 text-sm text-ink-500">{S.notLegal[lang]}</p>
      </Section>

      <Section title={H.tools[lang]}>
        <div className="flex flex-wrap gap-3">
          <a href="#trajet" className={btnSecondary}><Icon name="path" size={18} />{H.route[lang]}</a>
          <a href="#obstacle" className={btnSecondary}><Icon name="flag" size={18} />{H.obstacle[lang]}</a>
          <a href="#aide" className={btnSecondary}><Icon name="chat" size={18} />{H.team[lang]}</a>
        </div>
      </Section>
    </Page>
  );
}

/* ───────────────────────── Minority communities: problem solver ───────────────────────── */

type Problem = "racism" | "housing" | "language" | "faith" | "study" | "alone";

const PROBLEMS: { id: Problem; icon: IconId; title: L3; now: L3[]; who: L3[]; message: L3 }[] = [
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

const C = {
  title: L("Communautés minoritaires : résoudre un problème", "Minority communities: solve a problem", "المجتمعات الأقلية: حلّ مشكلة"),
  sub: L("Étudiant étranger, d'une autre région, d'une autre langue ou d'une autre foi. Choisis ce qui t'arrive : quoi faire, à qui parler, quoi écrire.", "International student, from another region, language or faith. Pick what is happening: what to do, who to talk to, what to write.", "طالب أجنبي أو من منطقة أو لغة أو ديانة أخرى. اختر ما يحدث لك: ماذا تفعل، مع من تتكلم، وماذا تكتب."),
  pick: L("Qu'est-ce qui t'arrive ?", "What is happening?", "ما الذي يحدث لك؟"),
  now: L("À faire maintenant", "Do this now", "افعل هذا الآن"),
  who: L("À qui t'adresser", "Who to go to", "إلى من تتوجه"),
  message: L("Message prêt à adapter", "A message you can adapt", "رسالة جاهزة لتعديلها"),
  writeIn: L("Langue du message", "Message language", "لغة الرسالة"),
  safe: L("Tu ne veux pas signaler tout de suite ?", "Not ready to report it?", "لست مستعداً للتبليغ الآن؟"),
  safeText: L("C'est ton choix. Tu peux d'abord en parler dans l'espace confidentiel, ou écrire à l'équipe My Rafiqi. Si porter plainte te semble risqué dans ta situation, demande conseil avant.", "That is your choice. You can talk in the confidential space first, or write to the My Rafiqi team. If filing a complaint feels risky in your situation, get advice before you do.", "هذا قرارك. يمكنك التحدث أولاً في المساحة الآمنة أو مراسلة فريق رفيقي. وإن بدا لك تقديم شكوى محفوفاً بالمخاطر في وضعك فاطلب المشورة قبل ذلك."),
  openSafe: L("Ouvrir l'espace confidentiel", "Open the confidential space", "افتح المساحة الآمنة"),
  team: L("Écrire à l'équipe", "Write to the team", "راسل الفريق"),
};

const LANG_NAMES: { id: Lang; label: string }[] = [{ id: "fr", label: "Français" }, { id: "ar", label: "العربية" }, { id: "en", label: "English" }];

export function MinoritiesView({ lang, openSafe }: { lang: Lang; openSafe: () => void }) {
  const [id, setId] = useState<Problem>("racism");
  const [msgLang, setMsgLang] = useState<Lang>(lang);
  const p = PROBLEMS.find((x) => x.id === id)!;
  return (
    <Page lang={lang} title={C.title[lang]} sub={C.sub[lang]}>
      <Urgent lang={lang} />
      <Picker label={C.pick[lang]} options={PROBLEMS} value={id} onChange={setId} lang={lang} />

      <Section title={C.now[lang]}>
        <Steps items={p.now} lang={lang} />
      </Section>

      <Section title={C.who[lang]}>
        <ul className="space-y-2.5">
          {p.who.map((w, i) => <li key={i} className="flex gap-3"><Icon name="people" size={20} className="mt-0.5 shrink-0 text-brand-500" /><span>{w[lang]}</span></li>)}
        </ul>
        <p className="mt-4 text-sm text-ink-500">{S.notLegal[lang]}</p>
      </Section>

      <Section title={C.message[lang]}>
        <div role="group" aria-label={C.writeIn[lang]} className="flex flex-wrap gap-2">
          {LANG_NAMES.map((l) => (
            <button key={l.id} type="button" lang={l.id} aria-pressed={msgLang === l.id} onClick={() => setMsgLang(l.id)}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${msgLang === l.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
              {l.label}
            </button>
          ))}
        </div>
        <p lang={msgLang} dir={msgLang === "ar" ? "rtl" : "ltr"} className="my-3 whitespace-pre-wrap rounded-2xl bg-ink-50 p-4 text-start leading-relaxed">{p.message[msgLang]}</p>
        <CopyButton key={`${id}.${msgLang}`} lang={lang} text={p.message[msgLang]} />
      </Section>

      <Note>
        <strong className="block">{C.safe[lang]}</strong>
        <span className="mt-1 block">{C.safeText[lang]}</span>
        <span className="mt-3 flex flex-wrap gap-3">
          <button type="button" className={btnPrimary} onClick={openSafe}><Icon name="lock" size={18} />{C.openSafe[lang]}</button>
          <a href="#aide" className={btnGhost}>{C.team[lang]}</a>
        </span>
      </Note>
    </Page>
  );
}
