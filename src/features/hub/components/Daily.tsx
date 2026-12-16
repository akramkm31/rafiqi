"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { FilterChips } from "@/components/shared";
import { Icon } from "@/components/ui/Icon";
import type { Lang } from "@/lib/types";
import { Translator } from "./LiveTools";
import { c, Check, Empty, Field, L, newId, Note, Page, Saved, Section, useStored, type L3 } from "../kit";

/* ───────────────────────── Monthly budget ───────────────────────── */

const B = {
  title: L("Mon budget du mois", "My monthly budget", "ميزانية الشهر"),
  sub: L("Note ce qui entre et ce qui sort, en dinars.", "Note what comes in and what goes out, in dinars.", "سجّل المداخيل والمصاريف بالدينار."),
  label: L("Libellé", "Label", "البيان"),
  amount: L("Montant (DA)", "Amount (DZD)", "المبلغ (دج)"),
  kind: L("Type", "Type", "النوع"),
  out: L("Dépense", "Expense", "مصروف"),
  in: L("Revenu", "Income", "مدخول"),
  left: L("Il te reste", "You have left", "المتبقي"),
  over: L("Tu dépenses plus que ce qui entre.", "You spend more than comes in.", "مصاريفك تتجاوز مداخيلك."),
  none: L("Rien pour ce mois", "Nothing for this month yet", "لا شيء لهذا الشهر"),
  noneText: L("Commence par la bourse ou le loyer.", "Start with your grant or rent.", "ابدأ بالمنحة أو الإيجار."),
};

interface Line { id: string; label: string; amount: number; income: boolean }

