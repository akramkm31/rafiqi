"use client";

import { useId, useState } from "react";
import { COUNTRIES, FIELDS, NEXT_CHOICES, UNIVERSITY_SUGGESTIONS, WILAYAS, type IconName, type Option } from "@/features/assistant/data";
import { t } from "@/i18n/copy";
import { summarize } from "@/features/assistant/flow";
import type { Lang, Profile, StepId } from "@/lib/types";
import { Combobox } from "@/features/assistant/components/Combobox";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import type { CopyKey } from "@/i18n/copy";
import { CONSENTS } from "@/features/consent/texts";
import { allows, type Purpose } from "@/lib/consents";
import { accessPurpose } from "@/lib/keep";

type Accent = "brand" | "sun";

const tile = (accent: Accent) =>
  accent === "sun" ? "bg-sun-500 text-ink-900" : "bg-brand-100 text-brand-700";

/* ───────── Role: three large cards ───────── */
export function RoleCards({ lang, onPick }: { lang: Lang; onPick: (r: "newcomer" | "rafiq" | "explorer") => void }) {
  const items: { id: "newcomer" | "rafiq" | "explorer"; icon: IconName; tile: string }[] = [
    { id: "newcomer", icon: "user", tile: "bg-brand-500 text-white" },
    { id: "rafiq", icon: "hand", tile: "bg-sun-500 text-ink-900" },
    { id: "explorer", icon: "eye", tile: "bg-ink-100 text-ink-700" },
  ];
  return (
    <div data-widget className="grid max-w-xl gap-2.5" role="group" aria-label={t(lang, "a.askRole")}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          data-card
          onClick={() => onPick(it.id)}
          className="group flex min-h-16 items-center gap-4 rounded-2xl border border-ink-100 bg-white px-4 py-3 text-start shadow-e1 transition hover:border-brand-500 hover:shadow-e2 active:scale-[.99]"
        >
          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${it.tile}`}>
            <Icon name={it.icon} size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-semibold leading-tight">{t(lang, `o.role.${it.id}` as CopyKey)}</span>
            <span className="mt-0.5 block text-sm text-ink-500">{t(lang, `o.role.${it.id}.sub` as CopyKey)}</span>
          </span>
          <Icon name="send" size={18} className="shrink-0 text-brand-500" />
        </button>
      ))}
    </div>
  );
}

/* ───────── Single choice (answers immediately) ───────── */
export function SingleChips({ items, onPick, label }: { items: { id: string; label: string; icon: IconName }[]; onPick: (id: string) => void; label: string }) {
  return (
    <div data-widget role="group" aria-label={label} className="grid gap-3 sm:grid-cols-2">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          data-card
          onClick={() => onPick(it.id)}
          className="flex min-h-16 items-center gap-3 rounded-2xl border border-ink-100 bg-white px-4 text-start shadow-e1 transition hover:border-brand-500 hover:shadow-e2 active:scale-[.99]"
        >
          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${tile("brand")}`}>
            <Icon name={it.icon} size={20} />
          </span>
          <span className="text-base font-semibold">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ───────── Multi choice with explicit validation ───────── */
export function MultiChips({
  lang, options, exclusive = [], accent = "brand", label, hint, onSubmit,
}: {
  lang: Lang; options: Option[]; exclusive?: string[]; accent?: Accent; label: string; hint?: string; onSubmit: (ids: string[]) => void;
}) {
  const [sel, setSel] = useState<string[]>([]);
  const toggle = (id: string) =>
    setSel((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      return exclusive.includes(id) ? [id] : [...cur.filter((x) => !exclusive.includes(x)), id];
    });
  const on = accent === "sun"
    ? "border-sun-600 bg-sun-50 ring-1 ring-sun-600"
    : "border-brand-500 bg-brand-50 ring-1 ring-brand-500";

  return (
    <div data-widget>
      <div role="group" aria-label={label} className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const picked = sel.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              data-card
              aria-pressed={picked}
              onClick={() => toggle(o.id)}
              className={`relative flex min-h-14 items-center gap-3 rounded-2xl border bg-white px-4 text-start shadow-e1 transition hover:shadow-e2 active:scale-[.99] ${picked ? on : "border-ink-100 hover:border-brand-500"}`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${tile(accent)}`}>
                <Icon name={o.icon} size={20} />
              </span>
              <span className="flex-1 text-base font-semibold">{o.label[lang]}</span>
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${picked ? "border-brand-500 bg-brand-500 text-white" : "border-ink-300 text-transparent"}`}
              >
                <Icon name="check" size={14} />
              </span>
            </button>
          );
        })}
      </div>
      {/* Once something is chosen the way on stays in sight, above the box to write. */}
      <div className={`mt-4 flex flex-wrap items-center gap-3 ${sel.length ? "sticky bottom-32 z-10" : ""}`}>
        <button type="button" className={`${btnPrimary} !rounded-xl ${sel.length ? "w-full shadow-e3" : ""}`} disabled={!sel.length} onClick={() => onSubmit(sel)}>
          {sel.length ? t(lang, "m.validateN", { n: sel.length }) : t(lang, "m.validate")}
        </button>
        {!sel.length && <p className="text-sm text-ink-500">{hint ?? t(lang, "m.hint")}</p>}
      </div>
    </div>
  );
}

