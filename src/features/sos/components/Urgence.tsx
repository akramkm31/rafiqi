"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { btnSecondary } from "@/components/ui";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { LANGS } from "@/i18n/copy";
import { tc } from "@/i18n/copyCare";
import { EMERGENCY } from "@/features/sos/components/Sos";
import { ShowCard } from "@/features/sos/components/ShowCard";

/** Public emergency page: must stay light, readable and usable offline. */
export function Urgence() {
  const [lang, setLang] = useLang();
  const hydrated = useHydrated();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <div className="min-h-dvh bg-white">
      <header className="flex h-16 items-center justify-between border-b border-ink-100 px-4 sm:px-8">
        <Link href="/" aria-label="rafiqi" className="rounded-lg py-2"><Wordmark width={100} /></Link>
        <div className="relative">
          <label htmlFor="ug-lang" className="sr-only">Langue</label>
          <select id="ug-lang" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3 pe-8 text-sm font-semibold">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Icon name="chev" size={14} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2" />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-8 sm:py-12">
        <h1 className="font-display text-5xl font-semibold text-danger-600">{tc(lang, "u.title")}</h1>
        <p className="mt-2 text-xl text-ink-700">{tc(lang, "u.sub")}</p>

        <ul className="mt-6 grid gap-3">
          {EMERGENCY.map((e) => (
            <li key={e.n}>
              <a href={`tel:${e.n}`} className="flex min-h-20 items-center gap-4 rounded-3xl border-2 border-danger-600 bg-danger-100 p-4 text-danger-600 active:scale-[.99]">
                <span className="grid size-14 shrink-0 place-items-center rounded-full bg-danger-600 text-white"><Icon name="chat" size={28} /></span>
                <span className="flex-1">
                  <span className="block font-display text-2xl font-semibold">{tc(lang, "u.call", { n: e.n })}</span>
                  <span className="block text-ink-700">{tc(lang, e.k)}</span>
                </span>
                <span dir="ltr" className="font-display text-4xl font-semibold">{e.n}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-500">{tc(lang, "u.note")}</p>

        <section className="mt-10" aria-labelledby="ug-card">
          <h2 id="ug-card" className="font-display text-2xl font-semibold">{tc(lang, "cm.title")}</h2>
          <p className="mb-3 text-ink-700">{tc(lang, "cm.sub")}</p>
          {hydrated ? <ShowCard lang={lang} /> : <div aria-busy="true" className="h-32 rounded-3xl bg-ink-50" />}
        </section>

        <section className="mt-10 rounded-3xl bg-ink-50 p-5">
          <h2 className="font-display text-xl font-semibold">{tc(lang, "u.notEmergency")}</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/accueil#help" className={btnSecondary}>{tc(lang, "u.help")}</Link>
            <Link href="/accueil#safe" className={btnSecondary}><Icon name="shield" size={18} />{tc(lang, "u.safe")}</Link>
          </div>
        </section>

        <p className="mt-8 flex items-center gap-2 text-sm text-ink-500"><Icon name="check" size={16} className="text-success-600" />{tc(lang, "u.offline")}</p>
      </main>
    </div>
  );
}
