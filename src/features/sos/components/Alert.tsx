"use client";

import { useEffect, useState } from "react";
import { btnPrimary, inputBase } from "@/components/ui";
import { AskConsent } from "@/features/consent/Consent";
import { L } from "@/features/hub/kit";
import { useConsents } from "@/hooks/useConsents";
import { isGranted } from "@/lib/consents";
import { tc } from "@/i18n/copyCare";
import type { Lang } from "@/lib/types";
import { sendSos, sosAvailable, sosStatus, type Sent } from "../client";
import type { SosService, SosView } from "../schema";

const T = {
  title: L("Alerter l'équipe My Rafiqi", "Alert the My Rafiqi team", "تنبيه فريق رفيقي"),
  first: L("L'équipe ne remplace pas les secours. En danger, appelle d'abord.", "The team does not replace the emergency services. In danger, call first.", "الفريق لا يعوّض النجدة. عند الخطر اتصل أولاً."),
  phone: L("Ton numéro, pour te rappeler", "Your number, to call you back", "رقمك لنعاود الاتصال بك"),
  message: L("Ce qui se passe (facultatif)", "What is happening (optional)", "ماذا يحدث (اختياري)"),
  position: L("Joindre ma position", "Attach my location", "إرفاق موقعي"),
  noPosition: L("Position non obtenue. Écris où tu es dans le message.", "Location not found. Write where you are in the message.", "تعذّر تحديد الموقع. اكتب مكانك في الرسالة."),
  send: L("Envoyer l'alerte", "Send the alert", "أرسل التنبيه"),
  sending: L("Envoi en cours… rien n'est encore confirmé.", "Sending… nothing is confirmed yet.", "جارٍ الإرسال… لم يتأكد شيء بعد."),
  failed: L("ENVOI ÉCHOUÉ. Personne n'a été prévenu de façon certaine. Appelle le 17 ou le 14.", "SENDING FAILED. We cannot confirm that anyone was told. Call 17 or 14.", "فشل الإرسال. لا يمكن تأكيد إبلاغ أي أحد. اتصل بـ 17 أو 14."),
  limit: L("ALERTE NON ENVOYÉE : trop d'alertes depuis ce réseau. Appelle le 17 ou le 14.", "ALERT NOT SENT: too many alerts from this network. Call 17 or 14.", "لم يُرسل التنبيه: تنبيهات كثيرة من هذه الشبكة. اتصل بـ 17 أو 14."),
  validation: L("ALERTE NON ENVOYÉE : vérifie ton numéro de téléphone.", "ALERT NOT SENT: check your phone number.", "لم يُرسل التنبيه: تحقق من رقم هاتفك."),
  closed: L("ALERTE NON ENVOYÉE : l'équipe n'est pas de garde. Appelle le 17 ou le 14.", "ALERT NOT SENT: the team is not on call. Call 17 or 14.", "لم يُرسل التنبيه: الفريق ليس في المناوبة. اتصل بـ 17 أو 14."),
  transmitted: L("TRANSMISE à l'équipe de garde à {t}. Personne ne l'a encore prise en charge.", "SENT to the on-call team at {t}. Nobody has taken it yet.", "أُرسل إلى فريق المناوبة على {t}. لم يتكفل به أحد بعد."),
  escalated: L("Pas de réponse : un deuxième responsable a été prévenu.", "No answer: a second person was told.", "لا رد: أُبلغ مسؤول ثانٍ."),
  unanswered: L("PERSONNE N'A RÉPONDU depuis 10 minutes. N'attends pas : appelle le 17 ou le 14.", "NOBODY HAS ANSWERED for 10 minutes. Don't wait: call 17 or 14.", "لم يجب أحد منذ 10 دقائق. لا تنتظر: اتصل بـ 17 أو 14."),
  acknowledged: L("PRISE EN CHARGE par une personne de l'équipe à {t}. Garde ton téléphone près de toi.", "TAKEN IN CHARGE by a member of the team at {t}. Keep your phone close.", "تكفّل به عضو من الفريق على {t}. أبقِ هاتفك قريباً."),
  done: L("Alerte clôturée par l'équipe.", "Alert closed by the team.", "أغلق الفريق التنبيه."),
  stale: L("Connexion perdue : ce statut n'est peut-être plus à jour.", "Connection lost: this status may be out of date.", "انقطع الاتصال: قد لا تكون هذه الحالة محدّثة."),
  hours: L("L'équipe est de garde {d}, de {a} à {b} (heure d'Alger).", "The team is on call {d}, from {a} to {b} (Algiers time).", "الفريق في المناوبة {d} من {a} إلى {b} (توقيت الجزائر)."),
};
const time = (iso?: string) => (iso ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "");
const days = (lang: Lang, list: number[]) => list.map((d) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + d)))).join(", ");
const POLL_MS = 10_000;

