"use client";

import Link from "next/link";
import { LANGS, t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary } from "@/components/ui";
import { L } from "@/features/hub/kit";

export const SKIP_AI = L("Continuer sans l'assistant IA", "Continue without the AI assistant", "المتابعة دون المساعد الذكي");

const CREATE = L("Créer mon compte", "Create my account", "إنشاء حسابي");

/** One action here. Choosing how to join (card, form, visit) lives on /inscription only. */
export function Welcome({ lang, onLang, onStart, onSkip }: { lang: Lang; onLang: (l: Lang) => void; onStart: () => void; onSkip: () => void }) {
  return (
    <div className="mx-auto my-auto w-full max-w-xl px-4 py-8 sm:px-6">
      <section className="text-center sm:p-4">
        <div role="radiogroup" aria-label={t(lang, "w.pick")} className="mb-8 inline-flex flex-wrap justify-center gap-1 rounded-2xl border border-ink-100 p-1">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={lang === l.id}
              onClick={() => onLang(l.id)}
              className={`min-h-11 rounded-xl px-4 text-base font-semibold sm:px-5 ${lang === l.id ? "bg-brand-500 text-white" : "text-ink-700 hover:bg-ink-50"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{t(lang, "w.title")}</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-ink-700">{t(lang, "w.sub")}</p>
        <button type="button" onClick={onStart} autoFocus className={`${btnPrimary} mt-8 min-h-14 w-full !rounded-xl text-lg`}>
          {t(lang, "w.start")}
          <Icon name="send" size={20} />
        </button>
        <button type="button" onClick={onSkip} className={`${btnGhost} mt-3 w-full`}>{SKIP_AI[lang]}</button>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2">
          <Link href="/inscription" className={btnGhost}>{CREATE[lang]}</Link>
          <span aria-hidden="true" className="text-ink-300">|</span>
          <Link href="/connexion" className={btnGhost}>{t(lang, "w.login")}</Link>
        </div>
      </section>
      <p className="mt-4 text-center text-sm text-ink-500">{t(lang, "w.reassure")}</p>
    </div>
  );
}
