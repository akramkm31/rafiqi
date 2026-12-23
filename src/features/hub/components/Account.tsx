"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { FilterChips } from "@/components/shared";
import { Icon, type IconId } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import { ShowCard } from "@/features/sos/components/ShowCard";
import type { Lang } from "@/lib/types";
import { areaBase, c, Check, Empty, Field, L, newId, Note, Page, Pill, Saved, Section, useStored, type L3 } from "../kit";
import { PAGE } from "../registry";

/* ───────────────────────── Me ───────────────────────── */

export function MeView({ lang, who, openSafe }: { lang: Lang; who?: string; openSafe: () => void }) {
  const rows: [string, IconId][] = [["profile", "cap"], ["profil-pro", "user"], ["accessibilite", "access"], ["consentements", "lock"], ["notifications", "flag"], ["contact-confiance", "shield"], ["faq", "chat"], ["aide", "hand"], ["legal", "doc"], ["partenaires", "plus"]];
  const profile = L("Mes informations et ma langue", "My details and language", "معلوماتي ولغتي");
  return (
    <Page lang={lang} title={who ?? PAGE.moi.title[lang]} sub={PAGE.moi.sub[lang]} back={null}>
      <Section>
        <ul className="divide-y divide-ink-100">
          {rows.map(([id, icon]) => (
            <li key={id}>
              <a href={`#${id}`} className="flex min-h-14 items-center gap-3 rounded-xl px-1 hover:bg-ink-50">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name={icon} size={20} /></span>
                <span className="flex-1 font-semibold">{id === "profile" ? profile[lang] : PAGE[id].title[lang]}</span>
                <Icon name="chev" size={16} className="-rotate-90 text-ink-500 rtl:rotate-90" />
              </a>
            </li>
          ))}
        </ul>
      </Section>
      <button type="button" onClick={openSafe} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-calm-line bg-calm-bg px-5 text-start font-semibold text-calm-accent">
        <Icon name="shield" size={22} />{L("Espace confidentiel", "Confidential space", "الفضاء السري")[lang]}
      </button>
    </Page>
  );
}

/* ───────────────────────── Student profile and per-field visibility ───────────────────────── */

const P = {
  sub: L("Choisis, champ par champ, qui peut le voir.", "Choose, field by field, who can see it.", "اختر من يرى كل حقل."),
  never: L("Jamais affichés : handicap, bourse, santé, passeport, adresse, date de naissance complète.", "Never shown: disability, grant, health, passport, address, full birth date.", "لا يظهر أبداً: الإعاقة والمنحة والصحة وجواز السفر والعنوان وتاريخ الميلاد الكامل."),
  demo: L("Ton profil n'est pas encore publié : il reste sur ton appareil.", "Your profile isn't published yet: it stays on your device.", "ملفك لم يُنشر بعد ويبقى على جهازك."),
  who: L("Visible par", "Visible to", "مرئي لـ"),
  preview: L("Voir comme…", "See as…", "اعرض كأنك…"),
  nothing: L("Rien n'est visible pour ce public.", "Nothing is visible to this audience.", "لا شيء ظاهر لهذا الجمهور."),
  save: L("Enregistrer mon profil", "Save my profile", "احفظ ملفي"),
  aud: { private: L("Moi seul", "Only me", "أنا فقط"), students: L("Étudiants", "Students", "الطلبة"), companies: L("Entreprises vérifiées", "Verified companies", "الشركات الموثقة"), public: L("Tout le monde", "Everyone", "الجميع") },
};
type Aud = keyof typeof P.aud;
/** Each audience sees what is shared with it or with a wider one. */
const RANK: Record<Aud, number> = { private: 0, students: 1, companies: 2, public: 3 };
const FIELDS: [string, L3][] = [
  ["name", L("Nom affiché", "Display name", "الاسم المعروض")], ["langs", L("Langues", "Languages", "اللغات")], ["field", L("Filière", "Field of study", "التخصص")],
  ["projects", L("Projets et expériences", "Projects and experience", "المشاريع والخبرات")], ["certs", L("Certificats", "Certificates", "الشهادات")], ["avail", L("Disponibilité", "Availability", "التوفر")], ["links", L("Liens", "Links", "الروابط")],
];
type ProfilePro = Record<string, { v: string; aud: Aud }>;