/** Only draws a form when the server says a team is on call now. Otherwise it says that no alert leaves this screen. */
export function SosAlert({ lang }: { lang: Lang }) {
  const [service, setService] = useState<SosService>();
  useEffect(() => {
    let live = true;
    void sosAvailable().then((s) => { if (live) setService(s); });
    return () => { live = false; };
  }, []);
  if (!service?.open) {
    return (
      <p role="note" className="rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm font-semibold">
        {tc(lang, "sos.note")}
        {service?.enabled && <span className="mt-1 block">{T.hours[lang].replace("{d}", days(lang, service.days)).replace("{a}", service.from).replace("{b}", service.to)}</span>}
      </p>
    );
  }
  return <Form lang={lang} />;
}

function Form({ lang }: { lang: Lang }) {
  const mayLocate = isGranted(useConsents(), "location");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [locate, setLocate] = useState(false);
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent>();
  const [stale, setStale] = useState(false);
  const proof = sent && "proof" in sent ? sent.proof : undefined;
  const view: SosView | undefined = sent && "view" in sent ? sent.view : undefined;
  const over = view?.status === "closed";

  useEffect(() => {
    if (!proof || over) return;
    const timer = setInterval(async () => {
      const next = await sosStatus(proof);
      setStale(!next);
      if (next) setSent({ proof, view: next });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [proof, over]);

  const position = () => new Promise<{ lat: number; lon: number } | undefined>((resolve) => {
    if (!locate || !mayLocate || !navigator.geolocation) return resolve(undefined);
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }), () => { setLost(true); resolve(undefined); }, { enableHighAccuracy: true, timeout: 6000, maximumAge: 60_000 });
  });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSent(undefined);
    setLost(false);
    const at = await position();
    setSent(await sendSos({ phone, message: message.trim() || undefined, position: at, lang }));
    setBusy(false);
  };

  return (
    <section aria-label={T.title[lang]} className="rounded-3xl border-2 border-ink-300 p-4">
      <h3 className="font-display text-xl font-semibold">{T.title[lang]}</h3>
      <p className="mt-1 text-sm text-ink-700">{T.first[lang]}</p>
      {!view && (
        <form onSubmit={send} className="mt-3 space-y-3" noValidate>
          <label className="block text-sm font-semibold">{T.phone[lang]}<input type="tel" inputMode="tel" dir="ltr" autoComplete="tel" maxLength={25} value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputBase} mt-1`} /></label>
          <label className="block text-sm font-semibold">{T.message[lang]}<textarea rows={2} dir="auto" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputBase} mt-1 h-auto py-3`} /></label>
          <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={locate} onChange={(e) => setLocate(e.target.checked)} className="size-6 accent-brand-500" />{T.position[lang]}</label>
          {locate && <AskConsent lang={lang} purpose="location" onAnswer={(yes) => { if (!yes) setLocate(false); }} />}
          <button type="submit" disabled={busy || !phone.trim()} className={`${btnPrimary} w-full`}>{T.send[lang]}</button>
        </form>
      )}
      <div role="alert" aria-live="assertive" className="mt-3 space-y-2 font-semibold">
        {busy && <p>{T.sending[lang]}</p>}
        {lost && <p className="text-sm">{T.noPosition[lang]}</p>}
        {sent && "error" in sent && <p className="rounded-2xl bg-danger-100 px-4 py-3 text-danger-600">{T[sent.error][lang]}</p>}
        {view?.status === "transmitted" && <p className="rounded-2xl bg-sun-100 px-4 py-3">{T.transmitted[lang].replace("{t}", time(view.transmittedAt))} {view.escalated && T.escalated[lang]}</p>}
        {view?.status === "unanswered" && <p className="rounded-2xl bg-danger-100 px-4 py-3 text-danger-600">{T.unanswered[lang]}</p>}
        {view?.status === "acknowledged" && <p className="rounded-2xl bg-success-100 px-4 py-3 text-success-600">{T.acknowledged[lang].replace("{t}", time(view.acknowledgedAt))}</p>}
        {over && <p className="rounded-2xl bg-ink-100 px-4 py-3">{T.done[lang]}</p>}
        {stale && !over && <p className="text-sm text-danger-600">{T.stale[lang]}</p>}
      </div>
    </section>
  );
}