/* ───────── Country (foreign students) ───────── */
export function CountryForm({ lang, onSubmit }: { lang: Lang; onSubmit: (text: string) => void }) {
  const [v, setV] = useState("");
  const options = COUNTRIES.filter((c) => c.id !== "DZ").map((c) => ({ id: c.id, label: c.names[lang] }));
  return (
    <form
      data-widget
      className="max-w-md space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onSubmit(v);
      }}
    >
      <Combobox
        label={t(lang, "pl.country")}
        placeholder={t(lang, "pl.countryPh")}
        options={options}
        value={v}
        onValueChange={setV}
        noMatch={t(lang, "pl.noMatch")}
        autoFocus
      />
      <button type="submit" className={`${btnPrimary} !rounded-xl`} disabled={!v.trim()}>{t(lang, "pl.ok")}</button>
    </form>
  );
}

/* ───────── Place: city + university + field ───────── */
export function PlaceForm({ lang, onSubmit, initialUniversity = "" }: { lang: Lang; onSubmit: (d: { city: string; university: string; field: string }) => void; initialUniversity?: string }) {
  const [city, setCity] = useState("");
  const [univ, setUniv] = useState(initialUniversity);
  const [field, setField] = useState("");
  const uid = useId();
  const cities = WILAYAS.map((w) => ({ id: w.id, label: lang === "ar" ? w.ar : w.fr }));
  return (
    <form
      data-widget
      className="grid max-w-xl gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (city.trim()) onSubmit({ city, university: univ, field });
      }}
    >
      <div className="sm:col-span-2 sm:max-w-sm">
        <Combobox
          label={t(lang, "pl.city")}
          placeholder={t(lang, "pl.cityPh")}
          options={cities}
          value={city}
          onValueChange={setCity}
          noMatch={t(lang, "pl.noMatch")}
          autoFocus
        />
      </div>
      <div>
        <label htmlFor={`${uid}-u`} className="mb-1.5 block text-sm font-semibold text-ink-700">{t(lang, "pl.univ")}</label>
        <input id={`${uid}-u`} list={`${uid}-ul`} value={univ} onChange={(e) => setUniv(e.target.value)} placeholder={t(lang, "pl.univPh")} className={inputBase} />
        <datalist id={`${uid}-ul`}>{UNIVERSITY_SUGGESTIONS.map((u) => <option key={u} value={u} />)}</datalist>
      </div>
      <div>
        <label htmlFor={`${uid}-f`} className="mb-1.5 block text-sm font-semibold text-ink-700">{t(lang, "pl.field")}</label>
        <select id={`${uid}-f`} value={field} onChange={(e) => setField(e.target.value)} className={`${inputBase} appearance-none`}>
          <option value="">{t(lang, "pl.fieldPh")}</option>
          {FIELDS.map((f) => <option key={f.id} value={f.id}>{f.names[lang]}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <button type="submit" className={`${btnPrimary} !rounded-xl`} disabled={!city.trim()}>{t(lang, "pl.ok")}</button>
      </div>
    </form>
  );
}