export function BudgetView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [lines, setLines, failed] = useStored<Line[]>("budget", [], consent);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [income, setIncome] = useState(false);
  const sum = (inc: boolean) => lines.filter((l) => l.income === inc).reduce((a, l) => a + l.amount, 0);
  const left = sum(true) - sum(false);
  const fmt = (n: number) => `${n.toLocaleString("fr-DZ")} ${lang === "ar" ? "دج" : lang === "en" ? "DZD" : "DA"}`;
  const n = Number(amount.replace(",", "."));
  const valid = !!label.trim() && Number.isFinite(n) && n > 0;

  return (
    <Page lang={lang} title={B.title[lang]} sub={B.sub[lang]}>
      <Section>
        <p className="text-sm font-semibold text-ink-500">{B.left[lang]}</p>
        <p className={`font-display text-4xl font-semibold ${left < 0 ? "text-danger-600" : ""}`} role="status">{fmt(left)}</p>
        <p className="mt-1 text-sm text-ink-700">{B.in[lang]} : {fmt(sum(true))} · {B.out[lang]} : {fmt(sum(false))}</p>
        {left < 0 && <p className="mt-2 text-sm font-semibold text-danger-600">{B.over[lang]}</p>}
      </Section>
      <Section>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_10rem_10rem_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            setLines([...lines, { id: newId(), label: label.trim(), amount: n, income }]);
            setLabel(""); setAmount("");
          }}
        >
          <Field label={B.label[lang]}><input value={label} onChange={(e) => setLabel(e.target.value)} className={inputBase} /></Field>
          <Field label={B.amount[lang]}><input inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputBase} /></Field>
          <Field label={B.kind[lang]}>
            <select value={income ? "in" : "out"} onChange={(e) => setIncome(e.target.value === "in")} className={inputBase}>
              <option value="out">{B.out[lang]}</option>
              <option value="in">{B.in[lang]}</option>
            </select>
          </Field>
          <button type="submit" className={btnPrimary} disabled={!valid}>{c(lang, "add")}</button>
        </form>
        <Saved lang={lang} show={false} failed={failed} />
      </Section>
      {lines.length === 0 ? <Empty icon="doc" title={B.none[lang]} text={B.noneText[lang]} /> : (
        <Section>
          <ul className="divide-y divide-ink-100">
            {lines.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 py-1">
                <span className="min-w-0 flex-1 font-semibold" dir="auto">{l.label}</span>
                <span className={`font-bold ${l.income ? "text-success-600" : "text-ink-900"}`} dir="ltr">{l.income ? "+" : "−"} {fmt(l.amount)}</span>
                <button type="button" className={btnGhost} onClick={() => setLines(lines.filter((x) => x.id !== l.id))} aria-label={`${c(lang, "remove")} ${l.label}`}>{c(lang, "remove")}</button>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

/* ───────────────────────── Phrases by situation ───────────────────────── */

const PH = {
  title: L("Traducteur et phrases", "Translator and phrases", "المترجم والعبارات"),
  sub: L("Choisis la situation, montre la phrase ou fais-la lire.", "Pick the situation, then show the phrase or have it read aloud.", "اختر الموقف ثم أظهر العبارة أو استمع إليها."),
  warn: L("Phrases d'exemple : pas encore relues par des locuteurs d'Oran.", "Sample phrases: not yet reviewed by speakers from Oran.", "عبارات نموذجية لم يراجعها بعد متحدثون من وهران."),
  situation: L("Situation", "Situation", "الموقف"),
  listen: L("Écouter", "Listen", "استمع"),
  show: L("Afficher en grand", "Show large", "عرض بخط كبير"),
  noVoice: L("Ce téléphone n'a pas de voix arabe. Montre la phrase à l'écran.", "This phone has no Arabic voice. Show the phrase on screen.", "لا يوجد صوت عربي في هذا الهاتف. أظهر العبارة على الشاشة."),
  human: L("Besoin d'un humain ?", "Need a human?", "تحتاج إنساناً؟"),
  later: L("Conversation par IA et photo de document : bientôt.", "AI conversation and document photo: coming soon.", "المحادثة بالذكاء الاصطناعي وتصوير الوثائق: قريباً."),
};

type Sit = "admin" | "health" | "taxi" | "shop";
const SITS: Record<Sit, L3> = { admin: L("Administration", "Office", "الإدارة"), health: L("Santé", "Health", "الصحة"), taxi: L("Taxi", "Taxi", "الطاكسي"), shop: L("Magasin", "Shop", "المتجر") };

/** ar = the Arabic to show or read; say = how to say it in Algerian dialect. */
const PHRASES: { sit: Sit; fr: string; en: string; ar: string; say: string }[] = [
  { sit: "admin", ar: "وين نلقى مكتب التسجيلات؟", say: "Win nelqa maktab ettasjilat?", fr: "Où est le bureau des inscriptions ?", en: "Where is the registration office?" },
  { sit: "admin", ar: "واش من وثائق لازم نجيب؟", say: "Wach men watha'iq lazem njib?", fr: "Quels documents dois-je apporter ?", en: "Which documents must I bring?" },
  { sit: "admin", ar: "ممكن تعاودلي بشوية؟", say: "Momken t'awedli bechwiya?", fr: "Pouvez-vous répéter doucement ?", en: "Can you repeat slowly?" },
  { sit: "health", ar: "راني مريض، وين الطبيب؟", say: "Rani mrid, win ettbib?", fr: "Je suis malade, où est le médecin ?", en: "I'm ill, where is the doctor?" },
  { sit: "health", ar: "عندي حساسية", say: "3andi hassassiya", fr: "J'ai une allergie", en: "I have an allergy" },
  { sit: "health", ar: "توجعني هنا", say: "Touja3ni hna", fr: "J'ai mal ici", en: "It hurts here" },
  { sit: "taxi", ar: "تديني لهذا العنوان من فضلك", say: "Teddini lhad el 3onwan men fadlek", fr: "Emmenez-moi à cette adresse, s'il vous plaît", en: "Take me to this address, please" },
  { sit: "taxi", ar: "شحال الكورسة؟", say: "Ch7al el koursa?", fr: "Combien coûte la course ?", en: "How much is the ride?" },
  { sit: "taxi", ar: "حبسني هنا", say: "Habsni hna", fr: "Arrêtez-moi ici", en: "Stop here, please" },
  { sit: "shop", ar: "شحال هذا؟", say: "Ch7al hada?", fr: "Combien ça coûte ?", en: "How much is this?" },
  { sit: "shop", ar: "عندكم الصرف؟", say: "3andkom essarf?", fr: "Avez-vous la monnaie ?", en: "Do you have change?" },
];

export function PhrasesView({ lang }: { lang: Lang }) {
  const [sit, setSit] = useState<Sit>("admin");
  const [big, setBig] = useState<number | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const list = PHRASES.filter((p) => p.sit === sit);

  const speak = (text: string) => {
    const synth = window.speechSynthesis;
    const voices = synth?.getVoices() ?? [];
    if (!synth || (voices.length > 0 && !voices.some((v) => v.lang.startsWith("ar")))) return setNoVoice(true);
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ar-DZ";
    u.rate = 0.85;
    synth.speak(u);
  };

  return (
    <Page lang={lang} title={PH.title[lang]} sub={PH.sub[lang]}>
      <Translator lang={lang} />
      <Note tone="warn">{PH.warn[lang]}</Note>
      <FilterChips label={PH.situation[lang]} value={sit} onChange={(v) => { setSit(v); setBig(null); }} options={(Object.keys(SITS) as Sit[]).map((s) => ({ id: s, label: SITS[s][lang] }))} />
      {noVoice && <Note>{PH.noVoice[lang]}</Note>}
      <ul className="space-y-3">
        {list.map((p, i) => (
          <li key={p.ar}>
            <Section>
              {lang !== "ar" && <p className="text-ink-700">{lang === "en" ? p.en : p.fr}</p>}
              <p dir="rtl" lang="ar-DZ" className={`font-display font-semibold ${big === i ? "text-5xl leading-snug" : "text-2xl"}`}>{p.ar}</p>
              <p dir="ltr" className="font-semibold text-brand-700">{p.say}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnSecondary} onClick={() => speak(p.ar)}><Icon name="ear" size={18} />{PH.listen[lang]}</button>
                <button type="button" className={btnGhost} aria-pressed={big === i} onClick={() => setBig(big === i ? null : i)}>{PH.show[lang]}</button>
              </div>
            </Section>
          </li>
        ))}
      </ul>
      <Note>{PH.later[lang]} <a href="#aide" className="font-semibold text-brand-700 underline">{PH.human[lang]}</a></Note>
    </Page>
  );
}

/* ───────────────────────── Volunteering hours ───────────────────────── */

const V = {
  title: L("Bénévolat", "Volunteering", "التطوع"),
  sub: L("Repas solidaires, orphelinats, maisons de personnes âgées.", "Solidarity meals, orphanages, retirement homes.", "موائد تضامنية ودور الأيتام ودور المسنين."),
  rule: L("Les sorties de nuit se font toujours en groupe, avec un responsable.", "Night outings are always in a group, with a leader.", "الخرجات الليلية تكون دائماً جماعية مع مسؤول."),
  none: L("Aucune mission publiée pour le moment", "No mission published yet", "لا توجد مهمة منشورة بعد"),
  noneText: L("Les organisations vérifiées apparaîtront ici avec la date, le lieu et les places.", "Verified organisations will appear here with date, place and spots.", "ستظهر هنا المنظمات الموثقة مع التاريخ والمكان والأماكن المتاحة."),
  log: L("Mon carnet d'heures (personnel)", "My hours log (personal)", "سجل ساعاتي (شخصي)"),
  total: L("Total : {n} h", "Total: {n} h", "المجموع: {n} سا"),
  what: L("Mission", "Mission", "المهمة"),
  hours: L("Heures", "Hours", "الساعات"),
};

interface Hours { id: string; what: string; hours: number }

export function VolunteerView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [log, setLog, failed] = useStored<Hours[]>("volunteer", [], consent);
  const [what, setWhat] = useState("");
  const [hours, setHours] = useState("");
  const h = Number(hours);
  const valid = !!what.trim() && h > 0 && h <= 24;
  return (
    <Page lang={lang} title={V.title[lang]} sub={V.sub[lang]}>
      <Note tone="warn">{V.rule[lang]}</Note>
      <Empty icon="heart" title={V.none[lang]} text={V.noneText[lang]} />
      <Section title={V.log[lang]}>
        <p className="font-semibold" role="status">{V.total[lang].replace("{n}", String(log.reduce((a, x) => a + x.hours, 0)))}</p>
        <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_8rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); if (!valid) return; setLog([...log, { id: newId(), what: what.trim(), hours: h }]); setWhat(""); setHours(""); }}>
          <Field label={V.what[lang]}><input value={what} onChange={(e) => setWhat(e.target.value)} className={inputBase} /></Field>
          <Field label={V.hours[lang]}><input type="number" min={0.5} max={24} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} className={inputBase} /></Field>
          <button type="submit" className={btnPrimary} disabled={!valid}>{c(lang, "add")}</button>
        </form>
        <Saved lang={lang} show={false} failed={failed} />
        <ul className="mt-2 divide-y divide-ink-100">
          {log.map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-1">
              <span className="flex-1" dir="auto">{x.what}</span><span className="font-bold" dir="ltr">{x.hours} h</span>
              <button type="button" className={btnGhost} onClick={() => setLog(log.filter((y) => y.id !== x.id))} aria-label={`${c(lang, "remove")} ${x.what}`}>{c(lang, "remove")}</button>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}

