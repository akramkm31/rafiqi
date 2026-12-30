"use client";

import { useMemo, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnSecondary } from "@/components/ui";
import { buildAlerts, unreadCount, type AlertItem } from "@/features/alerts/alerts";
import { th, type HKey } from "@/i18n/copyHub";
import { parseISO } from "@/lib/demo";
import type { HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { card, DemoBadge, DemoBanner, FilterChips, LOCALE, PageTitle } from "@/components/shared";

const META: Record<AlertItem["type"], { icon: IconId; chip: string; label: HKey }> = {
  announce: { icon: "chat", chip: "bg-brand-500 text-white", label: "al.announce" },
  deadline: { icon: "clock", chip: "bg-sun-500 text-ink-900", label: "al.deadline" },
  exam: { icon: "doc", chip: "bg-danger-600 text-white", label: "al.exam" },
  admin: { icon: "shield", chip: "bg-ink-700 text-white", label: "al.admin" },
  revision: { icon: "cap", chip: "bg-brand-700 text-white", label: "t.revision" },
};

export function whenLabel(a: AlertItem, lang: Lang) {
  if (a.day === 0) return th(lang, "al.today");
  if (a.day === 1) return th(lang, "al.tomorrow");
  return a.day > 0 ? th(lang, "al.in", { n: a.day }) : th(lang, "al.ago", { n: -a.day });
}

function AlertRow({ a, lang, read, onRead }: { a: AlertItem; lang: Lang; read: boolean; onRead: () => void }) {
  const m = META[a.type];
  const date = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long" }).format(parseISO(a.date));
  return (
    <li className={`flex items-start gap-3 rounded-3xl border p-4 ${read ? "border-ink-100 bg-white" : "border-brand-200 bg-brand-50"}`} data-card>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${m.chip}`}><Icon name={m.icon} size={20} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-lg font-semibold leading-snug">{a.title}</h3>
          {!read && <span className="rounded-full bg-sun-500 px-2 py-0.5 text-xs font-bold text-ink-900">{th(lang, "al.new")}</span>}
          {a.demo && <DemoBadge lang={lang} />}
        </div>
        {a.text && <p className="mt-0.5 text-ink-700">{a.text}</p>}
        <p className="mt-1 text-sm font-semibold text-ink-500">{th(lang, m.label)} · {date} · {whenLabel(a, lang)}</p>
        {!read && <button type="button" className={`${btnGhost} -ms-3`} onClick={onRead}>{th(lang, "al.markRead")}</button>}
      </div>
    </li>
  );
}

export function AlertsView({ lang, hub, setHub, today }: { lang: Lang; hub: HubState; setHub: (p: Partial<HubState>) => void; today: Date }) {
  const [type, setType] = useState<"all" | AlertItem["type"]>("all");
  const [only, setOnly] = useState<"all" | "unread">("all");
  const alerts = useMemo(() => buildAlerts(hub, today, lang), [hub, today, lang]);
  const list = alerts.filter((a) => (type === "all" || a.type === type) && (only === "all" || !hub.read.includes(a.id)));
  const markRead = (id: string) => setHub({ read: [...new Set([...hub.read, id])] });

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "al.title")} sub={th(lang, "al.sub")} />
      <DemoBanner lang={lang} show={hub.showDemo} onToggle={() => setHub({ showDemo: !hub.showDemo })} />

      <section className={`${card} space-y-3`}>
        <FilterChips
          label={th(lang, "al.filter")} value={type} onChange={setType}
          options={[{ id: "all", label: th(lang, "al.all") }, { id: "announce", label: th(lang, "al.announce") }, { id: "deadline", label: th(lang, "al.deadline") }, { id: "exam", label: th(lang, "al.exam") }, { id: "revision", label: th(lang, "t.revision") }, { id: "admin", label: th(lang, "al.admin") }]}
        />
        <FilterChips label={th(lang, "al.filter")} value={only} onChange={setOnly} options={[{ id: "all", label: th(lang, "al.all") }, { id: "unread", label: `${th(lang, "al.unread")} (${unreadCount(alerts, hub)})` }]} />
      </section>

      {list.length ? (
        <ul className="space-y-3">{list.map((a) => <AlertRow key={a.id} a={a} lang={lang} read={hub.read.includes(a.id)} onRead={() => markRead(a.id)} />)}</ul>
      ) : (
        <p className={`${card} text-ink-500`}>{th(lang, "al.empty")}</p>
      )}

      <section className="rounded-[28px] border border-brand-200 bg-brand-50 p-5">
        <h2 className="font-display text-lg font-semibold">{th(lang, "al.mineTitle")}</h2>
        <p className="mt-1 text-ink-700">{th(lang, "al.mineText")}</p>
        <a href="#calendar" className={`${btnSecondary} mt-3`}>{th(lang, "al.goCal")}</a>
      </section>
    </div>
  );
}

/** Content of the bell drawer. */
export function NotificationCenter({ lang, hub, setHub, today, onClose }: { lang: Lang; hub: HubState; setHub: (p: Partial<HubState>) => void; today: Date; onClose: () => void }) {
  const alerts = useMemo(() => buildAlerts(hub, today, lang), [hub, today, lang]);
  const n = unreadCount(alerts, hub);
  return (
    <div className="flex min-h-full flex-col p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">{th(lang, "bell.title")}</h2>
          <p className="text-sm text-ink-500" role="status">{th(lang, "bell.unread", { n })}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={th(lang, "common.close")} className="grid size-11 place-items-center rounded-full hover:bg-ink-50"><Icon name="x" size={22} /></button>
      </header>
      {alerts.length === 0 ? (
        <p className="mt-6 text-ink-500">{th(lang, "bell.none")}</p>
      ) : (
        <>
          <button type="button" className={`${btnGhost} mt-2 self-start -ms-3`} onClick={() => setHub({ read: [...new Set([...hub.read, ...alerts.map((a) => a.id)])] })}>
            {th(lang, "bell.markAll")}
          </button>
          <ul className="mt-1 space-y-2">
            {alerts.slice(0, 8).map((a) => {
              const read = hub.read.includes(a.id);
              const m = META[a.type];
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setHub({ read: [...new Set([...hub.read, a.id])] })}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-start ${read ? "border-ink-100" : "border-brand-200 bg-brand-50"}`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${m.chip}`}><Icon name={m.icon} size={18} /></span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{a.title}</span>
                      <span className="block text-sm text-ink-500">{whenLabel(a, lang)}{a.demo ? ` · ${th(lang, "demo.badge")}` : ""}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <a href="#alerts" onClick={onClose} className={`${btnSecondary} mt-auto`}>{th(lang, "bell.seeAll")}</a>
    </div>
  );
}
