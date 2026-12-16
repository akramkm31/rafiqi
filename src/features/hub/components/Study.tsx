"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import type { Lang } from "@/lib/types";
import { c, Empty, Field, L, newId, Note, Page, Pill, Saved, Section, useStored } from "../kit";
import { examNeeded, moduleAverage, overall, PASS, type Module } from "../grades";

/* ───────────────────────── Grade simulator ───────────────────────── */

const G = {
  title: L("Simulateur de résultats", "Grade simulator", "محاكي النتائج"),
  sub: L("Ajoute tes modules. La moyenne et la note qu'il te faut se calculent toutes seules.", "Add your modules. Your average and the mark you need are worked out for you.", "أضف موادك وسيُحسب معدلك والعلامة التي تحتاجها تلقائياً."),
  warn: L("Simulation, pas un résultat officiel. Vérifie la règle de calcul de ta faculté.", "A simulation, not an official result. Check your faculty's calculation rule.", "محاكاة وليست نتيجة رسمية. تحقق من طريقة الحساب في كليتك."),
  weight: L("Poids de l'examen", "Exam weight", "وزن الامتحان"),
  module: L("Nom du module", "Module name", "اسم المادة"),
  coef: L("Coef.", "Coef.", "المعامل"),
  exam: L("Examen", "Exam", "الامتحان"),
  addBtn: L("Ajouter le module", "Add module", "أضف المادة"),
  avg: L("Moyenne générale", "Overall average", "المعدل العام"),
  none: L("Aucun module pour le moment", "No module yet", "لا توجد مادة بعد"),
  noneText: L("Commence par le module qui t'inquiète le plus.", "Start with the module that worries you most.", "ابدأ بالمادة التي تقلقك أكثر."),
  passed: L("Validé", "Passed", "ناجح"),
  failed: L("Pas encore", "Not yet", "ليس بعد"),
  need: L("Il te faut {n} à l'examen pour valider", "You need {n} in the exam to pass", "تحتاج {n} في الامتحان للنجاح"),
  secured: L("Module déjà assuré", "Module already secured", "المادة مضمونة"),
  impossible: L("Hors d'atteinte à cette session : vois le rattrapage", "Out of reach this session: look at the resit", "غير ممكن في هذه الدورة: انظر الاستدراك"),
};

const toMark = (s: string): number | undefined => {
  if (!s.trim()) return undefined;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 20 ? n : undefined;
};

export function GradesView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [mods, setMods, failed] = useStored<Module[]>("grades", [], consent);
  const [weight, setWeight] = useStored<number>("gradeWeight", 60, consent);
  const [name, setName] = useState("");
  const total = overall(mods, weight / 100);
  const patch = (id: string, p: Partial<Module>) => setMods(mods.map((m) => (m.id === id ? { ...m, ...p } : m)));

  return (
    <Page lang={lang} title={G.title[lang]} sub={G.sub[lang]}>
      <Note tone="warn">{G.warn[lang]}</Note>
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-ink-500">{G.avg[lang]}</p>
            <p className="font-display text-4xl font-semibold" dir="ltr" role="status">{total === undefined ? "—" : total.toFixed(2)}<span className="text-xl text-ink-500"> / 20</span></p>
          </div>
          <Field label={`${G.weight[lang]} : ${weight} %`}>
            <input type="range" min={0} max={100} step={5} value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="w-56 accent-brand-500" />
          </Field>
        </div>
        <form
          className="mt-4 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            setMods([...mods, { id: newId(), name: name.trim(), coef: 1 }]);
            setName("");
          }}
        >
          <label htmlFor="g-new" className="sr-only">{G.module[lang]}</label>
          <input id="g-new" value={name} onChange={(e) => setName(e.target.value)} placeholder={G.module[lang]} className={`${inputBase} min-w-0 flex-1`} />
          <button type="submit" className={btnPrimary} disabled={!name.trim()}><Icon name="plus" size={18} />{G.addBtn[lang]}</button>
        </form>
        <Saved lang={lang} show={false} failed={failed} />
      </Section>

      {mods.length === 0 && <Empty icon="check" title={G.none[lang]} text={G.noneText[lang]} />}

      {mods.map((m) => {
        const avg = moduleAverage(m, weight / 100);
        const need = examNeeded(m, weight / 100);
        return (
          <Section key={m.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold" dir="auto">{m.name}</h2>
              <div className="flex items-center gap-2">
                {avg !== undefined && <Pill tone={avg >= PASS ? "ok" : "sun"}><span dir="ltr">{avg.toFixed(2)}</span> · {avg >= PASS ? G.passed[lang] : G.failed[lang]}</Pill>}
                <button type="button" className={btnGhost} onClick={() => setMods(mods.filter((x) => x.id !== m.id))} aria-label={`${c(lang, "remove")} ${m.name}`}>{c(lang, "remove")}</button>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label={G.coef[lang]}>
                <input type="number" min={1} max={20} inputMode="numeric" value={m.coef || ""} onChange={(e) => patch(m.id, { coef: Math.max(0, Number(e.target.value)) })} className={inputBase} />
              </Field>
              {(["td", "tp", "exam"] as const).map((k) => (
                <Field key={k} label={k === "exam" ? G.exam[lang] : k.toUpperCase()}>
                  <input type="number" min={0} max={20} step="0.25" inputMode="decimal" dir="ltr" defaultValue={m[k] ?? ""} onChange={(e) => patch(m.id, { [k]: toMark(e.target.value) })} className={inputBase} />
                </Field>
              ))}
            </div>
            {m.exam === undefined && (
              <p className="mt-2 text-sm font-semibold text-brand-700">
                {need === 0 ? G.secured[lang] : need > 20 ? G.impossible[lang] : G.need[lang].replace("{n}", `${need}/20`)}
              </p>
            )}
          </Section>
        );
      })}
    </Page>
  );
}