export function ProfileProView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [saved, setSaved, failed] = useStored<ProfilePro>("profilePro", {}, consent);
  const [form, setForm] = useState<ProfilePro>(saved);
  const [as, setAs] = useState<Exclude<Aud, "private">>("students");
  const [done, setDone] = useState(false);
  const get = (id: string) => form[id] ?? { v: "", aud: "private" as Aud };
  const patch = (id: string, p: Partial<{ v: string; aud: Aud }>) => { setForm({ ...form, [id]: { ...get(id), ...p } }); setDone(false); };
  const visible = FIELDS.filter(([id]) => get(id).v.trim() && get(id).aud !== "private" && RANK[get(id).aud] >= RANK[as]);

  return (
    <Page lang={lang} title={PAGE["profil-pro"].title[lang]} sub={P.sub[lang]}>
      <Note>{P.never[lang]} {P.demo[lang]}</Note>
      <Section>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSaved(form); setDone(true); }}>
          {FIELDS.map(([id, label]) => (
            <div key={id} className="grid gap-2 sm:grid-cols-[1fr_14rem] sm:items-end">
              <Field label={label[lang]}><input value={get(id).v} maxLength={200} onChange={(e) => patch(id, { v: e.target.value })} className={inputBase} dir="auto" /></Field>
              <Field label={P.who[lang]}>
                <select value={get(id).aud} onChange={(e) => patch(id, { aud: e.target.value as Aud })} className={inputBase}>
                  {(Object.keys(P.aud) as Aud[]).map((a) => <option key={a} value={a}>{P.aud[a][lang]}</option>)}
                </select>
              </Field>
            </div>
          ))}
          <button type="submit" className={btnPrimary}>{P.save[lang]}</button>
          <Saved lang={lang} show={done} failed={failed} />
        </form>
      </Section>
      <Section title={P.preview[lang]}>
        <FilterChips label={P.preview[lang]} value={as} onChange={setAs} options={(["students", "companies", "public"] as const).map((a) => ({ id: a, label: P.aud[a][lang] }))} />
        {visible.length === 0 ? <p className="mt-3 text-ink-500">{P.nothing[lang]}</p> : (
          <dl className="mt-3 divide-y divide-ink-100">
            {visible.map(([id, label]) => <div key={id} className="py-2"><dt className="text-xs font-bold uppercase text-ink-500">{label[lang]}</dt><dd className="font-semibold" dir="auto">{get(id).v}</dd></div>)}
          </dl>
        )}
      </Section>
    </Page>
  );
}

/* ───────────────────────── Consents, notifications, trusted contact ───────────────────────── */

const CS = {
  sub: L("Chaque donnée sensible a son propre accord. Retire-le quand tu veux.", "Each kind of sensitive data has its own consent. Withdraw it anytime.", "لكل بيانات حساسة موافقة خاصة يمكنك سحبها متى شئت."),
  none: L("Par défaut, tout est désactivé.", "Everything is off by default.", "كل شيء معطل افتراضياً."),
  since: L("Autorisé le {d}", "Allowed on {d}", "مسموح منذ {d}"),
};
const CONSENTS: [string, L3, L3][] = [
  ["health", L("Santé", "Health", "الصحة"), L("Traitements, allergies", "Treatments, allergies", "الأدوية والحساسية")],
  ["mood", L("Humeur de la semaine", "Weekly mood", "مزاج الأسبوع"), L("Vue par ton compagnon et l'équipe", "Seen by your companion and the team", "يراه رفيقك والفريق")],
  ["disability", L("Handicap", "Disability", "الإعاقة"), L("Pour les aménagements", "For accommodations", "لأغراض التكييف")],
  ["location", L("Position", "Location", "الموقع"), L("Uniquement pendant un SOS ou un trajet", "Only during an SOS or a ride", "فقط أثناء الاستغاثة أو التنقل")],
  ["id", L("Pièce d'identité", "ID document", "وثيقة الهوية"), L("Pour la vérification, supprimée après décision", "For verification, deleted after the decision", "للتحقق وتُحذف بعد القرار")],
];