/* ───────── Recap + explicit consent ───────── */
export function Recap({
  profile, onConfirm, onEdit,
}: { profile: Profile; onConfirm: (granted: Purpose[] | null) => void; onEdit: (s: StepId) => void }) {
  const lang = profile.language;
  // Already accepted a moment ago, when the account was made: shown as it is, not asked a second time.
  const [consent, setConsent] = useState(() => allows("save"));
  const [sensitive, setSensitive] = useState<Purpose[]>([]);
  // Asked apart, and only about answers that were really given.
  const asked = [...new Set(profile.access.map(accessPurpose).filter((p) => p !== undefined))];
  const uid = useId();
  const rows = summarize(profile).filter((r) => r.id !== "language");
  return (
    <div data-widget data-card className="rounded-2xl border border-ink-100 bg-white p-5 shadow-e2">
      <h3 className="font-display text-xl font-semibold">{t(lang, "rc.title")}</h3>
      <dl className="mt-3 divide-y divide-ink-100">
        {rows.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <dt className="text-sm text-ink-500">{t(lang, r.label)}</dt>
              <dd className="font-semibold">
                {r.locked && r.value && <Icon name="lock" size={14} className="me-1 inline align-[-2px] text-ink-500" />}
                {r.value ?? t(lang, "pr.empty")}
              </dd>
            </div>
            {r.editStep && (
              <button type="button" className={btnGhost} onClick={() => onEdit(r.editStep!)} aria-label={`${t(lang, "rc.edit")} : ${t(lang, r.label)}`}>
                {t(lang, "rc.edit")}
              </button>
            )}
          </div>
        ))}
      </dl>
      <div className="mt-4 rounded-2xl bg-brand-50 p-4">
        <label htmlFor={`${uid}-c`} className="flex cursor-pointer items-start gap-3">
          <input
            id={`${uid}-c`}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 size-6 shrink-0 accent-brand-500"
          />
          <span className="text-base">
            {t(lang, "rc.consent")}
            <span className="mt-1 block text-sm text-ink-500">{t(lang, "rc.consentNote")}</span>
          </span>
        </label>
        {asked.map((p) => (
          <label key={p} htmlFor={`${uid}-${p}`} className="mt-4 flex cursor-pointer items-start gap-3">
            <input
              id={`${uid}-${p}`} type="checkbox" checked={sensitive.includes(p)} disabled={!consent}
              onChange={(e) => setSensitive(e.target.checked ? [...sensitive, p] : sensitive.filter((x) => x !== p))}
              className="mt-1 size-6 shrink-0 accent-brand-500"
            />
            <span className="text-base">{CONSENTS[p].title[lang]}<span className="mt-1 block text-sm text-ink-500">{CONSENTS[p].no[lang]}</span></span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className={`${btnPrimary} !rounded-xl`} disabled={!consent} onClick={() => onConfirm(["save", ...sensitive])}>{t(lang, "rc.ok")}</button>
        <button type="button" className={`${btnSecondary} !rounded-xl`} onClick={() => onConfirm(null)}>{t(lang, "rc.noSave")}</button>
      </div>
      {!consent && <p className="mt-2 text-sm text-ink-500">{t(lang, "rc.needConsent")}</p>}
    </div>
  );
}

/* ───────── What next: four cards of equal weight ───────── */
export function NextCards({ lang, onPick }: { lang: Lang; onPick: (c: "match" | "guide" | "safe" | "browse") => void }) {
  return (
    <div data-widget role="group" aria-label={t(lang, "a.askNextNoName")} className="grid gap-3 sm:grid-cols-2">
      {NEXT_CHOICES.map((c) => {
        const calm = c.id === "safe";
        return (
          <button
            key={c.id}
            type="button"
            data-card
            onClick={() => onPick(c.id)}
            className={`flex min-h-28 items-start gap-3 rounded-2xl border p-4 text-start shadow-e1 transition hover:shadow-e2 active:scale-[.99] ${
              calm ? "border-calm-line bg-calm-bg hover:border-calm-accent" : "border-ink-100 bg-white hover:border-brand-500"
            }`}
          >
            <span className={`grid size-11 shrink-0 place-items-center rounded-full ${calm ? "bg-white text-calm-accent" : c.id === "match" ? "bg-sun-500 text-ink-900" : "bg-brand-100 text-brand-700"}`}>
              <Icon name={c.icon} size={22} />
            </span>
            <span>
              <span className="block font-display text-lg font-semibold leading-tight">{t(lang, `o.next.${c.id}` as CopyKey)}</span>
              <span className="mt-1 block text-sm text-ink-500">{t(lang, `o.next.${c.id}.sub` as CopyKey)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────── End of onboarding ───────── */
export function FinalCard({ lang, href, onRestart }: { lang: Lang; href: string; onRestart: () => void }) {
  return (
    <div data-widget data-card className="rounded-2xl border border-ink-100 bg-white p-5 text-center shadow-e2 sm:text-start">
      <h3 className="font-display text-xl font-semibold">{t(lang, "f.title")}</h3>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
        <a href={href} className={`${btnPrimary} !rounded-xl`}>
          {t(lang, "f.enter")}
          <Icon name="send" size={18} />
        </a>
        <button type="button" className={btnGhost} onClick={onRestart}>
          <Icon name="undo" size={16} />
          {t(lang, "f.restart")}
        </button>
      </div>
    </div>
  );
}
