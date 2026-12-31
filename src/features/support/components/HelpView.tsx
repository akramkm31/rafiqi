"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Icon, type IconId } from "@/components/ui/Icon";
import { areaBase, card, Field, L, Note } from "@/features/hub/kit";
import { tc, type CKey } from "@/i18n/copyCare";
import { AskConsent } from "@/features/consent/Consent";
import { useConsents } from "@/hooks/useConsents";
import { isGranted } from "@/lib/consents";
import { takeHand } from "@/features/film/bridge";
import type { Lang } from "@/lib/types";
import { replyToTicket, SEND_ERRORS, trySend, useMyTickets, type SendError } from "../client";
import { HELP_CATEGORIES, MESSAGE_MAX, type TicketView } from "../schema";

const T = {
  name: L("Ton prénom", "Your first name", "اسمك"),
  nameHint: L("facultatif, envoyé avec le message", "optional, sent with the message", "اختياري ويُرسل مع الرسالة"),
  privacy: L("Ton message est envoyé à l'équipe My Rafiqi. La réponse apparaît ici, sur cet appareil.", "Your message is sent to the My Rafiqi team. The reply shows here, on this device.", "تُرسل رسالتك إلى فريق رفيقي ويظهر الرد هنا على هذا الجهاز."),
  noConsent: L("Sans ton accord de sauvegarde, la réponse n'est visible que tant que cet onglet reste ouvert.", "Without your consent to save, the reply is only visible while this tab stays open.", "دون موافقتك على الحفظ لا يظهر الرد إلا ما دام هذا التبويب مفتوحاً."),
  sending: L("Envoi…", "Sending…", "جارٍ الإرسال…"),
  loading: L("Chargement de tes demandes…", "Loading your requests…", "جارٍ تحميل طلباتك…"),
  offline: L("Impossible de charger les réponses pour le moment.", "Can't load replies right now.", "تعذر تحميل الردود حالياً."),
  refresh: L("Actualiser", "Refresh", "تحديث"),
  whatsapp: L("Envoyer par WhatsApp", "Send by WhatsApp", "أرسل عبر واتساب"),
  copy: L("Copier mon message", "Copy my message", "انسخ رسالتي"),
  copied: L("Message copié", "Message copied", "نُسخت الرسالة"),
  otherWay: L("Tu peux l'envoyer toi-même, à ton rafiq, à un proche ou à ton université :", "You can send it yourself, to your rafiq, someone close or your university:", "يمكنك إرسالها بنفسك إلى رفيقك أو أحد أقاربك أو جامعتك:"),
  obstacle: L("Obstacle signalé", "Reported obstacle", "عائق مُبلَّغ عنه"),
};

const CATS: Record<(typeof HELP_CATEGORIES)[number], IconId> = { complaint: "flag", studies: "cap", transport: "path", procedure: "doc", housing: "home", health: "heart", safety: "shield", account: "user", other: "chat" };
const TONE: Record<string, string> = { sent: "bg-ink-100 text-ink-700", read: "bg-brand-100 text-brand-700", answered: "bg-success-100 text-success-600", closed: "bg-ink-100 text-ink-500" };

const fmt = (lang: Lang, iso: string) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const title = (lang: Lang, t: TicketView) =>
  t.kind === "obstacle" ? T.obstacle[lang] : tc(lang, `ai.c.${t.category}` as CKey);

