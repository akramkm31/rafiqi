"use client";

import { useMemo, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { sessionEvents } from "@/features/revision/state";
import { th, type HKey } from "@/i18n/copyHub";
import { addDays, buildDemoEvents, iso, parseISO, pick, type CalEvent, type EventType } from "@/lib/demo";
import { PAGE } from "@/features/hub/registry";
import type { HubEvent, HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { card, DemoBadge, DemoBanner, LOCALE, PageTitle } from "@/components/shared";

export const TYPE_META: Record<EventType, { icon: IconId; chip: string; label: HKey }> = {
  class: { icon: "cap", chip: "bg-brand-500 text-white", label: "t.class" },
  exam: { icon: "doc", chip: "bg-danger-600 text-white", label: "t.exam" },
  deadline: { icon: "clock", chip: "bg-sun-500 text-ink-900", label: "t.deadline" },
  sport: { icon: "path", chip: "bg-success-600 text-white", label: "t.sport" },
  culture: { icon: "star", chip: "bg-calm-accent text-white", label: "t.culture" },
  academic: { icon: "people", chip: "bg-ink-700 text-white", label: "t.academic" },
  revision: { icon: "cap", chip: "bg-brand-700 text-white", label: "t.revision" },
};
const TYPES = Object.keys(TYPE_META) as EventType[];
/** A revision session is planned in "Mes révisions", not typed in here. */
const OWN_TYPES = TYPES.filter((t): t is HubEvent["type"] => t !== "revision");

export function CalendarView({ lang, hub, setHub, today }: { lang: Lang; hub: HubState; setHub: (p: Partial<HubState>) => void; today: Date }) {
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState(iso(today));
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<{ title: string; date: string; time: string; type: HubEvent["type"] }>({ title: "", date: iso(today), time: "", type: "exam" });

  const locale = LOCALE[lang];
  const events: (CalEvent & { mine?: boolean })[] = useMemo(() => {
    const mine = hub.events.map((e) => ({ ...e, mine: true }));
    return [...(hub.showDemo ? buildDemoEvents(today) : []), ...mine, ...sessionEvents(hub)];
  }, [hub, today]);

  const byDate = useMemo(() => {
    const m = new Map<string, typeof events>();
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    for (const list of m.values()) list.sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
    return m;
  }, [events]);

  // Algeria's academic week runs Sunday–Thursday: the grid starts on Sunday.
  const first = new Date(cursor.y, cursor.m, 1);
  const gridStart = addDays(first, -first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 7 + i)));
  const monthTitle = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(first);
  const fmtDay = (d: Date) => new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(d);

  const move = (delta: number) => setCursor((c) => { const d = new Date(c.y, c.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const goToday = () => { setCursor({ y: today.getFullYear(), m: today.getMonth() }); setSelected(iso(today)); };

  const dayEvents = byDate.get(selected) ?? [];
  const week = useMemo(() => {
    const list: (CalEvent & { mine?: boolean })[] = [];
    for (let i = 0; i < 7; i++) list.push(...(byDate.get(iso(addDays(today, i))) ?? []));
    return list;
  }, [byDate, today]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date) return;
    const ev: HubEvent = { id: `u${Date.now()}`, date: form.date, time: form.time || undefined, type: form.type, title: form.title.trim() };
    setHub({ events: [...hub.events, ev] });
    setSelected(form.date);
    setCursor({ y: parseISO(form.date).getFullYear(), m: parseISO(form.date).getMonth() });
    setForm({ ...form, title: "", time: "" });
    setAdding(false);
  };

  const EventRow = ({ e, withDate }: { e: CalEvent & { mine?: boolean }; withDate?: boolean }) => {
    const meta = TYPE_META[e.type];
    return (
      <li className="flex items-start gap-3 py-2.5">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${meta.chip}`}><Icon name={meta.icon} size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{pick(e.title, lang)}</p>
          <p className="text-sm text-ink-500">
            {th(lang, meta.label)}{e.time ? ` · ${e.time}` : ""}{withDate ? ` · ${fmtDay(parseISO(e.date))}` : ""}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {e.demo && <DemoBadge lang={lang} />}
            {e.type === "revision" && <a href="#revisions" className={`${btnGhost} min-h-11 text-xs`}>{PAGE.revisions.title[lang]}</a>}
            {e.mine && (
              <>
                <span className="text-xs font-semibold text-brand-700">{th(lang, "cal.mine")}</span>
                <button type="button" className={`${btnGhost} min-h-11 text-xs`} onClick={() => setHub({ events: hub.events.filter((x) => x.id !== e.id) })}>
                  {th(lang, "cal.delete")}
                </button>
              </>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "cal.title")} sub={th(lang, "cal.sub")} />
      <DemoBanner lang={lang} show={hub.showDemo} onToggle={() => setHub({ showDemo: !hub.showDemo })} />

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <section className={card} aria-label={th(lang, "cal.grid")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold capitalize" aria-live="polite">{monthTitle}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(-1)} aria-label={th(lang, "cal.prev")} className="grid size-11 place-items-center rounded-full hover:bg-ink-50"><Icon name="back" size={20} /></button>
              <button type="button" onClick={goToday} className={btnGhost}>{th(lang, "cal.today")}</button>
              <button type="button" onClick={() => move(1)} aria-label={th(lang, "cal.next")} className="grid size-11 place-items-center rounded-full hover:bg-ink-50"><Icon name="send" size={20} /></button>
            </div>
          </div>

          <div role="grid" aria-label={monthTitle} className="mt-3">
            <div role="row" className="grid grid-cols-7 text-center text-xs font-bold uppercase text-ink-500">
              {weekdays.map((w, i) => <div key={i} role="columnheader" className="py-1">{w}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((d) => {
                const key = iso(d);
                const list = byDate.get(key) ?? [];
                const inMonth = d.getMonth() === cursor.m;
                const isToday = key === iso(today);
                const isSel = key === selected;
                return (
                  <button
                    key={key} type="button" role="gridcell" aria-selected={isSel}
                    aria-label={`${fmtDay(d)}${list.length ? `, ${th(lang, "cal.count", { n: list.length })}` : ""}`}
                    onClick={() => { setSelected(key); setForm((f) => ({ ...f, date: key })); }}
                    className={`flex aspect-square min-h-11 flex-col items-center justify-start gap-0.5 rounded-xl p-1 text-sm font-semibold ${
                      isSel ? "bg-brand-500 text-white" : isToday ? "bg-brand-100 text-brand-700 ring-2 ring-brand-500" : inMonth ? "hover:bg-ink-50" : "text-ink-300 hover:bg-ink-50"
                    }`}
                  >
                    <span>{d.getDate()}</span>
                    <span className="flex gap-0.5" aria-hidden="true">
                      {[...new Set(list.map((e) => e.type))].slice(0, 3).map((t) => (
                        <span key={t} className={`size-1.5 rounded-full ${isSel ? "bg-white" : TYPE_META[t].chip.split(" ")[0]}`} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4" aria-label={th(lang, "cal.legend")}>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
              {TYPES.map((t) => (
                <li key={t} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${TYPE_META[t].chip.split(" ")[0]}`} />{th(lang, TYPE_META[t].label)}</li>
              ))}
            </ul>
          </div>
        </section>

        <div className="space-y-5">
          <section className={card} aria-live="polite">
            <h2 className="font-display text-lg font-semibold capitalize">{th(lang, "cal.on", { date: fmtDay(parseISO(selected)) })}</h2>
            {dayEvents.length ? <ul className="mt-1 divide-y divide-ink-100">{dayEvents.map((e) => <EventRow key={e.id} e={e} />)}</ul> : <p className="mt-2 text-ink-500">{th(lang, "cal.noEvents")}</p>}
            <button type="button" className={`${btnSecondary} mt-3 w-full`} onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
              <Icon name="plus" size={18} />
              {th(lang, "cal.add")}
            </button>
            {adding && (
              <form onSubmit={save} className="mt-3 space-y-3">
                <div>
                  <label htmlFor="ev-title" className="mb-1 block text-sm font-semibold">{th(lang, "cal.fTitle")}</label>
                  <input id="ev-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputBase} autoFocus />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ev-date" className="mb-1 block text-sm font-semibold">{th(lang, "cal.fDate")}</label>
                    <input id="ev-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputBase} />
                  </div>
                  <div>
                    <label htmlFor="ev-time" className="mb-1 block text-sm font-semibold">{th(lang, "cal.fTime")}</label>
                    <input id="ev-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className={inputBase} />
                  </div>
                </div>
                <div>
                  <label htmlFor="ev-type" className="mb-1 block text-sm font-semibold">{th(lang, "cal.fType")}</label>
                  <select id="ev-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as HubEvent["type"] })} className={`${inputBase} appearance-none`}>
                    {OWN_TYPES.map((t) => <option key={t} value={t}>{th(lang, TYPE_META[t].label)}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className={btnPrimary}>{th(lang, "cal.save")}</button>
                  <button type="button" className={btnGhost} onClick={() => setAdding(false)}>{th(lang, "common.cancel")}</button>
                </div>
              </form>
            )}
          </section>

          <section className={card}>
            <h2 className="font-display text-lg font-semibold">{th(lang, "cal.week")}</h2>
            {week.length ? <ul className="mt-1 divide-y divide-ink-100">{week.map((e) => <EventRow key={e.id} e={e} withDate />)}</ul> : <p className="mt-2 text-ink-500">{th(lang, "cal.weekEmpty")}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

