"use client";

import { th } from "@/i18n/copyHub";
import type { Lang } from "@/lib/types";

export const card = "rounded-[28px] bg-white p-5 shadow-e2 sm:p-6";

export function DemoBadge({ lang }: { lang: Lang }) {
  return (
    <span className="rounded-full border border-sun-600 bg-sun-50 px-2.5 py-0.5 text-xs font-bold text-ink-900">{th(lang, "demo.badge")}</span>
  );
}

export function DemoBanner({ lang, show, onToggle }: { lang: Lang; show: boolean; onToggle: () => void }) {
  return (
    <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm">
      <p className="max-w-3xl text-ink-900">{th(lang, "demo.banner")}</p>
      <button type="button" onClick={onToggle} className="min-h-11 rounded-full border-2 border-ink-900 bg-white px-4 font-semibold hover:bg-ink-900 hover:text-white">
        {show ? th(lang, "demo.hide") : th(lang, "demo.show")}
      </button>
    </div>
  );
}

/** Single-choice filter row (radiogroup). */
export function FilterChips<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${value === o.id ? "border-brand-500 bg-brand-500 text-white" : "border-ink-100 bg-white hover:border-brand-500"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="px-1">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      {sub && <p className="mt-1 max-w-2xl text-ink-700">{sub}</p>}
    </header>
  );
}

/** Locale for Intl formatting. Latin digits for Arabic (the usual choice in Algeria). */
export const LOCALE: Record<Lang, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-DZ-u-nu-latn" };