export function ConsentsView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [given, setGiven, failed] = useStored<Record<string, string>>("consents", {}, consent);
  return (
    <Page lang={lang} title={PAGE.consentements.title[lang]} sub={CS.sub[lang]} back="moi">
      <Note>{CS.none[lang]}</Note>
      <Section>
        <div className="divide-y divide-ink-100">
          {CONSENTS.map(([id, label, note]) => (
            <Switch
              key={id} label={label[lang]} checked={!!given[id]}
              note={given[id] ? `${note[lang]} · ${CS.since[lang].replace("{d}", given[id])}` : note[lang]}
              onChange={(v) => { const next = { ...given }; if (v) next[id] = new Date().toISOString().slice(0, 10); else delete next[id]; setGiven(next); }}
            />
          ))}
        </div>
        <Saved lang={lang} show={false} failed={failed} />
      </Section>
    </Page>
  );
}

const NT = {
  sub: L("Un rappel 7 jours avant une échéance, puis la veille.", "A reminder 7 days before a deadline, then the day before.", "تذكير قبل 7 أيام من الموعد ثم يوماً قبله."),
  demo: L("Les notifications sur le téléphone ne sont pas encore envoyées. Tes choix sont gardés pour plus tard.", "Phone notifications aren't sent yet. Your choices are kept for later.", "لا تُرسل إشعارات الهاتف بعد. تُحفظ اختياراتك لاحقاً."),
  quiet: L("Heures calmes (22 h – 7 h)", "Quiet hours (10 pm – 7 am)", "ساعات الهدوء (22:00 – 07:00)"),
};
const NTYPES: [string, L3][] = [
  ["grant", L("Bourse", "Grant", "المنحة")], ["reg", L("Inscription et transfert", "Registration and transfer", "التسجيل والتحويل")], ["res", L("Résidence", "Residence", "الإقامة")],
  ["events", L("Événements où je participe", "Events I joined", "الأنشطة التي أشارك فيها")], ["msg", L("Messages", "Messages", "الرسائل")],
];

export function NotificationsView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [off, setOff, failed] = useStored<string[]>("notifOff", [], consent);
  const [quiet, setQuiet] = useStored<boolean>("notifQuiet", true, consent);
  return (
    <Page lang={lang} title={PAGE.notifications.title[lang]} sub={NT.sub[lang]} back="moi">
      <Note tone="warn">{NT.demo[lang]}</Note>
      <Section>
        <div className="divide-y divide-ink-100">
          {NTYPES.map(([id, label]) => <Switch key={id} label={label[lang]} checked={!off.includes(id)} onChange={(v) => setOff(v ? off.filter((x) => x !== id) : [...off, id])} />)}
          <Switch label={NT.quiet[lang]} checked={quiet} onChange={setQuiet} />
        </div>
        <Saved lang={lang} show={false} failed={failed} />
      </Section>
    </Page>
  );
}

const TC = {
  sub: L("La personne à prévenir et ton adresse, les mêmes que sur ta carte à montrer et le bouton SOS.", "Who to tell and your address, shared with your card to show and the SOS button.", "من نُعلم وعنوانك، نفسها في بطاقة العرض وزر الاستغاثة."),
  demo: L("Les messages « arrivé(e) » automatiques ne sont pas encore envoyés.", "Automatic “I've arrived” messages aren't sent yet.", "رسائل «وصلت» التلقائية لا تُرسل بعد."),
};

export function ContactView({ lang }: { lang: Lang }) {
  return (
    <Page lang={lang} title={PAGE["contact-confiance"].title[lang]} sub={TC.sub[lang]} back="moi">
      <Note tone="warn">{TC.demo[lang]}</Note>
      <Section><ShowCard lang={lang} /></Section>
    </Page>
  );
}

/* ───────────────────────── Messages and marketplace ───────────────────────── */

