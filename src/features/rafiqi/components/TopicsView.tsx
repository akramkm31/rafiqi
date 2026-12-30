"use client";

import { useEffect, useState } from "react";
import { btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { card, Empty, Field, L, Note, Page, Pill, Section } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { answerFor, TOPICS, UNIVERSITY_NAMES, type GuideView, type University } from "../topics";

export const TOPICS_TITLE = L("Demander à Rafiqi", "Ask Rafiqi", "اسأل رفيقي");
const T = {
  sub: L("Choisis un sujet, puis une question.", "Pick a topic, then a question.", "اختر موضوعاً ثم سؤالاً."),
  how: L("Ces réponses sont préparées et relues par des personnes. Aucune IA ne les écrit, et la question que tu ouvres n'est pas enregistrée.", "These answers are prepared and checked by people. No AI writes them, and the question you open is not recorded.", "هذه الأجوبة يحضّرها ويراجعها أشخاص. لا يكتبها أي ذكاء اصطناعي، ولا يُسجَّل السؤال الذي تفتحه."),
  university: L("Ton université", "Your university", "جامعتك"),
  choose: L("Choisis ton université", "Choose your university", "اختر جامعتك"),
  first: L("Les réponses changent d'une université à l'autre : choisis d'abord la tienne.", "Answers differ between universities: choose yours first.", "تختلف الأجوبة من جامعة إلى أخرى: اختر جامعتك أولاً."),
  soon: L("Pas encore prêt", "Not ready yet", "ليس جاهزاً بعد"),
  soonTitle: L("Cette réponse n'est pas encore prête", "This answer is not ready yet", "هذا الجواب ليس جاهزاً بعد"),
  soonText: L("Nous n'affichons que des informations vérifiées. En attendant, l'équipe peut t'aider.", "We only show checked information. In the meantime, the team can help you.", "لا نعرض إلا معلومات تم التحقق منها. في الانتظار، يمكن للفريق مساعدتك."),
  place: L("Où", "Where", "أين"), hours: L("Horaires", "Hours", "المواعيد"), documents: L("Documents à apporter", "Documents to bring", "الوثائق المطلوبة"), dates: L("Dates à retenir", "Dates to remember", "تواريخ مهمة"),
  source: L("Source", "Source", "المصدر"), verified: L("Vérifié le", "Checked on", "تم التحقق في"),
  common: L("Valable pour les trois universités", "Valid for all three universities", "صالح للجامعات الثلاث"),
  other: L("Cette réponse n'existe pas encore dans ta langue.", "This answer does not exist in your language yet.", "هذا الجواب غير متوفر بلغتك بعد."),
  wrong: L("Une information a changé ? Dis-le à l'équipe.", "Has something changed? Tell the team.", "هل تغيّرت معلومة؟ أخبر الفريق."),
  help: L("Écrire à l'équipe", "Write to the team", "راسل الفريق"),
  safe: L("Parler en confidence", "Talk in confidence", "تحدث بسرية"),
  urgent: L("En danger, appelle maintenant", "In danger, call now", "في خطر، اتصل الآن"),
  police: L("police", "police", "الشرطة"), civil: L("protection civile", "civil protection", "الحماية المدنية"),
  loading: L("Chargement…", "Loading…", "جارٍ التحميل…"),
  failed: L("Les réponses n'ont pas pu être chargées.", "The answers could not be loaded.", "تعذّر تحميل الأجوبة."),
  retry: L("Réessayer", "Try again", "أعد المحاولة"),
};
const PATH = "questions";

function HelpBar({ lang, openSafe }: { lang: Lang; openSafe: () => void }) {
  const call = "inline-flex min-h-11 items-center gap-1 rounded-full px-3 font-bold text-danger-600 underline underline-offset-4";
  return (
    <Section>
      <p className="flex flex-wrap items-center gap-x-2">
        <span className="font-semibold">{T.urgent[lang]}</span>
        <a className={call} href="tel:17">17 ({T.police[lang]})</a>
        <a className={call} href="tel:14">14 ({T.civil[lang]})</a>
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a href="#aide" className={btnSecondary}>{T.help[lang]}</a>
        <button type="button" className={btnSecondary} onClick={openSafe}>{T.safe[lang]}</button>
      </div>
    </Section>
  );
}

function Answer({ lang, guide: g }: { lang: Lang; guide: GuideView }) {
  const day = new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(g.verifiedOn));
  const own = { lang: g.lang, dir: g.lang === "ar" ? "rtl" : "ltr" };
  const facts = [[T.place, g.place], [T.hours, g.hours], [T.dates, g.dates]] as const;
  return (
    <Section>
      {g.lang !== lang && <div className="mb-3"><Note>{T.other[lang]}</Note></div>}
      <p {...own} className="whitespace-pre-line text-lg">{g.answer}</p>
      <dl className="mt-4 space-y-3">
        {facts.map(([label, value]) => value && <div key={label.fr}><dt className="text-sm font-bold text-ink-700">{label[lang]}</dt><dd {...own} className="whitespace-pre-line">{value}</dd></div>)}
        {g.documents.length > 0 && <div><dt className="text-sm font-bold text-ink-700">{T.documents[lang]}</dt><dd {...own}><ul className="list-disc ps-5">{g.documents.map((d) => <li key={d}>{d}</li>)}</ul></dd></div>}
      </dl>
      <div className="mt-4 border-t border-ink-100 pt-3 text-sm text-ink-700">
        <p>{T.source[lang]} : {g.sourceUrl ? <a href={g.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline"><bdi>{g.source}</bdi></a> : <bdi className="font-semibold">{g.source}</bdi>}</p>
        <p>{T.verified[lang]} {day}{g.university === "all" && <> · {T.common[lang]}</>}</p>
        <p className="mt-2"><a href="#aide" className="font-semibold text-brand-700 underline">{T.wrong[lang]}</a></p>
      </div>
    </Section>
  );
}

const row = `${card} flex min-h-16 w-full items-center gap-3 text-start font-semibold`;

/** Topic, then question, then the checked answer. Nothing can be typed here. `sub` is a topic or a question of the URL. */
export function TopicsView({ lang, sub, openSafe }: { lang: Lang; sub?: string; openSafe: () => void }) {
  // Kept for this visit only, on this page.
  const [university, setUniversity] = useState<University | "">("");
  const [got, setGot] = useState<{ lang: Lang; guides?: GuideView[] }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    fetch(`/api/rafiqi/guides?lang=${lang}`, { cache: "no-store" })
      .then(async (r) => { if (!r.ok) throw new Error(); return (await r.json()).guides as GuideView[]; })
      .then((guides) => { if (live) setGot({ lang, guides }); }, () => { if (live) setGot({ lang }); });
    return () => { live = false; };
  }, [lang, attempt]);

  const topic = TOPICS.find((t) => t.id === sub?.split(".")[0]), question = topic?.questions.find((q) => q.id === sub);
  const ready = (id: string) => (got?.guides && university ? answerFor(got.guides, id, university) : undefined);
  const notReady = <Empty icon="clock" title={T.soonTitle[lang]} text={T.soonText[lang]}><a href="#aide" className={btnPrimary}>{T.help[lang]}</a></Empty>;

  let body: React.ReactNode;
  if (got?.lang !== lang) body = <p role="status" className="px-1 text-ink-700">{T.loading[lang]}</p>;
  else if (!got.guides) body = <div role="alert"><Note tone="warn">{T.failed[lang]} <button type="button" className="min-h-11 font-bold underline" onClick={() => { setGot(undefined); setAttempt((n) => n + 1); }}>{T.retry[lang]}</button></Note></div>;
  else if (!university) body = <Note>{T.first[lang]}</Note>;
  else if (question) { const g = ready(question.id); body = g ? <Answer lang={lang} guide={g} /> : notReady; }
  else if (topic) {
    const open = topic.questions.filter((q) => ready(q.id));
    body = open.length ? <ul className="space-y-3">{open.map((q) => <li key={q.id}><a href={`#${PATH}/${q.id}`} className={`${row} hover:bg-brand-50`}><Icon name="chat" size={24} /><span>{q.text[lang]}</span></a></li>)}</ul> : notReady;
  } else body = (
    <ul className="grid gap-3 sm:grid-cols-2">
      {TOPICS.map((t) => {
        const inside = <><Icon name={t.icon} size={26} /><span className="grow">{t.title[lang]}</span></>;
        return <li key={t.id}>{t.questions.some((q) => ready(q.id))
          ? <a href={`#${PATH}/${t.id}`} className={`${row} hover:bg-brand-50`}>{inside}</a>
          : <div className={`${row} text-ink-700`}>{inside}<Pill>{T.soon[lang]}</Pill></div>}</li>;
      })}
    </ul>
  );

  return (
    <Page lang={lang} title={(question?.text ?? topic?.title ?? TOPICS_TITLE)[lang]} sub={topic ? undefined : T.sub[lang]} back={question ? `${PATH}/${topic!.id}` : topic ? PATH : "home"}>
      {!topic && <Note>{T.how[lang]}</Note>}
      <Field label={T.university[lang]}>
        <select className={inputBase} value={university} onChange={(e) => setUniversity(e.target.value as University | "")}>
          <option value="">{T.choose[lang]}</option>
          {UNIVERSITY_NAMES.map((u) => <option key={u.id} value={u.id}>{u.name[lang]}</option>)}
        </select>
      </Field>
      {body}
      <HelpBar lang={lang} openSafe={openSafe} />
    </Page>
  );
}

/** The way in, on the home page. */
export function AskRafiqiCard({ lang }: { lang: Lang }) {
  return (
    <a href={`#${PATH}`} className={`${row} mb-5 hover:bg-brand-50`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700"><Icon name="chat" size={26} /></span>
      <span><span className="block font-display text-xl">{TOPICS_TITLE[lang]}</span><span className="block font-normal text-ink-700">{T.sub[lang]}</span></span>
    </a>
  );
}
