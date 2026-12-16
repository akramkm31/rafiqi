"use client";

import Link from "next/link";
import { LANGS, t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { Wordmark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";

interface Props {
  lang: Lang;
  onLang: (l: Lang) => void;
  onA11y: () => void;
  onProfile?: () => void;
  profileCount?: number;
}

export function Header({ lang, onLang, onA11y, onProfile, profileCount = 0 }: Props) {
  return (
    <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-ink-100 bg-white px-4 sm:px-8">
      <Link href="/" aria-label="rafiqi" className="shrink-0 rounded-lg py-2">
        <Wordmark width={104} />
      </Link>

      <nav aria-label={t(lang, "app.tagline")} className="flex items-center gap-1.5 sm:gap-3">
        <div className="relative">
          <label htmlFor="lang" className="sr-only">{t(lang, "hdr.lang")}</label>
          <select
            id="lang"
            value={lang}
            onChange={(e) => onLang(e.target.value as Lang)}
            className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3.5 pe-9 text-sm font-semibold text-ink-900 hover:border-brand-500"
          >
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Icon name="chev" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
        </div>

        {onProfile && (
          <button
            type="button"
            onClick={onProfile}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-ink-300 px-3 text-sm font-semibold hover:border-brand-500 lg:hidden"
          >
            <Icon name="user" size={18} />
            <span className="hidden min-[420px]:inline">{t(lang, "hdr.profile")}</span>
            {profileCount > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 text-xs text-white">{profileCount}</span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onA11y}
          aria-label={t(lang, "hdr.a11y")}
          title={t(lang, "hdr.a11y")}
          className="grid size-11 place-items-center rounded-xl hover:bg-ink-50"
        >
          <Icon name="access" size={26} />
        </button>

        <Link href="/connexion" className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-brand-700 hover:underline sm:px-3 sm:text-base">
          {t(lang, "hdr.login")}
        </Link>
      </nav>
    </header>
  );
}