/* ───────────────────────── Skills ───────────────────────── */

const S = {
  title: L("Mes compétences", "My skills", "مهاراتي"),
  sub: L("Note ce que tu sais faire. Elles restent « déclarées » jusqu'à ce qu'une activité les confirme.", "Write down what you can do. Skills stay “self-declared” until an activity confirms them.", "سجّل ما تتقنه. تبقى «مصرّحاً بها» حتى يؤكدها نشاط."),
  ph: L("Ex. : prise de parole, Excel, anglais", "E.g. public speaking, Excel, English", "مثال: الإلقاء، إكسل، الإنجليزية"),
  name: L("Compétence", "Skill", "المهارة"),
  declared: L("déclarée", "self-declared", "مصرّح بها"),
  none: L("Aucune compétence ajoutée", "No skill added yet", "لم تضف مهارة بعد"),
  kind: { soft: L("Savoir-être", "Soft skills", "مهارات شخصية"), hard: L("Savoir-faire", "Hard skills", "مهارات تقنية"), lang: L("Langues", "Languages", "اللغات"), tool: L("Outils", "Tools", "الأدوات") },
};

type Kind = keyof typeof S.kind;
export interface Skill { id: string; name: string; kind: Kind }

export function SkillsView({ lang, consent }: { lang: Lang; consent: boolean }) {
  const [skills, setSkills, failed] = useStored<Skill[]>("skills", [], consent);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("soft");

  return (
    <Page lang={lang} title={S.title[lang]} sub={S.sub[lang]}>
      <Section>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            setSkills([...skills, { id: newId(), name: name.trim(), kind }]);
            setName("");
          }}
        >
          <label htmlFor="sk-name" className="sr-only">{S.name[lang]}</label>
          <input id="sk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={S.ph[lang]} className={`${inputBase} min-w-0 flex-1`} />
          <label htmlFor="sk-kind" className="sr-only">{S.name[lang]}</label>
          <select id="sk-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={`${inputBase} w-auto`}>
            {(Object.keys(S.kind) as Kind[]).map((k) => <option key={k} value={k}>{S.kind[k][lang]}</option>)}
          </select>
          <button type="submit" className={btnPrimary} disabled={!name.trim()}>{c(lang, "add")}</button>
        </form>
        <Saved lang={lang} show={false} failed={failed} />
      </Section>

      {skills.length === 0 && <Empty icon="star" title={S.none[lang]} />}
      {(Object.keys(S.kind) as Kind[]).map((k) => {
        const list = skills.filter((s) => s.kind === k);
        if (!list.length) return null;
        return (
          <Section key={k} title={S.kind[k][lang]}>
            <ul className="divide-y divide-ink-100">
              {list.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-1">
                  <span className="font-semibold" dir="auto">{s.name} <Pill>{S.declared[lang]}</Pill></span>
                  <button type="button" className={btnGhost} onClick={() => setSkills(skills.filter((x) => x.id !== s.id))} aria-label={`${c(lang, "remove")} ${s.name}`}>{c(lang, "remove")}</button>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
    </Page>
  );
}
