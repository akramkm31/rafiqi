"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Dots, Wordmark } from "@/components/ui/Brand";
import { Icon, type IconId } from "@/components/ui/Icon";
import { useLang } from "@/hooks/useLang";
import { LANGS } from "@/i18n/copy";
import { tc, type CKey } from "@/i18n/copyCare";
import { HeroArt } from "@/features/landing/components/HeroArt";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_URL;

const FEATURES: { icon: IconId; t: CKey; d: CKey; tone: string }[] = [
  { icon: "people", t: "l.f1t", d: "l.f1d", tone: "bg-brand-500 text-white" },
  { icon: "path", t: "l.f2t", d: "l.f2d", tone: "bg-sun-500 text-ink-900" },
  { icon: "map", t: "l.f3t", d: "l.f3d", tone: "bg-brand-500 text-white" },
  { icon: "clock", t: "l.f4t", d: "l.f4d", tone: "bg-sun-500 text-ink-900" },
  { icon: "chat", t: "l.f5t", d: "l.f5d", tone: "bg-brand-500 text-white" },
  { icon: "shield", t: "l.f6t", d: "l.f6d", tone: "bg-calm-accent text-white" },
  { icon: "access", t: "l.f7t", d: "l.f7d", tone: "bg-sun-500 text-ink-900" },
  { icon: "heart", t: "l.f8t", d: "l.f8d", tone: "bg-brand-500 text-white" },
];
const FAQ: [CKey, CKey][] = [["l.q1", "l.a1"], ["l.q2", "l.a2"], ["l.q3", "l.a3"], ["l.q4", "l.a4"], ["l.q5", "l.a5"]];

const cta = "inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition sm:px-7 sm:text-lg";