export function HelpView({ lang, who, ticketId }: { lang: Lang; who?: string; ticketId?: string }) {
  const mine = useMyTickets();
  // Another page (a route, an adapted car) can prepare the message.
  const [hand] = useState(takeHand);
  const answers = useConsents();
  const [cat, setCat] = useState<(typeof HELP_CATEGORIES)[number]>(() => HELP_CATEGORIES.find((c) => c === hand?.cat) ?? "procedure");
  const askHealth = cat === "health" && !isGranted(answers, "health");
  const [msg, setMsg] = useState(hand?.msg ?? "");
  const [name, setName] = useState(who ?? "");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SendError>();
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(msg).then(() => setCopied(true), (e) => console.error("support: copy failed", e));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (msg.trim().length < 5) return setError("validation");
    setBusy(true);
    setError(undefined);
    const res = await trySend({ kind: "help", category: cat, message: msg, name, lang });
    setBusy(false);
    if ("error" in res) return setError(res.error);
    mine.add(res.receipt, "help");
    setMsg("");
    window.location.hash = `#aide/${res.receipt.id}`;
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketId || !reply.trim()) return;
    setBusy(true);
    setError(undefined);
    const failure = await replyToTicket({ id: ticketId, token: mine.receipts.find((r) => r.id === ticketId)?.token, message: reply });
    if (failure) setError(failure);
    else { setReply(""); mine.refresh(); }
    setBusy(false);
  };

  const errorNote = error && <p role="alert" className="text-sm font-semibold text-danger-600">{SEND_ERRORS[error][lang]}</p>;
  const loadNote = mine.offline
    ? <Note tone="warn">{T.offline[lang]} <button type="button" className={btnGhost} onClick={mine.refresh}>{T.refresh[lang]}</button></Note>
    : mine.tickets === undefined && <p role="status" className="px-1 text-ink-500">{T.loading[lang]}</p>;

  const open = ticketId ? mine.tickets?.find((t) => t.id === ticketId) : undefined;
  // A link to a request that was just sent, or still loading: show the loading state, not the form.
  if (ticketId && (open || mine.receipts.some((r) => r.id === ticketId))) {
    return (
      <div className="space-y-5">
        <a href="#aide" className={`${btnGhost} -ms-3`}><Icon name="back" size={16} />{tc(lang, "ai.back")}</a>
        {!open && loadNote}
        {open && (
          <article className={card}>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold">{title(lang, open)}</h1>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${TONE[open.status]}`}>{tc(lang, `ai.s.${open.status}` as CKey)}</span>
              <button type="button" className={btnGhost} onClick={mine.refresh}>{T.refresh[lang]}</button>
            </div>
            <ul className="mt-4 space-y-3" aria-live="polite">
              {open.thread.map((m, i) => (
                <li key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 ${m.fromTeam ? "rounded-es-md bg-brand-100" : "ms-auto rounded-ee-md border border-sun-300 bg-sun-100"}`}>
                  <p className="text-xs font-bold text-ink-500">{tc(lang, m.fromTeam ? "ai.team" : "ai.you")} · {fmt(lang, m.at)}</p>
                  <p className="whitespace-pre-wrap" dir="auto">{m.body}</p>
                </li>
              ))}
            </ul>
            <form onSubmit={sendReply} className="mt-4 flex gap-2">
              <label htmlFor="ai-reply" className="sr-only">{tc(lang, "ai.reply")}</label>
              <input id="ai-reply" value={reply} maxLength={MESSAGE_MAX} onChange={(e) => setReply(e.target.value)} className={inputBase} dir="auto" />
              <button type="submit" className={btnPrimary} disabled={busy || !reply.trim()}>{busy ? T.sending[lang] : tc(lang, "ai.reply")}</button>
            </form>
            {errorNote}
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="px-1">
        <h1 className="font-display text-3xl font-semibold">{tc(lang, "ai.title")}</h1>
        <p className="mt-1 text-ink-700">{tc(lang, "ai.sub")}</p>
      </header>
      <p role="note" className="rounded-2xl border border-danger-600/30 bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{tc(lang, "ai.urgent")}</p>
      <form onSubmit={send} className={`${card} space-y-4`} noValidate>
        <fieldset>
          <legend className="mb-2 font-display text-lg font-semibold">{tc(lang, "ai.cat")}</legend>
          <div className="flex flex-wrap gap-2">
            {HELP_CATEGORIES.map((id) => (
              <label key={id} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand-500 ${cat === id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100"}`}>
                <input type="radio" name="cat" value={id} checked={cat === id} onChange={() => setCat(id)} className="sr-only" />
                <Icon name={CATS[id]} size={16} />{tc(lang, `ai.c.${id}` as CKey)}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="ai-msg" className="mb-1 block font-display text-lg font-semibold">{tc(lang, "ai.msg")}</label>
          <textarea id="ai-msg" rows={5} dir="auto" maxLength={MESSAGE_MAX} value={msg} onChange={(e) => { setMsg(e.target.value); setError(undefined); }} aria-invalid={error === "validation"} className={areaBase} />
        </div>
        <Field label={T.name[lang]} hint={T.nameHint[lang]}>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputBase} dir="auto" />
        </Field>
        {askHealth && <AskConsent lang={lang} purpose="health" />}
        {errorNote}
        {error === "network" && msg.trim() && (
          <div className="rounded-2xl bg-ink-50 p-4">
            <p className="text-sm font-semibold">{T.otherWay[lang]}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className={btnSecondary} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}><Icon name="send" size={18} />{T.whatsapp[lang]}</a>
              <button type="button" className={btnSecondary} onClick={copy}><Icon name="doc" size={18} />{copied ? T.copied[lang] : T.copy[lang]}</button>
            </div>
          </div>
        )}
        <button type="submit" className={btnPrimary} disabled={busy || askHealth}>{busy ? T.sending[lang] : tc(lang, "ai.send")}</button>
        <p className="text-xs text-ink-500">{T.privacy[lang]} {!isGranted(answers, "save") && T.noConsent[lang]}</p>
      </form>

      <section aria-labelledby="ai-mine" className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="ai-mine" className="font-display text-xl font-semibold">{tc(lang, "ai.mine")}</h2>
          {mine.receipts.length > 0 && <button type="button" className={btnSecondary} onClick={mine.refresh}>{T.refresh[lang]}</button>}
        </div>
        {loadNote}
        {mine.tickets?.length === 0 && <p className="mt-2 text-ink-500">{tc(lang, "ai.empty")}</p>}
        <ul className="mt-2 divide-y divide-ink-100">
          {mine.tickets?.map((t) => (
            <li key={t.id}>
              <a href={`#aide/${t.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="min-w-0"><span className="block truncate font-semibold" dir="auto">{t.thread[0]?.body}</span><span className="text-sm text-ink-500">{title(lang, t)} · {fmt(lang, t.createdAt)}</span></span>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${TONE[t.status]}`}>{tc(lang, `ai.s.${t.status}` as CKey)}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
