"use client";

import Image from "next/image";
import { useState } from "react";
import { btnGhost, btnPrimary } from "@/components/ui";
import { Icon, type IconId } from "@/components/ui/Icon";
import type { Lang } from "@/lib/types";
import { BOOST_KINDS, boostAt, boostWhenStuck, type Boost, type BoostKind } from "../motivation";
import { K, N } from "../texts";

/** The look of /revision: a night of work, a flash of lightning. The colours are in globals.css, under ".nuit". */
export const Bolt = ({ size = 20, className = "" }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 text-sun-500 ${className}`}><path fill="currentColor" d="M14.6 1.5 4 13.6h6.3L8.6 22.5 20 9.8h-6.8z" /></svg>
);

/** The desk at night behind a text, fading into the dark on the side of the text. */
export function Night({ children, className = "", priority = false }: { children: React.ReactNode; className?: string; priority?: boolean }) {
  return (
    <div className={`on-night relative isolate overflow-hidden bg-night-900 text-white ${className}`}>
      <div aria-hidden="true" className="night-scene absolute inset-y-0 end-0 -z-10 w-full opacity-40 sm:w-3/5 sm:opacity-100 lg:end-[14%] lg:w-1/2">
        <Image src="/home/revision-night.webp" alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" priority={priority} className="object-cover object-[50%_35%]" />
      </div>
      {children}
    </div>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return <p className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/25 bg-night-900/60 px-4 text-sm"><Bolt size={16} />{children}</p>;
}

/** Shown on the first visit only: what the assistant is for. The conversation starts right below. */
export function Hero({ lang }: { lang: Lang }) {
  return (
    <Night priority>
      <div className="mx-auto max-w-6xl px-4 py-7 sm:py-9">
        <Tag>{N.tag[lang]}</Tag>
        <h1 className="mt-3 text-3xl leading-[1.12] sm:text-4xl">{N.line1[lang]} <span className="text-sun-500 sm:block">{N.line2[lang]}</span></h1>
      </div>
    </Night>
  );
}

export type Tab = "chat" | "agenda" | "exams" | "courses" | "progress";
const TABS: [Tab, IconId][] = [["chat", "chat"], ["agenda", "clock"], ["exams", "cap"], ["courses", "doc"], ["progress", "star"]];

/** Every space, open at any time. `marks`: how many things wait for the student in one of them. */
export function Tabs({ lang, tab, next, marks, onGo }: { lang: Lang; tab: Tab; next?: { name: string; when: string }; marks: Partial<Record<Tab, number>>; onGo: (t: Tab) => void }) {
  return (
    <div className="hide-typing on-night sticky top-0 z-20 bg-night-900 text-white shadow-e2">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-1 sm:px-4">
        <nav aria-label={K.tabs[lang]} className="min-w-0 flex-1">
          <ul className="grid grid-cols-5 lg:flex lg:gap-1">
            {TABS.map(([t, icon]) => {
              const here = t === tab, n = marks[t];
              return (
                <li key={t} className="min-w-0">
                  <button type="button" aria-current={here ? "page" : undefined} onClick={() => onGo(t)}
                    className={`flex min-h-13 w-full flex-col items-center justify-center gap-0.5 border-b-4 px-1 pt-1 text-xs max-sm:px-0 max-[359px]:text-[11px] sm:min-h-15 font-semibold lg:flex-row lg:gap-2 lg:px-4 lg:text-base ${here ? "border-sun-500 text-white" : "border-transparent text-brand-100 hover:text-white"}`}>
                    <span className="relative"><Icon name={icon} size={21} className={here ? "text-sun-500" : ""} />{!!n && <span className="absolute -end-2.5 -top-1.5 grid lg:-start-2 lg:end-auto h-4 min-w-4 place-items-center rounded-full bg-sun-500 px-1 text-[11px] font-bold text-night-900"><span aria-hidden="true">{n}</span></span>}</span>
                    <span className="max-w-full truncate">{K.tab[t][lang]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        {next && <p className="hidden shrink-0 text-end text-sm lg:block"><span className="text-brand-100">{N.nextExam[lang]} · <bdi>{next.name}</bdi></span><span className="block font-bold text-sun-500">{next.when}</span></p>}
      </div>
    </div>
  );
}

/* ───────── Words to keep going ───────── */

function Words({ lang, boost }: { lang: Lang; boost: Boost }) {
  return (
    <figure>
      <blockquote>
        {boost.verse && <p lang="ar" dir="rtl" className="font-quran text-2xl leading-loose">{boost.verse}</p>}
        {boost.text[lang] && <p className={boost.verse ? "mt-1 text-sm text-ink-700" : "text-lg leading-relaxed font-semibold"}>{boost.text[lang]}</p>}
      </blockquote>
      <figcaption className="mt-2 text-sm text-ink-500">{boost.source[lang]}</figcaption>
    </figure>
  );
}

const dayOf = (now: Date) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
export interface BoostChoice { kind?: BoostKind; mine?: string }
const MAX_MINE = 160;

/** A verse, an example from science, a quote, or the student's own words. What they write stays on their device. */
export function BoostCard({ lang, now, value, onChange }: { lang: Lang; now: Date; value: BoostChoice; onChange: (v: BoostChoice) => void }) {
  const [turn, setTurn] = useState(0);
  const [text, setText] = useState<string>();
  const day = dayOf(now);
  const own = value.kind === "mine";
  const writing = own && (text !== undefined || !value.mine);
  return (
    <section aria-labelledby="rv-boost" className="rounded-3xl border border-ink-100 border-t-4 border-t-sun-500 bg-white p-5 shadow-e2">
      <h2 id="rv-boost" className="flex items-center gap-2 text-base"><Bolt size={18} className="text-sun-600" />{N.boost[lang]}</h2>
      <div aria-live="polite" className="mt-3">
        {!own && <Words lang={lang} boost={boostAt(turn, day, value.kind)} />}
        {own && !writing && <p dir="auto" className="text-lg leading-relaxed font-semibold break-words">{value.mine}</p>}
      </div>
      {writing && (
        <form onSubmit={(e) => { e.preventDefault(); const mine = (text ?? "").trim(); if (!mine) return; onChange({ kind: "mine", mine }); setText(undefined); }}>
          <label className="text-sm font-semibold">{N.write[lang]}
            <textarea rows={3} maxLength={MAX_MINE} dir="auto" value={text ?? ""} placeholder={N.example[lang]} onChange={(e) => setText(e.target.value)} className="mt-1 w-full rounded-2xl border border-ink-300 p-3 text-base font-normal placeholder:text-ink-500 focus:border-brand-500" />
          </label>
          <button type="submit" disabled={!(text ?? "").trim()} className={`${btnPrimary} mt-1 min-h-11 px-5 text-sm`}>{N.keep[lang]}</button>
        </form>
      )}
      {!writing && <button type="button" className={`${btnGhost} -ms-3 mt-1`} onClick={() => (own ? setText(value.mine) : setTurn(turn + 1))}>{(own ? N.change : N.another)[lang]}</button>}
      <div role="group" aria-label={N.kinds[lang]} className="mt-2 flex flex-wrap gap-1.5 border-t border-ink-100 pt-3">
        {BOOST_KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={value.kind === k} onClick={() => { setTurn(0); setText(undefined); onChange({ ...value, kind: value.kind === k ? undefined : k }); }}
            className={`min-h-11 rounded-full px-3.5 text-sm font-semibold ${value.kind === k ? "bg-brand-500 text-white" : "bg-ink-50 text-ink-700 hover:bg-ink-100"}`}>{N.kind[k][lang]}</button>
        ))}
      </div>
    </section>
  );
}

/** After a missed evaluation: a few words, and nothing to do. The student's own come first. */
export function BoostStuck({ lang, n, mine }: { lang: Lang; n: number; mine?: string }) {
  return (
    <div className="rounded-2xl border-s-4 border-sun-500 bg-sun-50 px-5 py-4">
      {mine && n % 2 === 1 ? <p dir="auto" className="text-lg font-semibold break-words">{mine}</p> : <Words lang={lang} boost={boostWhenStuck(n)} />}
    </div>
  );
}