const MS = {
  none: L("Pas encore de conversation", "No conversation yet", "لا توجد محادثة بعد"),
  noneText: L("La messagerie s'ouvre quand un compagnon a accepté ta demande. Aucune coordonnée n'est partagée sans ton accord.", "Messaging opens once a companion accepts your request. No contact details are shared without your consent.", "تُفتح المراسلة عند قبول رفيق لطلبك. لا تُشارك أي بيانات دون موافقتك."),
  find: L("Trouver mon compagnon", "Find my companion", "ابحث عن رفيقي"),
};

export function MessagesView({ lang }: { lang: Lang }) {
  return (
    <Page lang={lang} title={PAGE.messages.title[lang]} sub={PAGE.messages.sub[lang]}>
      <Empty icon="chat" title={MS.none[lang]} text={MS.noneText[lang]}>
        <a href="#rafiq" className={btnPrimary}>{MS.find[lang]}</a>
        <a href="#aide" className={btnSecondary}>{c(lang, "help")}</a>
      </Empty>
    </Page>
  );
}

const MK = {
  rulesT: L("Interdit", "Not allowed", "ممنوع"),
  rules: [L("Vendre des examens", "Selling exams", "بيع الامتحانات"), L("Rédiger un mémoire à la place d'un étudiant", "Writing a thesis for someone", "كتابة مذكرة بدل الطالب"), L("Copier des cours protégés", "Copying protected course material", "نسخ دروس محمية")],
  free: L("Version 1 sans paiement dans l'application.", "Version 1 has no in-app payment.", "النسخة الأولى دون دفع داخل التطبيق."),
  demo: L("Ton annonce reste un brouillon sur ton appareil jusqu'à l'ouverture et la modération.", "Your listing stays a draft on your device until launch and moderation.", "يبقى إعلانك مسودة على جهازك حتى الإطلاق والإشراف."),
  newT: L("Proposer un service", "Offer a service", "اقترح خدمة"),
  title: L("Titre", "Title", "العنوان"),
  desc: L("Description", "Description", "الوصف"),
  cat: L("Catégorie", "Category", "الفئة"),
  ok: L("Mon service respecte ces règles", "My service follows these rules", "خدمتي تحترم هذه القواعد"),
  create: L("Créer le brouillon", "Create draft", "أنشئ المسودة"),
  mine: L("Mes brouillons", "My drafts", "مسوداتي"),
  draft: L("Brouillon", "Draft", "مسودة"),
  cats: { notes: L("Résumés et cours", "Summaries and notes", "ملخصات ودروس"), tutor: L("Tutorat", "Tutoring", "دعم"), trans: L("Traduction", "Translation", "ترجمة"), design: L("Design", "Design", "تصميم"), code: L("Programmation", "Programming", "برمجة") },
};
type MC = keyof typeof MK.cats;
interface Listing { id: string; title: string; desc: string; cat: MC }

