"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { btnPrimary, inputBase } from "@/components/ui";
import { Icon, type IconId } from "@/components/ui/Icon";
import { FilmDoor, FilmWait } from "@/features/film/FilmDoor";
import { areaBase, Field, L } from "@/features/hub/kit";
import { SEND_ERRORS, trySend, type SendError } from "@/features/support/client";
import { MESSAGE_MAX, OFFER_CATEGORIES } from "@/features/support/schema";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import type { Lang } from "@/lib/types";

const NEEDS = ["student_search", "offer"] as const;
type Need = (typeof NEEDS)[number];
type OfferType = (typeof OFFER_CATEGORIES)[number];

const T = {
  tab: { student_search: L("Recruter un étudiant", "Hire a student", "توظيف طالب"), offer: L("Proposer une offre", "Make an offer", "تقديم عرض") },
  intro: {
    student_search: L("Stage, job, mission ou projet : dis-nous quel profil tu cherches. L'équipe My Rafiqi te recontacte.", "Internship, job, task or project: tell us who you're looking for. The My Rafiqi team will get back to you.", "تربص أو عمل أو مهمة أو مشروع: أخبرنا عمّن تبحث، وسيتواصل معك فريق رفيقي."),
    offer: L("Restaurant, transport, logement, cours, remise… décris ton offre. L'équipe My Rafiqi la vérifie avant d'en parler aux étudiants.", "Restaurant, transport, housing, lessons, a discount… describe your offer. The My Rafiqi team checks it before students hear of it.", "مطعم أو نقل أو سكن أو دروس أو تخفيض… صف عرضك، وسيتحقق منه فريق رفيقي قبل إعلام الطلبة."),
  },
  type: L("Quel service proposes-tu ?", "What service do you offer?", "ما الخدمة التي تقدمها؟"),
  types: { offer_restaurant: L("Restaurant / café", "Restaurant / café", "مطعم / مقهى"), offer_transport: L("Transport", "Transport", "نقل"), offer_housing: L("Logement", "Housing", "سكن"), offer: L("Autre", "Other", "أخرى") },
  msg: { student_search: L("Qui cherches-tu, et pour quoi ?", "Who are you looking for, and what for?", "عمّن تبحث ولأي غرض؟"), offer: L("Décris ton offre (ville, prix, dates)", "Describe your offer (city, price, dates)", "صف عرضك (المدينة والسعر والتواريخ)") },
  name: L("Ton nom ou ton organisme", "Your name or organisation", "اسمك أو اسم مؤسستك"),
  contact: L("Téléphone ou e-mail", "Phone or e-mail", "الهاتف أو البريد الإلكتروني"),
  privacy: L("Tes coordonnées servent à te répondre. Une offre et son contact ne sont publiés qu'avec ton accord. My Rafiqi ne transmet jamais les coordonnées d'un étudiant sans son accord.", "Your details are used to reply to you. An offer and its contact are published only with your agreement. My Rafiqi never passes on a student's details without their consent.", "تُستعمل بياناتك للرد عليك، ولا يُنشر العرض وجهة الاتصال إلا بموافقتك، ولا يشارك رفيقي بيانات أي طالب دون موافقته."),
  missing: L("Remplis les trois champs (message : 5 caractères au moins).", "Fill in all three fields (message: at least 5 characters).", "املأ الحقول الثلاثة (الرسالة 5 أحرف على الأقل)."),
  pickType: L("Choisis d'abord le type de service.", "First choose the type of service.", "اختر نوع الخدمة أولاً."),
  other: L("Écris ton service", "Write your service", "اكتب خدمتك"),
  missingOther: L("Écris ton service.", "Write your service.", "اكتب خدمتك."),
  send: L("Envoyer ma demande", "Send my request", "إرسال طلبي"),
  sending: L("Envoi…", "Sending…", "جارٍ الإرسال…"),
  done: L("Demande envoyée ✓", "Request sent ✓", "تم إرسال طلبك ✓"),
  doneSub: L("L'équipe My Rafiqi te répondra à :", "The My Rafiqi team will reply to:", "سيرد عليك فريق رفيقي على:"),
  steps: [
    L("Tu envoies ta demande", "You send your request", "ترسل طلبك"),
    L("L'équipe My Rafiqi la vérifie", "The My Rafiqi team checks it", "يتحقق منه فريق رفيقي"),
    L("Nous te contactons", "We contact you", "نتواصل معك"),
  ],
  lead: L("Recrute un étudiant ou propose un service : restaurant, transport, logement et plus.", "Hire a student or offer a service: restaurant, transport, housing and more.", "وظّف طالباً أو قدّم خدمة: مطعم أو نقل أو سكن وغيرها."),
  title: L("Travaillons avec les étudiants", "Let's work with students", "لنعمل مع الطلبة"),
  home: L("Retour à l'accueil", "Back to home", "العودة إلى الرئيسية"),
  app: L("Retour à My Rafiqi", "Back to My Rafiqi", "العودة إلى رفيقي"),
  next: L("Et après ?", "What happens next?", "وماذا بعد؟"),
};
const ICONS: Record<OfferType, IconId> = { offer_restaurant: "heart", offer_transport: "path", offer_housing: "home", offer: "plus" };

