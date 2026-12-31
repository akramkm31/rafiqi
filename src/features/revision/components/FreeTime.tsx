"use client";

import { useState } from "react";
import { LOCALE } from "@/components/shared";
import { btnGhost, btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { card, Field } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { hasPart, merged, minutesIn, momentError, PART_NAMES, PARTS, togglePart, weekRanges, withDay, type Part, type Range } from "../freetime";
import { hours, ltr } from "../names";
import { DAY_END, toTime, type Slot } from "../planning";
import type { Revision } from "../state";
import { K, T } from "../texts";
import { fill } from "./TutorParts";

const WEEK = [0, 1, 2, 3, 4, 5, 6];
export const dayName = (lang: Lang, day: number, weekday: "long" | "short" | "narrow" = "long") => new Intl.DateTimeFormat(LOCALE[lang], { weekday }).format(new Date(2024, 0, 7 + day));

/** The sun rises, stands, goes down, then the moon: read at a glance, in any language. */
export function PartIcon({ part, size = 22 }: { part: Part; size?: number }) {
  const rays = "M12 2.5v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4M2.5 13.5h2M19.5 13.5h2";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="shrink-0">
      {part === "evening" ? <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" fill="currentColor" />
        : part === "morning" ? <><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" /></>
          : <><path d="M7.5 17a4.5 4.5 0 0 1 9 0" fill="currentColor" /><path d={rays} transform="translate(0 2)" /><path d={part === "early" ? "M3 17h18" : "M3 17h18M7 20.5h10"} /></>}
    </svg>
  );
}

/** Hours of the day in 24 h, midnight and noon said in words: "12 pm" is never a guess. */
export function TimeSelect({ lang, value, from = 6 * 60, to = 24 * 60, step = 30, onChange }: { lang: Lang; value: number; from?: number; to?: number; step?: number; onChange: (n: number) => void }) {
  const list = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  if (!list.includes(value)) { list.push(value); list.sort((a, b) => a - b); }
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputBase}>
      {list.map((n) => <option key={n} value={n}>{n === 1440 ? `00:00 (${K.midnight[lang]})` : n === 720 ? `12:00 (${K.noon[lang]})` : toTime(n)}</option>)}
    </select>
  );
}