export function MarketView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [list, setList, failed] = useStored<Listing[]>("market", [], consent);
  const [f, setF] = useState<Omit<Listing, "id">>({ title: "", desc: "", cat: "notes" });
  const [ok, setOk] = useState(false);
  const valid = ok && !!f.title.trim() && !!f.desc.trim();
  return (
    <Page lang={lang} title={PAGE.marche.title[lang]} sub={PAGE.marche.sub[lang]}>
      <Note tone="warn">{MK.demo[lang]} {MK.free[lang]}</Note>
      <Section title={MK.rulesT[lang]}>
        <ul className="space-y-1.5">{MK.rules.map((r, i) => <li key={i} className="flex gap-3"><Icon name="x" size={18} className="mt-1 shrink-0 text-danger-600" />{r[lang]}</li>)}</ul>
      </Section>
      <Section title={MK.newT[lang]}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!valid) return; setList([{ id: newId(), ...f }, ...list]); setF({ title: "", desc: "", cat: f.cat }); setOk(false); }}>
          <Field label={MK.title[lang]}><input value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} className={inputBase} dir="auto" /></Field>
          <Field label={MK.cat[lang]}>
            <select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value as MC })} className={inputBase}>{(Object.keys(MK.cats) as MC[]).map((k) => <option key={k} value={k}>{MK.cats[k][lang]}</option>)}</select>
          </Field>
          <Field label={MK.desc[lang]}><textarea rows={3} maxLength={600} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} className={areaBase} dir="auto" /></Field>
          <Check label={MK.ok[lang]} checked={ok} onChange={setOk} />
          <button type="submit" className={btnPrimary} disabled={!valid}>{MK.create[lang]}</button>
          <Saved lang={lang} show={false} failed={failed} />
        </form>
      </Section>
      {list.length > 0 && (
        <Section title={MK.mine[lang]}>
          <ul className="space-y-3">
            {list.map((x) => (
              <li key={x.id} className="rounded-2xl border border-ink-100 p-4">
                <p className="flex flex-wrap items-center gap-2 font-semibold"><span dir="auto">{x.title}</span><Pill tone="sun">{MK.draft[lang]}</Pill><Pill>{MK.cats[x.cat][lang]}</Pill></p>
                <p className="mt-1 text-ink-700" dir="auto">{x.desc}</p>
                <button type="button" className={`${btnGhost} -ms-3`} onClick={() => setList(list.filter((y) => y.id !== x.id))} aria-label={`${c(lang, "remove")} ${x.title}`}>{c(lang, "remove")}</button>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

/* ───────────────────────── FAQ ───────────────────────── */

const FAQ: [L3, L3][] = [
  [L("My Rafiqi remplace-t-il Study in Algeria ou PROGRES ?", "Does My Rafiqi replace Study in Algeria or PROGRES?", "هل يعوض رفيقي Study in Algeria أو PROGRES؟"), L("Non. Il les complète et t'explique comment les utiliser.", "No. It complements them and explains how to use them.", "لا. بل يكمّلهما ويشرح كيفية استعمالهما.")],
  [L("Faut-il une carte d'étudiant ?", "Do I need a student card?", "هل أحتاج بطاقة طالب؟"), L("Non. Sans carte, tu as un compte non vérifié : le guide et l'urgence restent ouverts.", "No. Without one you have an unverified account: the guide and emergency stay open.", "لا. دونها يكون حسابك غير موثق ويبقى الدليل والطوارئ متاحين.")],
  [L("Mes informations sont-elles protégées ?", "Is my information protected?", "هل معلوماتي محمية؟"), L("Les données sensibles demandent un accord séparé, que tu peux retirer.", "Sensitive data needs a separate consent that you can withdraw.", "البيانات الحساسة تتطلب موافقة منفصلة يمكنك سحبها.")],
  [L("Et en cas de danger ?", "What if I'm in danger?", "وفي حالة الخطر؟"), L("Appuie sur SOS ou appelle directement les secours.", "Press SOS or call emergency services directly.", "اضغط زر الاستغاثة أو اتصل بالطوارئ مباشرة.")],
];
const FQ = { search: L("Chercher une question", "Search a question", "ابحث عن سؤال"), none: L("Aucune réponse trouvée.", "No answer found.", "لا توجد إجابة.") };

export function FaqView({ lang }: { lang: Lang }) {
  const [q, setQ] = useState("");
  const list = FAQ.filter(([a, b]) => `${a[lang]} ${b[lang]}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Page lang={lang} title={PAGE.faq.title[lang]} sub={PAGE.faq.sub[lang]}>
      <label htmlFor="faq-q" className="sr-only">{FQ.search[lang]}</label>
      <input id="faq-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={FQ.search[lang]} className={inputBase} />
      {list.length === 0 && <p role="status" className="px-1">{FQ.none[lang]}</p>}
      {list.map(([a, b]) => (
        <details key={a.fr} className="group rounded-2xl bg-white p-4 shadow-e1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
            {a[lang]}<Icon name="chev" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-1 text-ink-700">{b[lang]}</p>
        </details>
      ))}
      <Note>{c(lang, "helpTitle")} <a href="#aide" className="font-semibold text-brand-700 underline">{c(lang, "help")}</a></Note>
    </Page>
  );
}