export function PartnerForm({ initial }: { initial: Need }) {
  const [lang, setLang] = useLang();
  const hydrated = useHydrated();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  if (!hydrated) return <FilmWait />;
  // Opened from the app: back to the app.
  const back = document.referrer.startsWith(`${window.location.origin}/accueil`) ? "/accueil#partenaires" : "/";
  return (
    <FilmDoor film="partenaires" title={T.title[lang]} lang={lang} setLang={setLang} back={back}>
      <Form initial={initial} lang={lang} home={back} />
    </FilmDoor>
  );
}

function Form({ initial, lang, home }: { initial: Need; lang: Lang; home: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [need, setNeed] = useState<Need>(initial);
  const [offerType, setOfferType] = useState<OfferType>();
  const [other, setOther] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<SendError | "missing" | "type" | "other">();

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const category = need === "offer" ? offerType : need;
    if (!category) return setError("type");
    const isOther = category === "offer";
    if (isOther && !other.trim()) return setError("other");
    if (!name.trim() || !contact.trim() || msg.trim().length < 5) {
      form.current?.querySelector<HTMLElement>(!name.trim() ? "[name=who]" : !contact.trim() ? "[name=reach]" : "[name=what]")?.focus();
      return setError("missing");
    }
    setBusy(true);
    setError(undefined);
    // The team reads a free-text service type as the first line of the message.
    const message = isOther ? `Service : ${other.trim()}\n\n${msg}` : msg;
    const res = await trySend({ kind: "help", category, name, contact, message, lang });
    setBusy(false);
    if ("error" in res) return setError(res.error);
    setSent(true);
  };

  if (sent) {
    return (
      <section className="space-y-3 rounded-2xl border border-ink-100 bg-white p-5" role="status">
        <h2 className="text-2xl font-bold">{T.done[lang]}</h2>
        <p className="text-ink-700">{T.doneSub[lang]} <strong dir="auto" className="break-words text-ink-900">{contact}</strong></p>
        <Link href={home} className={`${btnPrimary} w-full !rounded-xl`}>{home === "/" ? T.home[lang] : T.app[lang]}</Link>
      </section>
    );
  }
  return (
    <div>
      <p className="mb-4 text-ink-700">{T.lead[lang]}</p>
      <div role="group" aria-label={T.title[lang]} className="grid grid-cols-2 gap-1 rounded-2xl border border-ink-100 bg-white p-1">
        {NEEDS.map((id) => (
          <button key={id} type="button" aria-pressed={need === id} onClick={() => { setNeed(id); setError(undefined); }} className={`min-h-12 rounded-xl px-2 text-base font-semibold leading-tight transition-colors ${need === id ? "bg-sun-500 text-ink-900" : "text-ink-700 hover:bg-brand-50"}`}>{T.tab[id][lang]}</button>
        ))}
      </div>
      <form ref={form} onSubmit={send} noValidate className="mt-4 space-y-4 rounded-2xl border border-ink-100 bg-white p-5">
        <p className="text-ink-700">{T.intro[need][lang]}</p>
        {need === "offer" && (
          <fieldset>
            <legend className="mb-2 font-semibold">{T.type[lang]}</legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(max(8rem,calc(50%-0.5rem)),1fr))] gap-2">
              {OFFER_CATEGORIES.map((id) => (
                <label key={id} className={`flex min-h-13 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand-500 ${offerType === id ? "border-brand-500 bg-brand-50" : "border-ink-100"}`}>
                  <input type="radio" name="offer-type" checked={offerType === id} onChange={() => { setOfferType(id); setError(undefined); }} className="sr-only" />
                  <Icon name={ICONS[id]} size={18} className="shrink-0 text-brand-600" />{T.types[id][lang]}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {need === "offer" && offerType === "offer" && (
          <Field label={T.other[lang]}><input autoFocus value={other} maxLength={60} onChange={(e) => { setOther(e.target.value); setError(undefined); }} className={inputBase} dir="auto" /></Field>
        )}
        <Field label={T.name[lang]}><input name="who" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputBase} dir="auto" autoComplete="name" /></Field>
        <Field label={T.contact[lang]}><input name="reach" value={contact} maxLength={120} onChange={(e) => setContact(e.target.value)} className={inputBase} dir="auto" /></Field>
        <Field label={T.msg[need][lang]}><textarea name="what" rows={4} value={msg} maxLength={MESSAGE_MAX - 80} onChange={(e) => setMsg(e.target.value)} className={areaBase} dir="auto" /></Field>
        {error && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{error === "type" ? T.pickType[lang] : error === "other" ? T.missingOther[lang] : error === "missing" ? T.missing[lang] : SEND_ERRORS[error][lang]}</p>}
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full !rounded-xl`}>{busy ? T.sending[lang] : T.send[lang]}</button>
        <p className="text-sm text-ink-500">{T.privacy[lang]}</p>
      </form>
      <h2 className="mt-8 text-xl font-bold">{T.next[lang]}</h2>
      <ol className="mt-3 space-y-3">
        {T.steps.map((step, i) => (
          <li key={i} className="flex items-center gap-3 font-semibold">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sun-500 font-bold text-ink-900">{i + 1}</span>
            {step[lang]}
          </li>
        ))}
      </ol>
    </div>
  );
}