/** The student's usual week, tapped rather than typed: a cell, a whole day, or a whole row. */
export function FreeTime({ lang, r, save, open, onOpen }: { lang: Lang; /** With the usual week in place of an empty one. */ r: Revision; save: (p: Partial<Revision>) => void; open: boolean; onOpen: (open: boolean) => void }) {
  const week = WEEK.map((d) => weekRanges(r.slots, d));
  const total = week.reduce((n, x) => n + minutesIn(x), 0);
  const put = (f: (ranges: Range[], day: number) => Range[]) => save({ ownWeek: true, slots: WEEK.reduce<Slot[]>((s, d) => withDay(s, d, f(week[d], d)), r.slots) });
  const all = (ranges: Range[], on: boolean) => PART_NAMES.reduce((x, p) => (hasPart(x, p) === on ? x : togglePart(x, p)), ranges);
  const presets: [keyof typeof K.presets, (x: Range[], d: number) => Range[]][] = [
    ["evenings", (x) => merged([...x, PARTS.evening])],
    ["weekend", (x, d) => (d >= 5 ? merged([...x, PARTS.morning, PARTS.afternoon, PARTS.evening]) : x)],
    ["all", (x) => merged([...x, PARTS.morning, PARTS.afternoon, PARTS.evening])],
    ["none", () => []],
  ];
  /** Hours outside the four parts, or half of one: shown so that they can be taken away. */
  const exact = week.flatMap((x, day) => x.filter(([a, b]) => !PART_NAMES.some((p) => a <= PARTS[p][0] && b >= PARTS[p][1]) || PART_NAMES.every((p) => a !== PARTS[p][0]) || PART_NAMES.every((p) => b !== PARTS[p][1])).map((range) => ({ day, range })));

  return (
    <details open={open} onToggle={(e) => onOpen(e.currentTarget.open)} className={card}>
      <summary className="min-h-11 cursor-pointer py-1"><h2 className="inline text-xl">{K.myHours[lang]}</h2> <span className="text-sm text-ink-500">{K.optional[lang]}</span></summary>
      <p className="mt-2 max-w-prose text-ink-700">{K.freeText[lang]}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {presets.map(([k, f]) => <button key={k} type="button" onClick={() => put(f)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${k === "none" ? "text-ink-500 hover:underline" : "bg-brand-50 text-brand-700 hover:bg-brand-100"}`}>{K.presets[k][lang]}</button>)}
        {r.ownWeek && <button type="button" onClick={() => save({ ownWeek: undefined, slots: [] })} className="min-h-11 rounded-full px-4 text-sm font-semibold text-ink-500 hover:underline">{K.usualWeek[lang]}</button>}
      </div>

      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5">
        <thead>
          <tr>
            <td className="w-11 sm:w-32" />
            {WEEK.map((d) => {
              const on = PART_NAMES.slice(1).every((p) => hasPart(week[d], p));
              return <th key={d} scope="col" className="p-0"><button type="button" aria-pressed={on} aria-label={dayName(lang, d)} onClick={() => put((x, k) => (k !== d ? x : on ? all(x, false) : merged([...x, PARTS.morning, PARTS.afternoon, PARTS.evening])))} className="min-h-11 w-full rounded-xl text-[11px] font-bold hover:bg-brand-50 sm:text-sm">{lang === "ar" ? <><span className="sm:hidden">{dayName(lang, d).replace(/^ال/, "")}</span><span className="max-sm:hidden">{dayName(lang, d)}</span></> : dayName(lang, d, "short")}</button></th>;
            })}
          </tr>
        </thead>
        <tbody>
          {PART_NAMES.map((p) => {
            const row = week.every((x) => hasPart(x, p));
            return (
              <tr key={p}>
                <th scope="row" className="p-0">
                  <button type="button" aria-pressed={row} onClick={() => put((x) => (hasPart(x, p) === row ? togglePart(x, p) : x))} className="flex min-h-12 w-full flex-col items-center justify-center rounded-xl text-start hover:bg-brand-50 sm:flex-row sm:justify-start sm:gap-2 sm:px-2">
                    <span className={p === "evening" ? "text-brand-700" : "text-sun-600"}><PartIcon part={p} /></span>
                    <span className="max-sm:sr-only"><span className="block text-sm font-bold">{K.parts[p][lang]}</span><span className="block text-xs font-normal text-ink-500"><bdi dir="ltr">{PARTS[p][0] / 60}–{PARTS[p][1] / 60} h</bdi></span></span>
                  </button>
                </th>
                {WEEK.map((d) => {
                  const on = hasPart(week[d], p);
                  return (
                    <td key={d} className="p-0">
                      <button type="button" aria-pressed={on} aria-label={`${dayName(lang, d)}, ${K.parts[p][lang]}, ${toTime(PARTS[p][0])} – ${toTime(PARTS[p][1])}`} onClick={() => put((x, k) => (k === d ? togglePart(x, p) : x))}
                        className={`grid min-h-12 w-full place-items-center rounded-xl border-2 transition-transform active:scale-90 motion-reduce:transition-none ${on ? (p === "evening" ? "border-brand-700 bg-brand-700 text-sun-500" : "border-sun-500 bg-sun-500 text-night-900") : "border-ink-100 bg-ink-50 hover:border-brand-200"}`}>
                        {on && <PartIcon part={p} size={20} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      <p aria-live="polite" className="mt-3 font-display text-xl text-brand-700">{fill(K.perWeek[lang], { h: hours(total) })}</p>
      {exact.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {exact.map(({ day, range }) => (
            <li key={`${day}-${range[0]}`} className="flex items-center rounded-full bg-sun-100 ps-4 text-sm font-semibold">{dayName(lang, day)} {ltr(`${toTime(range[0])} – ${toTime(range[1])}`)}
              <button type="button" aria-label={`${T.move[lang]} : ${dayName(lang, day)} ${toTime(range[0])}`} title={K.presets.none[lang]} onClick={() => put((x, d) => (d === day ? x.filter(([a]) => a !== range[0]) : x))} className="grid size-11 place-items-center rounded-full"><Icon name="x" size={16} /></button></li>
          ))}
        </ul>
      )}
      <Exact lang={lang} length={r.length} onAdd={(days, range) => put((x, d) => (days.includes(d) ? merged([...x, range]) : x))} />

      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-ink-100 pt-4 sm:max-w-md">
        <Field label={T.length[lang]}><select value={r.length} onChange={(e) => { const length = Number(e.target.value); save({ length, perDay: Math.max(r.perDay, length) }); }} className={inputBase}>{[25, 45, 60, 90].map((n) => <option key={n} value={n}>{fill(T.minutes[lang], { n })}</option>)}</select></Field>
        <Field label={T.perDay[lang]}><select value={r.perDay} onChange={(e) => save({ perDay: Number(e.target.value) })} className={inputBase}>{[60, 90, 120, 180, 240, 300, 360, 480].filter((n) => n >= r.length || n === r.perDay).map((n) => <option key={n} value={n}>{hours(n)}</option>)}</select></Field>
      </div>
    </details>
  );
}

function Exact({ lang, length, onAdd }: { lang: Lang; length: number; onAdd: (days: number[], range: Range) => void }) {
  const [days, setDays] = useState<number[]>([]);
  const [from, setFrom] = useState(17 * 60);
  const [to, setTo] = useState(20 * 60);
  const wrong = momentError([from, to], length);
  return (
    <details className="mt-1">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-700">{K.precise[lang]}</summary>
      <form className="mt-1 space-y-3 rounded-2xl bg-ink-50 p-4" onSubmit={(e) => { e.preventDefault(); if (wrong || !days.length) return; onAdd(days, [from, to]); setDays([]); }}>
        <div role="group" aria-label={T.days[lang]} className="flex flex-wrap gap-1.5">
          {WEEK.map((d) => <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} className={`min-h-11 rounded-full border px-3.5 text-sm font-semibold ${days.includes(d) ? "border-brand-500 bg-brand-500 text-white" : "border-ink-300 bg-white"}`}>{dayName(lang, d)}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label={T.from[lang]}><TimeSelect lang={lang} value={from} to={23 * 60} onChange={setFrom} /></Field>
          <Field label={T.to[lang]}><TimeSelect lang={lang} value={to} onChange={setTo} /></Field>
        </div>
        {wrong ? <p role="alert" className="text-sm font-semibold text-danger-600">{fill(K.momentErrors[wrong][lang], { n: length })}</p>
          : to > DAY_END && <p className="text-sm text-ink-700">{K.untilNight[lang]}</p>}
        <button type="submit" disabled={!!wrong || !days.length} className={btnSecondary}><Icon name="plus" size={18} />{T.add[lang]}</button>
      </form>
    </details>
  );
}

/** The free time of one date, changed there without touching the usual week. */
export function DayFree({ lang, date, r, save }: { lang: Lang; date: string; r: Revision; save: (p: Partial<Revision>) => void }) {
  const [y, m, d] = date.split("-").map(Number);
  const own = r.days[date];
  const ranges = own ?? weekRanges(r.slots, new Date(y, m - 1, d).getDay());
  return (
    <div>
      <h4 className="text-sm font-semibold">{K.freeThatDay[lang]}</h4>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {PART_NAMES.map((p) => {
          const on = hasPart(ranges, p);
          return <button key={p} type="button" aria-pressed={on} onClick={() => save({ days: { ...r.days, [date]: togglePart(ranges, p) } })} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 text-xs font-semibold ${on ? (p === "evening" ? "border-brand-700 bg-brand-700 text-white" : "border-sun-500 bg-sun-500") : "border-ink-100 text-ink-500 hover:border-brand-200"}`}><PartIcon part={p} size={18} />{K.parts[p][lang]}</button>;
        })}
      </div>
      {own && <button type="button" className={`${btnGhost} -ms-3`} onClick={() => save({ days: Object.fromEntries(Object.entries(r.days).filter(([k]) => k !== date)) })}>{K.asWeek[lang]}</button>}
    </div>
  );
}
