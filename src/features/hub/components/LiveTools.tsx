"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { GoogleMapCard, type MapPreset } from "@/features/map/components/GoogleMapCard";
import type { Lang } from "@/lib/types";
import { areaBase, L, Section, type L3 } from "../kit";

interface Choice { id: string; label: L3; preset: Omit<MapPreset, "title"> }

const to = (id: string, label: L3, query: L3 = label): Choice => ({ id, label, preset: { query, mode: "driving" } });
const TRANSPORT: Choice[] = [
  to("usto", L("USTO-MB", "USTO-MB", "جامعة USTO-MB"), L("USTO-MB", "USTO-MB", "USTO-MB")),
  to("oran1", L("Université Oran 1", "Oran 1 University", "جامعة وهران 1"), L("Université Oran 1 Ahmed Ben Bella", "University of Oran 1 Ahmed Ben Bella", "جامعة وهران 1 أحمد بن بلة")),
  to("oran2", L("Université Oran 2", "Oran 2 University", "جامعة وهران 2"), L("Université Oran 2 Belgaid", "University of Oran 2 Belgaid", "جامعة وهران 2 بلقايد")),
  to("gare", L("Gare SNTF", "Train station", "محطة القطار"), L("Gare ferroviaire d'Oran", "Oran train station", "محطة القطار وهران")),
  to("bus", L("Gare routière", "Bus station", "المحطة البرية"), L("Gare routière El Bahia", "El Bahia bus station", "المحطة البرية الباهية")),
  to("airport", L("Aéroport", "Airport", "المطار"), L("Aéroport d'Oran Ahmed Ben Bella", "Oran Ahmed Ben Bella Airport", "مطار وهران أحمد بن بلة")),
  to("centre", L("Centre-ville", "City centre", "وسط المدينة"), L("Place du 1er Novembre", "Place du 1er Novembre", "ساحة أول نوفمبر")),
  to("corniche", L("Front de mer", "Seafront", "واجهة البحر"), L("Front de mer", "Front de mer", "واجهة البحر")),
];

const HEALTH: Choice[] = [
  { id: "pharmacy", label: L("Pharmacie la plus proche", "Nearest pharmacy", "أقرب صيدلية"), preset: { cat: "health", kinds: ["pharmacy"], query: L("pharmacie", "pharmacy", "صيدلية") } },
  { id: "hospital", label: L("Hôpital le plus proche", "Nearest hospital", "أقرب مستشفى"), preset: { cat: "health", kinds: ["hospital"], query: L("hôpital", "hospital", "مستشفى") } },
  { id: "chu", label: L("CHU d'Oran", "Oran University Hospital", "المستشفى الجامعي وهران"), preset: { query: L("CHU d'Oran Dr Benzerdjeb", "CHU Oran", "المستشفى الجامعي وهران") } },
  { id: "ehu", label: L("EHU 1er Novembre", "EHU 1er Novembre", "مستشفى أول نوفمبر"), preset: { query: L("EHU 1er Novembre 1954", "EHU 1er Novembre 1954", "المؤسسة الاستشفائية أول نوفمبر 1954") } },
  { id: "dentist", label: L("Dentiste", "Dentist", "طبيب أسنان"), preset: { query: L("dentiste", "dentist", "طبيب أسنان") } },
  { id: "lab", label: L("Laboratoire d'analyses", "Medical lab", "مخبر تحاليل"), preset: { query: L("laboratoire d'analyses médicales", "medical laboratory", "مخبر تحاليل طبية") } },
];

const T = {
  transport: L("Où veux-tu aller à Oran ?", "Where do you want to go in Oran?", "إلى أين تريد الذهاب في وهران؟"),
  health: L("De quoi as-tu besoin ?", "What do you need?", "ماذا تحتاج؟"),
  emergency: L("Urgence : voir les numéros", "Emergency: see the numbers", "طوارئ: اعرض الأرقام"),
};

function Picker({ lang, title, choices, children }: { lang: Lang; title: L3; choices: Choice[]; children?: React.ReactNode }) {
  const [id, setId] = useState(choices[0].id);
  const x = choices.find((c) => c.id === id)!;
  return (
    <>
      <Section title={title[lang]}>
        <div className="flex flex-wrap gap-2">
          {choices.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === id} onClick={() => setId(c.id)}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${c.id === id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 bg-white hover:border-brand-500"}`}>{c.label[lang]}</button>
          ))}
        </div>
        {children}
      </Section>
      <GoogleMapCard key={id} lang={lang} preset={{ ...x.preset, title: x.label[lang] }} />
    </>
  );
}

/** The working part of the information pages that have one. */
export function LiveTool({ id, lang }: { id: string; lang: Lang }) {
  if (id === "transport") return <Picker lang={lang} title={T.transport} choices={TRANSPORT} />;
  if (id === "sante") return (
    <Picker lang={lang} title={T.health} choices={HEALTH}>
      <a href="/urgence" className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-danger-600 px-5 font-semibold text-white"><Icon name="shield" size={18} />{T.emergency[lang]}</a>
    </Picker>
  );
  return null;
}

/* ───────────── Translator: any sentence, typed or pasted ───────────── */

const DIRS: { id: string; from: string; to: string; label: L3 }[] = [
  { id: "fr-ar", from: "fr", to: "ar", label: L("Français → Arabe", "French → Arabic", "فرنسية ← عربية") },
  { id: "ar-fr", from: "ar", to: "fr", label: L("Arabe → Français", "Arabic → French", "عربية ← فرنسية") },
  { id: "en-ar", from: "en", to: "ar", label: L("Anglais → Arabe", "English → Arabic", "إنجليزية ← عربية") },
  { id: "ar-en", from: "ar", to: "en", label: L("Arabe → Anglais", "Arabic → English", "عربية ← إنجليزية") },
];
const TR = {
  title: L("Traduire ma phrase", "Translate my sentence", "ترجم جملتي"),
  ph: L("Écris ou colle ta phrase ici…", "Type or paste your sentence here…", "اكتب أو الصق جملتك هنا…"),
  go: L("Traduire", "Translate", "ترجم"),
  note: L("S'ouvre dans Google Traduction : ta phrase est envoyée à Google.", "Opens in Google Translate: your sentence is sent to Google.", "يُفتح في ترجمة Google: تُرسل جملتك إلى Google."),
};

export function Translator({ lang }: { lang: Lang }) {
  const [text, setText] = useState("");
  const [dir, setDir] = useState(lang === "en" ? "en-ar" : lang === "ar" ? "ar-fr" : "fr-ar");
  const d = DIRS.find((x) => x.id === dir)!;
  const q = text.trim();
  return (
    <Section title={TR.title[lang]}>
      <div className="flex flex-wrap gap-2">
        {DIRS.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === dir} onClick={() => setDir(x.id)}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${x.id === dir ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 bg-white hover:border-brand-500"}`}>{x.label[lang]}</button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="sr-only">{TR.title[lang]}</span>
        <textarea rows={3} dir="auto" maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder={TR.ph[lang]} className={areaBase} />
      </label>
      {q ? (
        <a className={`${btnPrimary} mt-3`} target="_blank" rel="noopener noreferrer" href={`https://translate.google.com/?sl=${d.from}&tl=${d.to}&op=translate&text=${encodeURIComponent(q)}`}>{TR.go[lang]}</a>
      ) : (
        <button type="button" disabled className={`${btnSecondary} mt-3 opacity-50`}>{TR.go[lang]}</button>
      )}
      <p className="mt-2 text-xs text-ink-500">{TR.note[lang]}</p>
    </Section>
  );
}
