"use client";

import Link from "next/link";
import { LANGS, t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { L } from "@/features/hub/kit";

const SKIP = L("Continuer sans l'assistant", "Continue without the assistant", "المتابعة دون المساعد");

const CREATE = L("Créer mon compte", "Create my account", "إنشاء حسابي");

/** One main action. Choosing how to join (card, form, visit) lives on /inscription only. */
export function Welcome({ lang, onLang, onStart, onSkip }: { lang: Lang; onLang: (l: Lang) => void; onStart: () => void; onSkip: () => void }) {
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-5">
      <p className="text-lg text-ink-700">{t(lang, "w.sub")}</p>
      <div role="radiogroup" aria-label={t(lang, "w.pick")} className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-ink-50 p-1">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={lang === l.id}
            onClick={() => onLang(l.id)}
            className={`min-h-11 rounded-xl px-2 text-base font-semibold ${lang === l.id ? "bg-ink-900 text-white" : "text-ink-700"}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={onStart} className={`${btnPrimary} mt-4 min-h-14 w-full !rounded-xl text-lg`}>
        {t(lang, "w.start")}
        <Icon name="send" size={20} className="rtl:rotate-180" />
      </button>
      <Link href="/connexion" className={`${btnSecondary} mt-3 w-full !rounded-xl`}>{t(lang, "w.login")}</Link>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2">
        <Link href="/inscription" className={btnGhost}>{CREATE[lang]}</Link>
        <button type="button" onClick={onSkip} className={btnGhost}>{SKIP[lang]}</button>
      </div>
    </section>
  );
}