/* ───────────────────────── Clubs and courses ───────────────────────── */

const CL = {
  title: L("Clubs", "Clubs", "النوادي"),
  sub: L("Scientifiques, sportifs et culturels.", "Science, sports and culture.", "علمية ورياضية وثقافية."),
  filter: L("Type de club", "Club type", "نوع النادي"),
  none: L("Aucun club vérifié publié", "No verified club published yet", "لا يوجد نادٍ موثق بعد"),
  noneText: L("Les annonces viennent uniquement de responsables vérifiés. Dis-nous quel club tu cherches.", "Posts come only from verified leaders. Tell us which club you're looking for.", "الإعلانات من مسؤولين موثقين فقط. أخبرنا عن النادي الذي تبحث عنه."),
  act: L("Voir les activités", "See activities", "الأنشطة"),
  ask: L("Proposer un club", "Suggest a club", "اقترح نادياً"),
  interest: L("Ce qui m'intéresse", "What interests me", "ما يهمني"),
  kinds: { sci: L("Sciences", "Science", "علوم"), sport: L("Sport", "Sport", "رياضة"), culture: L("Culture", "Culture", "ثقافة") },
};

export function ClubsView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [likes, setLikes] = useStored<string[]>("clubs", [], consent);
  return (
    <Page lang={lang} title={CL.title[lang]} sub={CL.sub[lang]}>
      <Section title={CL.interest[lang]}>
        {(Object.keys(CL.kinds) as (keyof typeof CL.kinds)[]).map((k) => (
          <Check key={k} label={CL.kinds[k][lang]} checked={likes.includes(k)} onChange={(v) => setLikes(v ? [...likes, k] : likes.filter((x) => x !== k))} />
        ))}
      </Section>
      <Empty icon="people" title={CL.none[lang]} text={CL.noneText[lang]}>
        <a href="#activities" className={btnPrimary}>{CL.act[lang]}</a>
        <a href="#aide" className={btnSecondary}>{CL.ask[lang]}</a>
      </Empty>
    </Page>
  );
}

