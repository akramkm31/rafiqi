"use client";

import Link from "next/link";
import { LANGS, t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { DotsJoin } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";

export function Welcome({ lang, onLang, onStart }: { lang: Lang; onLang: (l: Lang) => void; onStart: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-8"><DotsJoin size={112} /></div>

      <div role="radiogroup" aria-label={t(lang, "w.pick")} className="mb-6 flex flex-wrap justify-center gap-2">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={lang === l.id}
            onClick={() => onLang(l.id)}
            className={`min-h-11 rounded-full border-2 px-5 text-base font-semibold ${lang === l.id ? "border-brand-500 bg-brand-500 text-white" : "border-ink-100 bg-white hover:border-brand-500"}`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <h1 className="font-display text-[2rem] font-semibold leading-tight sm:text-5xl">{t(lang, "w.title")}</h1>
      <p className="mt-4 max-w-md text-lg text-ink-700">{t(lang, "w.sub")}</p>

      <Link href="/inscription" className={`${btnPrimary} mt-8 min-h-14 w-full max-w-sm text-lg`} autoFocus>
        <Icon name="shield" size={22} />
        {t(lang, "w.scan")}
      </Link>
      <p className="mt-2 text-sm text-ink-500">{t(lang, "w.scanSub")}</p>
      <button type="button" onClick={onStart} className={`${btnSecondary} mt-4 w-full max-w-sm`}>
        {t(lang, "w.noCard")}
        <Icon name="send" size={18} />
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2">
        <Link href="/connexion" className={btnGhost}>{t(lang, "w.login")}</Link>
        <span aria-hidden="true" className="text-ink-300">|</span>
        <Link href="/accueil?as=explorer" className={btnGhost}>{t(lang, "w.browse")}</Link>
      </div>
      <p className="mt-6 text-sm text-ink-500">{t(lang, "w.reassure")}</p>
    </div>
  );
}
