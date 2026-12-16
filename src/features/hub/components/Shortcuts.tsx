"use client";

import { Icon } from "@/components/ui/Icon";
import type { Lang } from "@/lib/types";
import { L } from "../kit";
import { PAGE } from "../registry";

const PICKS = ["ou-aller", "transport", "traducteur", "resultats", "offres", "sante", "accessibilite", "aide"];

/** The most used tools, one tap from home. */
export function HomeShortcuts({ lang }: { lang: Lang }) {
  return (
    <section aria-labelledby="quick-title">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 id="quick-title" className="font-display text-xl font-semibold">{L("Accès rapide", "Quick access", "وصول سريع")[lang]}</h2>
        <a href="#services" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline-offset-4 hover:underline">{L("Tous les services", "All services", "كل الخدمات")[lang]}</a>
      </div>
      <ul className="grid grid-cols-4 gap-2 sm:gap-3 xl:grid-cols-8">
        {PICKS.map((id) => (
          <li key={id}>
            <a href={`#${id}`} className="flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-ink-100 bg-white p-2 text-center text-xs font-semibold leading-tight shadow-e1 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-e2 sm:text-[.8125rem]">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name={PAGE[id].icon} size={22} /></span>
              {PAGE[id].title[lang]}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