const CO = {
  title: L("Cours en français ou en anglais", "Courses in French or English", "دروس بالفرنسية أو الإنجليزية"),
  sub: L("Une section complète, cours et TD dans la même langue.", "A full section, lectures and tutorials in the same language.", "فوج كامل، المحاضرات والأعمال الموجهة بنفس اللغة."),
  lang: L("Langue voulue", "Wanted language", "اللغة المطلوبة"),
  fr: L("Français", "French", "الفرنسية"), en: L("Anglais", "English", "الإنجليزية"),
  none: L("Les groupes ne sont pas encore publiés", "Groups are not published yet", "لم تُنشر الأفواج بعد"),
  noneText: L("Professeur, horaires et places restantes seront affichés ici avec leur source. Enregistre ta langue pour la retrouver.", "Teacher, times and remaining places will be shown here with their source. Save your language choice.", "سيظهر هنا الأستاذ والمواعيد والأماكن المتبقية مع المصدر. احفظ اختيارك."),
};

export function CoursesView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [pref, setPref, failed] = useStored<"" | "fr" | "en">("courseLang", "", consent);
  return (
    <Page lang={lang} title={CO.title[lang]} sub={CO.sub[lang]}>
      <Section title={CO.lang[lang]}>
        <FilterChips label={CO.lang[lang]} value={pref} onChange={setPref} options={[{ id: "fr", label: CO.fr[lang] }, { id: "en", label: CO.en[lang] }]} />
        <Saved lang={lang} show={!!pref} failed={failed} />
      </Section>
      <Empty icon="globe" title={CO.none[lang]} text={CO.noneText[lang]}>
        <a href="#aide" className={btnSecondary}>{c(lang, "help")}</a>
      </Empty>
    </Page>
  );
}
