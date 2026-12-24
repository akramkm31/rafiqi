"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { FilterChips } from "@/components/shared";
import { Switch } from "@/components/ui/Switch";
import { SEND_ERRORS, trySend, useMyTickets, type SendError } from "@/features/support/client";
import { AskConsent } from "@/features/consent/Consent";
import type { Lang, Prefs } from "@/lib/types";
import { c, Check, Empty, Field, L, Note, Page, Pill, Saved, Section, useStored, areaBase, type L3 } from "../kit";

/* ───────────────────────── My accessibility mode ───────────────────────── */

const M = {
  title: L("Mon mode accessibilité", "My accessibility mode", "وضع إمكانية الوصول"),
  sub: L("Personne ne voit ces choix. Tu peux les changer quand tu veux.", "Nobody sees these choices. Change them whenever you like.", "لا أحد يرى هذه الاختيارات ويمكنك تغييرها متى شئت."),
  needs: L("Ce qui m'aiderait", "What would help me", "ما يساعدني"),
  display: L("Affichage, tout de suite", "Display, right away", "العرض فوراً"),
  big: L("Texte plus grand", "Larger text", "نص أكبر"),
  contrast: L("Contraste fort", "High contrast", "تباين قوي"),
  read: L("Lecture vocale", "Read aloud", "القراءة الصوتية"),
  motion: L("Moins d'animations", "Less motion", "حركة أقل"),
  all: L("Tous les réglages", "All settings", "كل الإعدادات"),
  tools: L("Mes outils", "My tools", "أدواتي"),
};
const NEEDS: [string, L3][] = [
  ["mobility", L("Me déplacer", "Getting around", "التنقل")], ["sight", L("Voir", "Seeing", "الرؤية")], ["hearing", L("Entendre", "Hearing", "السمع")],
  ["speech", L("Parler", "Speaking", "الكلام")], ["invisible", L("Handicap invisible", "Invisible disability", "إعاقة غير ظاهرة")], ["chronic", L("Maladie chronique", "Chronic illness", "مرض مزمن")],
];

export function AccessModeView({ lang, prefs, setPrefs, openPanel }: { lang: Lang; prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void; openPanel: () => void }) {
  const [needs, setNeeds, failed] = useStored<string[]>("needs", [], "disability");
  return (
    <Page lang={lang} title={M.title[lang]} sub={M.sub[lang]}>
      <Section title={M.needs[lang]}>
        <div className="grid sm:grid-cols-2">
          {NEEDS.map(([id, label]) => <Check key={id} label={label[lang]} checked={needs.includes(id)} onChange={(v) => setNeeds(v ? [...needs, id] : needs.filter((x) => x !== id))} />)}
        </div>
        {needs.length > 0 && <AskConsent lang={lang} purpose="disability" className="mt-3" />}
        <Saved lang={lang} show={false} failed={failed} />
      </Section>
      <Section title={M.display[lang]}>
        <div className="divide-y divide-ink-100">
          <Switch checked={prefs.scale > 100} onChange={(v) => setPrefs({ scale: v ? 125 : 100 })} label={M.big[lang]} />
          <Switch checked={prefs.contrast} onChange={(v) => setPrefs({ contrast: v })} label={M.contrast[lang]} />
          <Switch checked={prefs.readAloud} onChange={(v) => setPrefs({ readAloud: v })} label={M.read[lang]} />
          <Switch checked={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} label={M.motion[lang]} />
        </div>
        <button type="button" className={`${btnGhost} -ms-3`} onClick={openPanel}>{M.all[lang]}</button>
      </Section>
      <Section title={M.tools[lang]}>
        <div className="flex flex-wrap gap-3">
          {([["trajet", L("Guide de trajet", "Route guide", "دليل المسار")], ["amenagement", L("Demande d'aménagement", "Accommodation request", "طلب تكييف")], ["obstacle", L("Signaler un obstacle", "Report an obstacle", "الإبلاغ عن عائق")], ["voiture", L("Voiture adaptée", "Adapted car", "سيارة مكيّفة")]] as const).map(([id, label]) => (
            <a key={id} href={`#${id}`} className={btnSecondary}>{label[lang]}</a>
          ))}
        </div>
      </Section>
    </Page>
  );
}

