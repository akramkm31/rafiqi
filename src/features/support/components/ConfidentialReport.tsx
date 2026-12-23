"use client";

import { useState } from "react";
import { L } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { SEND_ERRORS, trySend, type SendError } from "../client";
import { MESSAGE_MAX } from "../schema";

const T = {
  who: L("Qui le lira : seulement l'administration de My Rafiqi. Ce n'est ni l'université ni la police.", "Who reads it: only the My Rafiqi administration. This is not the university or the police.", "من يقرؤه: إدارة رفيقي فقط. لسنا الجامعة ولا الشرطة."),
  trace: L("Rien n'est gardé sur cet appareil. Pour une réponse, laisse un moyen de te joindre ; sinon le signalement est anonyme.", "Nothing is kept on this device. For a reply, leave a way to reach you; otherwise the report is anonymous.", "لا يُحفظ شيء على هذا الجهاز. للحصول على رد اترك وسيلة للتواصل، وإلا يبقى البلاغ مجهولاً."),
  contact: L("Téléphone ou e-mail (facultatif)", "Phone or e-mail (optional)", "الهاتف أو البريد (اختياري)"),
  confirm: L("Je veux envoyer ce que j'ai écrit ci-dessus", "I want to send what I wrote above", "أريد إرسال ما كتبته أعلاه"),
  send: L("Envoyer le signalement", "Send the report", "أرسل البلاغ"),
  sending: L("Envoi…", "Sending…", "جارٍ الإرسال…"),
  sent: L("Signalement envoyé. Tu as bien fait de parler. Si tu es en danger, appelle les secours.", "Report sent. You did well to speak up. If you're in danger, call emergency services.", "تم إرسال البلاغ. أحسنت بالكلام. إن كنت في خطر اتصل بالإسعاف."),
};

/** Sends the confidential space's text, only after an explicit confirmation. Stores nothing locally. */
export function ConfidentialReport({ lang, text, onSent }: { lang: Lang; text: string; onSent: () => void }) {
  const [contact, setContact] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<SendError>();

  const send = async () => {
    if (text.trim().length < 5) return setError("validation");
    setBusy(true);
    setError(undefined);
    const res = await trySend({ kind: "harassment", category: "other", message: text.slice(0, MESSAGE_MAX), contact, lang });
    setBusy(false);
    if ("error" in res) return setError(res.error);
    setSent(true);
    setContact("");
    setOk(false);
    onSent();
  };

  if (sent) return <p role="status" className="mt-3 rounded-3xl border border-calm-accent bg-white p-4 font-semibold">{T.sent[lang]}</p>;

  return (
    <div className="mt-3 space-y-3 rounded-3xl border border-calm-line bg-white p-4">
      <p className="text-sm">{T.who[lang]}</p>
      <p className="text-sm text-ink-700">{T.trace[lang]}</p>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">{T.contact[lang]}</span>
        <input value={contact} maxLength={120} autoComplete="off" onChange={(e) => setContact(e.target.value)} className="h-12 w-full rounded-2xl border border-calm-line px-4" dir="auto" />
      </label>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="size-6 accent-calm-accent" />
        {T.confirm[lang]}
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-danger-600">{SEND_ERRORS[error][lang]}</p>}
      <button type="button" onClick={send} disabled={!ok || busy || !text.trim()} className="inline-flex min-h-12 items-center rounded-full bg-calm-accent px-6 font-semibold text-white disabled:bg-ink-100 disabled:text-ink-500">
        {busy ? T.sending[lang] : T.send[lang]}
      </button>
    </div>
  );
}
