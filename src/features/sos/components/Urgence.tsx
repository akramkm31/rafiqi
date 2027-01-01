"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import "@/app/film-fonts.css";
import { Icon } from "@/components/ui/Icon";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { usePrefs } from "@/hooks/usePrefs";
import { LANGS } from "@/i18n/copy";
import { tc } from "@/i18n/copyCare";
import { keepLook, readLook, type Look } from "@/features/film/bridge";
import { L } from "@/features/hub/kit";
import { SosAlert } from "@/features/sos/components/Alert";
import { EMERGENCY } from "@/features/sos/components/Sos";
import { ShowCard } from "@/features/sos/components/ShowCard";

const T = {
  lang: L("Langue", "Language", "اللغة"),
  dark: L("Passer en mode sombre", "Switch to dark mode", "الوضع الداكن"),
  light: L("Passer en mode clair", "Switch to light mode", "الوضع الفاتح"),
};
const round = "grid size-[44px] shrink-0 place-items-center rounded-full bg-white text-ink-900";
const row = "flex min-h-14 items-center gap-3 py-3 font-semibold";

/**
 * Public emergency page, in the colours of the film design but without a film: the numbers are in the page the server
 * sends, so they are there, and can be called, before anything else has loaded.
 */
export function Urgence() {
  const [lang, setLang] = useLang();
  const hydrated = useHydrated();
  usePrefs(); // the text size and the contrast chosen in the app
  const [chosen, setChosen] = useState<Look>();
  const look = chosen ?? (hydrated ? readLook() : "dark");

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const other = look === "light" ? "dark" : "light";
  // Opened from a page of the app: back to that page, not to the home page.
  const back = (e: React.MouseEvent) => {
    if (!document.referrer.startsWith(`${window.location.origin}/`) || window.history.length < 2) return;
    e.preventDefault();
    window.history.back();
  };

  return (
    <div className="film-app film-body min-h-dvh" data-look={look}>
      <header className="mx-auto flex w-full max-w-5xl items-center gap-2 px-5 pt-3 sm:px-8 sm:pt-5">
        <Link href="/" onClick={back} aria-label={tc(lang, "u.back")} className={round}><Icon name="back" size={20} className="rtl:-scale-x-100" /></Link>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small local file, needed at once */}
        <img src={`/film/${look === "light" ? "icon" : "mark"}.webp`} alt="My Rafiqi" width={34} height={39} className="me-auto h-[39px] w-[34px] shrink-0 object-contain" />
        <select aria-label={T.lang[lang]} value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-[44px] min-w-0 rounded-full bg-white px-3 text-sm font-semibold text-ink-900">
          {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
        <button type="button" aria-label={T[other][lang]} onClick={() => { keepLook(other); setChosen(other); }} className={round}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {look === "light" ? <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></>}
          </svg>
        </button>
      </header>

      <main className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-x-16 gap-y-10 px-5 pb-12 pt-7 sm:px-8 sm:pt-12 lg:grid-cols-2">
        <section>
          <h1 className="text-5xl font-bold leading-tight sm:text-6xl">{tc(lang, "u.title")}</h1>
          <p className="mt-1 text-lg text-ink-700">{tc(lang, "u.sub")}</p>
          <ul className="mt-5 grid grid-cols-1 gap-3">
            {EMERGENCY.map((e) => (
              <li key={e.n}>
                <a href={`tel:${e.n}`} className="flex min-h-[88px] flex-wrap items-center gap-x-[14px] gap-y-1 rounded-[20px] bg-[#b91f19] px-5 py-3 text-[#fff] transition-transform hover:bg-[#a51812] active:scale-[.99]">
                  <Icon name="phone" size={28} className="shrink-0" />
                  <span className="min-w-[min-content] flex-[1_1_6.5rem]">
                    <span className="block text-xl font-bold leading-snug">{tc(lang, e.k)}</span>
                    <span className="block">{tc(lang, "u.call", { n: e.n })}</span>
                  </span>
                  <span dir="ltr" aria-hidden="true" className="ms-auto text-[min(2.75rem,12vw)] font-bold leading-none tabular-nums">{e.n}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-500">{tc(lang, "u.note")}</p>
          {hydrated && <div className="mt-5"><SosAlert lang={lang} /></div>}
        </section>

        <div className="space-y-10 lg:pt-3">
          <section aria-labelledby="ug-card">
            <h2 id="ug-card" className="text-2xl font-bold">{tc(lang, "cm.title")}</h2>
            <p className="mb-4 mt-1 text-ink-700">{tc(lang, "cm.sub")}</p>
            {hydrated ? <ShowCard lang={lang} /> : <div aria-busy="true" className="h-32" />}
          </section>

          <section aria-labelledby="ug-not">
            <h2 id="ug-not" className="text-2xl font-bold">{tc(lang, "u.notEmergency")}</h2>
            <div className="mt-2 divide-y divide-ink-100">
              <Link href="/accueil#aide" className={row}><Icon name="chat" size={20} className="text-brand-600" /><span className="flex-1">{tc(lang, "u.help")}</span><Icon name="chev" size={16} className="-rotate-90 rtl:rotate-90" /></Link>
              <Link href="/accueil#safe" className={row}><Icon name="shield" size={20} className="text-brand-600" /><span className="flex-1">{tc(lang, "u.safe")}</span><Icon name="chev" size={16} className="-rotate-90 rtl:rotate-90" /></Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