/* ───────────────────────── Route guide ───────────────────────── */

const R = {
  title: L("Guide de trajet", "Route guide", "دليل المسار"),
  sub: L("D'où à où, et comment tu veux passer.", "From where to where, and how you want to go.", "من أين إلى أين وبأي طريقة."),
  from: L("Je suis à", "I am at", "أنا في"),
  to: L("Je vais à", "I'm going to", "أذهب إلى"),
  mode: L("Mode", "Mode", "النمط"),
  stepFree: L("Sans escaliers", "Step-free", "دون أدراج"), short: L("Le plus court", "Shortest", "الأقصر"), calm: L("Calme", "Calm", "هادئ"),
  go: L("Chercher le chemin", "Find the way", "ابحث عن الطريق"),
  noData: L("Le plan accessible du campus n'est pas encore relevé", "The accessible campus map isn't surveyed yet", "لم يُنجز بعد المسح الميداني للحرم"),
  noDataText: L("My Rafiqi ne te donnera pas un chemin qu'il n'a pas vérifié. Ouvre la carte, ou demande de l'aide : l'équipe te répond.", "My Rafiqi won't give you a route it hasn't checked. Open the map or ask for help: the team answers.", "لن يعطيك رفيقي طريقاً لم يتحقق منه. افتح الخريطة أو اطلب المساعدة."),
  map: L("Ouvrir la carte", "Open the map", "افتح الخريطة"),
};

export function RouteView({ lang }: { lang: Lang }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<"stepFree" | "short" | "calm">("stepFree");
  const [asked, setAsked] = useState(false);
  return (
    <Page lang={lang} title={R.title[lang]} sub={R.sub[lang]}>
      <Section>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setAsked(true); }}>
          <Field label={R.from[lang]}><input required value={from} onChange={(e) => { setFrom(e.target.value); setAsked(false); }} className={inputBase} /></Field>
          <Field label={R.to[lang]}><input required value={to} onChange={(e) => { setTo(e.target.value); setAsked(false); }} className={inputBase} /></Field>
          <FilterChips label={R.mode[lang]} value={mode} onChange={setMode} options={(["stepFree", "short", "calm"] as const).map((id) => ({ id, label: R[id][lang] }))} />
          <button type="submit" className={btnPrimary}>{R.go[lang]}</button>
        </form>
      </Section>
      {asked && (
        <div role="status">
          <Empty icon="wheel" title={R.noData[lang]} text={R.noDataText[lang]}>
            <a href="#map" className={btnSecondary}>{R.map[lang]}</a>
            <a href="#aide" className={btnSecondary}>{c(lang, "help")}</a>
          </Empty>
        </div>
      )}
    </Page>
  );
}

/* ───────────────────────── Obstacle report ───────────────────────── */

const O = {
  title: L("Signaler un obstacle", "Report an obstacle", "الإبلاغ عن عائق"),
  sub: L("Ascenseur en panne, travaux, porte bloquée.", "Broken lift, works, blocked door.", "مصعد معطل أو أشغال أو باب مغلق."),
  info: L("Le signalement est envoyé à l'équipe My Rafiqi. My Rafiqi n'est pas le service technique de l'université.", "The report is sent to the My Rafiqi team. My Rafiqi is not the university's maintenance service.", "يُرسل البلاغ إلى فريق رفيقي، ورفيقي ليس مصلحة الصيانة بالجامعة."),
  where: L("Où ?", "Where?", "أين؟"),
  wherePh: L("Bâtiment, étage, porte", "Building, floor, door", "المبنى والطابق والباب"),
  what: L("Quoi ?", "What?", "ماذا؟"),
  send: L("Envoyer le signalement", "Send the report", "أرسل البلاغ"),
  sending: L("Envoi…", "Sending…", "جارٍ الإرسال…"),
  sent: L("Signalement envoyé.", "Report sent.", "تم إرسال البلاغ."),
  mine: L("Mes signalements", "My reports", "بلاغاتي"),
  kinds: { lift: L("Ascenseur", "Lift", "مصعد"), works: L("Travaux", "Works", "أشغال"), door: L("Porte", "Door", "باب"), other: L("Autre", "Other", "آخر") },
  status: { sent: L("Envoyé", "Sent", "أُرسل"), read: L("Lu", "Read", "قُرئ"), answered: L("Répondu", "Answered", "تم الرد"), closed: L("Clos", "Closed", "مغلق") },
};
type OK = keyof typeof O.kinds;