export function Landing() {
  const [lang, setLang] = useLang();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <div className="bg-white">
      {/* ───────── Header ───────── */}
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="rafiqi" className="shrink-0 rounded-lg py-2"><Wordmark width={108} /></Link>
          <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
            {([["#how", "l.how"], ["#features", "l.features"], ["#faq", "l.faq"]] as const).map(([h, k]) => (
              <a key={h} href={h} className="whitespace-nowrap rounded-full px-4 py-2 font-semibold text-ink-700 hover:bg-ink-50">{tc(lang, k)}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="relative">
              <label htmlFor="lp-lang" className="sr-only">Langue</label>
              <select id="lp-lang" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3 pe-8 text-sm font-semibold">
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
              <Icon name="chev" size={14} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2" />
            </div>
            <Link href="/urgence" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-danger-600 px-4 text-sm font-bold text-white hover:opacity-90">
              <Icon name="plus" size={16} className="rotate-0" />
              {tc(lang, "l.urgence")}
            </Link>
            <Link href="/connexion" className="hidden min-h-11 items-center rounded-full px-3 font-semibold text-brand-700 hover:underline sm:inline-flex">{tc(lang, "l.login")}</Link>
          </div>
        </div>
      </header>

      <main>
        {/* ───────── Hero ───────── */}
        <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-4 py-1.5 text-sm font-bold text-brand-700">
                <Dots size={26} /> {tc(lang, "l.badge")}
              </p>
              <h1 className="mt-5 font-display text-[2.5rem] font-semibold leading-[1.08] tracking-tight text-ink-900 sm:text-5xl xl:text-6xl">
                {tc(lang, "l.h1a")} <br className="hidden sm:block" />
                {tc(lang, "l.h1b")}{" "}
                <span className="relative inline-block text-brand-500">
                  {tc(lang, "l.h1c")}
                  <svg aria-hidden="true" viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-2 h-3 w-full">
                    <path d="M3 9C60 2 130 2 297 8" fill="none" stroke="#FFB64A" strokeWidth="6" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-700 sm:text-xl">{tc(lang, "l.sub")}</p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/bienvenue" className={`${cta} bg-brand-500 text-white shadow-e2 hover:bg-brand-600`}>
                  {tc(lang, "l.start")}
                  <Icon name="send" size={20} />
                </Link>
                <Link href="/inscription" className={`${cta} border-2 border-brand-500 bg-white text-brand-700 hover:bg-brand-50`}>{tc(lang, "l.signup")}</Link>
              </div>
              <p className="mt-4"><Link href="/accueil?as=explorer" className="font-semibold text-brand-700 underline underline-offset-4">{tc(lang, "l.look")}</Link></p>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-ink-700">
                {(["l.t1", "l.t2", "l.t3"] as const).map((k) => (
                  <li key={k} className="flex items-center gap-2"><Icon name="check" size={18} className="text-success-600" />{tc(lang, k)}</li>
                ))}
              </ul>
            </div>
            <HeroArt className="mx-auto w-full max-w-md lg:max-w-none" />
          </div>
        </section>

        {/* ───────── How it works ───────── */}
        <section id="how" className="scroll-mt-20 border-y border-ink-100 bg-ink-50 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">{tc(lang, "l.how")}</h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {([["l.how1t", "l.how1d"], ["l.how2t", "l.how2d"], ["l.how3t", "l.how3d"]] as const).map(([t, d], i) => (
                <li key={t} className="relative rounded-[28px] bg-white p-6 shadow-e2">
                  <span className={`grid size-12 place-items-center rounded-full font-display text-xl font-semibold ${i === 1 ? "bg-sun-500 text-ink-900" : "bg-brand-500 text-white"}`}>{i + 1}</span>
                  <h3 className="mt-4 font-display text-xl font-semibold">{tc(lang, t)}</h3>
                  <p className="mt-1 text-ink-700">{tc(lang, d)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ───────── Features ───────── */}
        <section id="features" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="max-w-2xl font-display text-3xl font-semibold sm:text-4xl">{tc(lang, "l.features")}</h2>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <li key={f.t} className="group rounded-[28px] border border-ink-100 bg-white p-6 transition hover:-translate-y-1 hover:shadow-e3">
                  <span className={`grid size-12 place-items-center rounded-2xl ${f.tone}`}><Icon name={f.icon} size={24} /></span>
                  <h3 className="mt-4 font-display text-lg font-semibold leading-tight">{tc(lang, f.t)}</h3>
                  <p className="mt-1 text-ink-700">{tc(lang, f.d)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ───────── Companion ───────── */}
        <section className="px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden rounded-[40px] bg-brand-500 p-8 text-white sm:p-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <h2 className="font-display text-3xl font-semibold sm:text-4xl">{tc(lang, "l.c1")}</h2>
              <p className="mt-4 max-w-xl text-lg text-white/90">{tc(lang, "l.c2")}</p>
              <ul className="mt-6 space-y-3">
                {(["l.c3a", "l.c3b", "l.c3c"] as const).map((k) => (
                  <li key={k} className="flex items-start gap-3 font-semibold">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-sun-500 text-ink-900"><Icon name="check" size={14} /></span>
                    {tc(lang, k)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative mx-auto grid aspect-square w-full max-w-xs place-items-center" aria-hidden="true">
              <div className="absolute inset-0 rounded-full bg-white/10" />
              <div className="absolute inset-8 rounded-full bg-white/10" />
              <svg viewBox="0 0 160 80" className="relative w-4/5"><circle cx="40" cy="40" r="38" fill="#14272A" /><circle cx="120" cy="40" r="38" fill="#FFB64A" /><circle cx="40" cy="40" r="26" fill="#fff" opacity=".95" /><circle cx="40" cy="40" r="26" fill="#007A78" opacity=".15" /></svg>
            </div>
          </div>
        </section>

        {/* ───────── FAQ ───────── */}
        <section id="faq" className="scroll-mt-20 border-t border-ink-100 bg-ink-50 py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">{tc(lang, "l.faq")}</h2>
            <div className="mt-8 divide-y divide-ink-100 overflow-hidden rounded-[28px] bg-white shadow-e2">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group px-5 py-1 sm:px-7">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">
                    {tc(lang, q)}
                    <Icon name="chev" size={20} className="shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pb-5 text-ink-700">{tc(lang, a)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ───────── Final call to action ───────── */}
        <section className="px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-4xl rounded-[40px] bg-ink-900 px-6 py-12 text-center text-white sm:px-12">
            <Dots size={56} className="mx-auto" />
            <h2 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">{tc(lang, "l.ctaTitle")}</h2>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/bienvenue" className={`${cta} bg-sun-500 text-ink-900 hover:bg-sun-300`}>{tc(lang, "l.start")}<Icon name="send" size={20} /></Link>
              <Link href="/inscription" className={`${cta} border-2 border-white/40 text-white hover:bg-white/10`}>{tc(lang, "l.signup")}</Link>
            </div>
          </div>
        </section>

        {/* ───────── Partners (opens soon) ───────── */}
        <section className="px-4 pb-16 sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 rounded-[28px] border-2 border-dashed border-ink-300 p-6">
            <div>
              <p className="font-display text-lg font-semibold">{tc(lang, "l.partnerT")}</p>
              <p className="text-ink-700">{tc(lang, "l.partnerD")}</p>
            </div>
            <span className="rounded-full bg-ink-100 px-4 py-2 text-sm font-bold text-ink-700">{tc(lang, "l.soon")}</span>
          </div>
        </section>
      </main>

      {/* ───────── Footer ───────── */}
      <footer className="border-t border-ink-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-6 px-4 py-10 sm:px-6">
          <div className="max-w-md">
            <Wordmark width={96} />
            <p className="mt-3 text-sm text-ink-500">{tc(lang, "l.disclaimer")}</p>
          </div>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold">
            <li><Link href="/urgence" className="text-danger-600 hover:underline">{tc(lang, "l.urgence")}</Link></li>
            <li><Link href="/connexion" className="hover:underline">{tc(lang, "l.login")}</Link></li>
            <li>
              {WHATSAPP ? (
                <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:underline">{tc(lang, "l.wa")}</a>
              ) : (
                <span className="text-ink-500">{tc(lang, "l.wa")} · {tc(lang, "l.soon")}</span>
              )}
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