export function ObstacleView({ lang }: { lang: Lang }) {
  const mine = useMyTickets();
  const [where, setWhere] = useState("");
  const [what, setWhat] = useState<OK>("lift");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<SendError>();
  const list = mine.tickets?.filter((t) => t.kind === "obstacle") ?? [];

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (where.trim().length < 5) return setError("validation");
    setBusy(true);
    setError(undefined);
    const res = await trySend({ kind: "obstacle", category: what, message: where, lang });
    setBusy(false);
    if ("error" in res) return setError(res.error);
    mine.add(res.receipt, "obstacle");
    setWhere("");
    setDone(true);
  };

  return (
    <Page lang={lang} title={O.title[lang]} sub={O.sub[lang]}>
      <Note>{O.info[lang]}</Note>
      <Section>
        <form className="space-y-3" onSubmit={send} noValidate>
          <Field label={O.where[lang]}><input value={where} maxLength={200} onChange={(e) => { setWhere(e.target.value); setDone(false); setError(undefined); }} placeholder={O.wherePh[lang]} className={inputBase} dir="auto" /></Field>
          <p className="text-sm font-semibold">{O.what[lang]}</p>
          <FilterChips label={O.what[lang]} value={what} onChange={setWhat} options={(Object.keys(O.kinds) as OK[]).map((k) => ({ id: k, label: O.kinds[k][lang] }))} />
          {error && <p role="alert" className="text-sm font-semibold text-danger-600">{SEND_ERRORS[error][lang]}</p>}
          <button type="submit" className={btnPrimary} disabled={busy}>{busy ? O.sending[lang] : O.send[lang]}</button>
          <p role="status" className="text-sm font-semibold text-success-600">{done ? O.sent[lang] : ""}</p>
        </form>
      </Section>
      {list.length > 0 && (
        <Section title={O.mine[lang]}>
          <ul className="divide-y divide-ink-100">
            {list.map((t) => (
              <li key={t.id}>
                <a href={`#aide/${t.id}`} className="flex min-h-14 flex-wrap items-center gap-3 py-1">
                  <span className="flex-1" dir="auto"><strong>{O.kinds[t.category as OK][lang]}</strong> · {t.thread[0]?.body}</span>
                  <Pill>{O.status[t.status][lang]}</Pill>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

/* ───────────────────────── Accommodation request ───────────────────────── */

const A = {
  title: L("Demande d'aménagement", "Accommodation request", "طلب تكييف"),
  sub: L("Pour les examens et les cours. C'est l'université qui décide.", "For exams and classes. The university decides.", "للامتحانات والدروس. القرار للجامعة."),
  demo: L("Version de démonstration : la demande est préparée sur ton appareil. Elle n'est pas envoyée à l'administration.", "Demo version: the request is prepared on your device. It is not sent to the administration.", "نسخة تجريبية: يُحضَّر الطلب على جهازك ولا يُرسل إلى الإدارة."),
  what: L("J'ai besoin de", "I need", "أحتاج إلى"),
  detail: L("Précisions", "Details", "تفاصيل"),
  detailHint: L("N'écris pas de diagnostic", "Don't write a diagnosis", "لا تكتب تشخيصاً"),
  consent: L("J'accepte que ce texte soit transmis à l'administration quand l'envoi sera ouvert", "I agree this text may be passed to the administration once sending opens", "أوافق على إرسال هذا النص إلى الإدارة عند فتح الإرسال"),
  save: L("Préparer ma demande", "Prepare my request", "حضّر طلبي"),
  draft: L("Ma demande préparée", "My prepared request", "طلبي المحضَّر"),
  state: L("Brouillon, non envoyée", "Draft, not sent", "مسودة لم تُرسل"),
  copy: L("Copier pour la remettre moi-même", "Copy to hand it in myself", "انسخه لأسلمه بنفسي"),
  copied: L("Copié", "Copied", "تم النسخ"),
  noCopy: L("Copie impossible : sélectionne le texte à la main.", "Couldn't copy: select the text by hand.", "تعذر النسخ: حدد النص يدوياً."),
};
const AIDS: [string, L3][] = [
  ["time", L("Temps supplémentaire", "Extra time", "وقت إضافي")], ["room", L("Salle accessible", "Accessible room", "قاعة سهلة الوصول")], ["calm", L("Salle calme", "Quiet room", "قاعة هادئة")],
  ["reader", L("Un lecteur", "A reader", "قارئ")], ["breaks", L("Des pauses", "Breaks", "فترات راحة")], ["move", L("Changement de salle", "Change of room", "تغيير القاعة")],
];
interface Request { aids: string[]; detail: string; consent: boolean }

export function AccommodationView({ lang }: { lang: Lang }) {
  const [draft, setDraft, failed] = useStored<Request | null>("accommodation", null, "disability");
  const [form, setForm] = useState<Request>(draft ?? { aids: [], detail: "", consent: false });
  const [copied, setCopied] = useState<"" | "ok" | "no">("");
  const text = draft ? [A.title[lang], ...AIDS.filter(([id]) => draft.aids.includes(id)).map(([, l]) => `- ${l[lang]}`), draft.detail].filter(Boolean).join("\n") : "";

  return (
    <Page lang={lang} title={A.title[lang]} sub={A.sub[lang]}>
      <Note tone="warn">{A.demo[lang]}</Note>
      <Section title={A.what[lang]}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setDraft(form); setCopied(""); }}>
          <div className="grid sm:grid-cols-2">
            {AIDS.map(([id, label]) => <Check key={id} label={label[lang]} checked={form.aids.includes(id)} onChange={(v) => setForm({ ...form, aids: v ? [...form.aids, id] : form.aids.filter((x) => x !== id) })} />)}
          </div>
          <Field label={A.detail[lang]} hint={A.detailHint[lang]}><textarea rows={4} maxLength={1000} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} className={areaBase} /></Field>
          <Check label={A.consent[lang]} checked={form.consent} onChange={(v) => setForm({ ...form, consent: v })} />
          <button type="submit" className={btnPrimary} disabled={!form.consent || form.aids.length === 0}>{A.save[lang]}</button>
          <Saved lang={lang} show={false} failed={failed} />
        </form>
      </Section>
      {draft && <AskConsent lang={lang} purpose="disability" />}
      {draft && (
        <Section title={A.draft[lang]}>
          <Pill tone="sun">{A.state[lang]}</Pill>
          <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-ink-50 p-4 font-body" dir="auto">{text}</pre>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className={btnSecondary} onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied("no"); } }}>{A.copy[lang]}</button>
            <button type="button" className={btnGhost} onClick={() => { setDraft(null); setForm({ aids: [], detail: "", consent: false }); }}>{c(lang, "remove")}</button>
            <p role="status" className="text-sm font-semibold">{copied === "ok" ? A.copied[lang] : copied === "no" ? A.noCopy[lang] : ""}</p>
          </div>
        </Section>
      )}
    </Page>
  );
}
