"use client";

import { useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { th, type HKey } from "@/i18n/copyHub";
import { addDays, BENEFITS, DEMO_ACTIVITIES, DEMO_NEWS, iso, RULES, type ActType, type BenefitCat, type NewsTag, type RuleTab } from "@/lib/demo";
import type { HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { card, DemoBadge, DemoBanner, FilterChips, LOCALE, PageTitle } from "@/components/shared";

type SetHub = (p: Partial<HubState>) => void;
interface P { lang: Lang; hub: HubState; setHub: SetHub; today: Date }

/* ───────── Benefits ───────── */
const BEN_ICON: Record<BenefitCat, IconId> = { food: "heart", housing: "home", transport: "path", money: "star", health: "plus", culture: "flag", study: "cap" };

export function BenefitsView({ lang, hub, setHub }: P) {
  const [cat, setCat] = useState<"all" | "favs" | BenefitCat>("all");
  const list = BENEFITS.filter((b) => (cat === "all" ? true : cat === "favs" ? hub.favs.includes(b.id) : b.cat === cat));
  const cats: BenefitCat[] = ["food", "housing", "transport", "money", "health", "culture", "study"];

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "bn.title")} sub={th(lang, "bn.sub")} />
      <section className={card}>
        <FilterChips
          label={th(lang, "bn.title")} value={cat} onChange={setCat}
          options={[{ id: "all", label: th(lang, "bn.all") }, { id: "favs", label: `${th(lang, "bn.favs")} (${hub.favs.length})` }, ...cats.map((c) => ({ id: c, label: th(lang, `bn.${c}` as HKey) }))]}
        />
      </section>
      {list.length === 0 && <p className={`${card} text-ink-500`}>{th(lang, "al.empty")}</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((b) => {
          const fav = hub.favs.includes(b.id);
          return (
            <li key={b.id} className="rounded-[28px] bg-white p-5 shadow-e2" data-card>
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-full bg-sun-500 text-ink-900"><Icon name={BEN_ICON[b.cat]} size={22} /></span>
                <button
                  type="button" aria-pressed={fav}
                  aria-label={`${fav ? th(lang, "bn.unfav") : th(lang, "bn.fav")} : ${b.title[lang]}`}
                  onClick={() => setHub({ favs: fav ? hub.favs.filter((x) => x !== b.id) : [...hub.favs, b.id] })}
                  className={`grid size-11 place-items-center rounded-full ${fav ? "bg-sun-100 text-ink-900" : "text-ink-500 hover:bg-ink-50"}`}
                >
                  <Icon name="star" size={22} className={fav ? "fill-sun-500" : ""} />
                </button>
              </div>
              <p className="mt-2 text-xs font-bold uppercase tracking-wide text-ink-500">{th(lang, `bn.${b.cat}` as HKey)}</p>
              <h2 className="font-display text-xl font-semibold leading-tight">{b.title[lang]}</h2>
              <p className="mt-1 text-ink-700">{b.text[lang]}</p>
              <details className="group mt-2">
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-brand-700 [&::-webkit-details-marker]:hidden">
                  {th(lang, "bn.how")}<Icon name="chev" size={16} className="transition-transform group-open:rotate-180" />
                </summary>
                <p>{b.how[lang]}</p>
                <p className="mt-2 text-sm text-ink-500">{th(lang, "bn.verify")}</p>
              </details>
            </li>
          );
        })}
      </ul>
      <section className="rounded-[28px] border border-dashed border-ink-300 p-5">
        <h2 className="font-display text-lg font-semibold">{th(lang, "bn.partnersTitle")}</h2>
        <p className="mt-1 text-ink-700">{th(lang, "bn.partnersText")}</p>
      </section>
    </div>
  );
}

/* ───────── What's new ───────── */
export function NewsView({ lang, hub, setHub, today }: P) {
  const [tag, setTag] = useState<"all" | NewsTag>("all");
  const items = hub.showDemo ? DEMO_NEWS.filter((n) => tag === "all" || n.tag === tag) : [];
  const fmt = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long" });
  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "nw.title")} sub={th(lang, "nw.sub")} />
      <DemoBanner lang={lang} show={hub.showDemo} onToggle={() => setHub({ showDemo: !hub.showDemo })} />
      <section className={card}>
        <FilterChips label={th(lang, "nw.title")} value={tag} onChange={setTag}
          options={[{ id: "all", label: th(lang, "nw.all") }, { id: "update", label: th(lang, "nw.update") }, { id: "opportunity", label: th(lang, "nw.opportunity") }, { id: "info", label: th(lang, "nw.info") }]} />
      </section>
      {items.length === 0 && <p className={`${card} text-ink-500`}>{th(lang, "al.empty")}</p>}
      <ul className="space-y-3">
        {items.map((n) => (
          <li key={n.id} className="rounded-[28px] bg-white p-5 shadow-e2" data-card>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 font-bold ${n.tag === "opportunity" ? "bg-sun-500 text-ink-900" : "bg-brand-100 text-brand-700"}`}>{th(lang, `nw.${n.tag}` as HKey)}</span>
              {n.ago <= 3 && <span className="rounded-full bg-brand-500 px-2.5 py-0.5 text-xs font-bold text-white">{th(lang, "nw.new")}</span>}
              <span className="text-ink-500">{fmt.format(addDays(today, -n.ago))}</span>
              <DemoBadge lang={lang} />
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold leading-tight">{n.title[lang]}</h2>
            <p className="mt-1 text-ink-700">{n.text[lang]}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────── Outings & activities ───────── */
const ACT_ICON: Record<ActType, IconId> = { culture: "star", sport: "path", leisure: "map", volunteer: "heart" };

export function ActivitiesView({ lang, hub, setHub, today }: P) {
  const [type, setType] = useState<"all" | ActType>("all");
  const items = hub.showDemo ? DEMO_ACTIVITIES.filter((a) => type === "all" || a.type === type) : [];
  const fmt = new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long" });

  const toggle = (a: (typeof DEMO_ACTIVITIES)[number], joined: boolean) => {
    const evId = `join-${a.id}`;
    if (joined) {
      setHub({ joined: hub.joined.filter((x) => x !== a.id), events: hub.events.filter((e) => e.id !== evId) });
    } else {
      setHub({
        joined: [...hub.joined, a.id],
        events: [...hub.events, { id: evId, date: iso(addDays(today, a.day)), time: a.time, type: a.type === "sport" ? "sport" : "culture", title: a.title[lang] }],
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "ac.title")} sub={th(lang, "ac.sub")} />
      <DemoBanner lang={lang} show={hub.showDemo} onToggle={() => setHub({ showDemo: !hub.showDemo })} />
      <section className={`${card} space-y-3`}>
        <FilterChips label={th(lang, "ac.title")} value={type} onChange={setType}
          options={[{ id: "all", label: th(lang, "ac.all") }, { id: "culture", label: th(lang, "ac.culture") }, { id: "sport", label: th(lang, "ac.sport") }, { id: "leisure", label: th(lang, "ac.leisure") }, { id: "volunteer", label: th(lang, "ac.volunteer") }]} />
        <p className="text-sm font-semibold text-brand-700">{th(lang, "ac.withRafiq")}</p>
      </section>
      {items.length === 0 && <p className={`${card} text-ink-500`}>{th(lang, "al.empty")}</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((a) => {
          const joined = hub.joined.includes(a.id);
          return (
            <li key={a.id} className="rounded-[28px] bg-white p-5 shadow-e2" data-card>
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-full bg-brand-100 text-brand-700"><Icon name={ACT_ICON[a.type]} size={22} /></span>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold">{th(lang, `ac.${a.type}` as HKey)}</span>
                  <span className="rounded-full bg-success-100 px-2.5 py-0.5 text-xs font-bold text-success-600">{th(lang, "ac.free")}</span>
                  <DemoBadge lang={lang} />
                </div>
              </div>
              <h2 className="mt-3 font-display text-xl font-semibold leading-tight">{a.title[lang]}</h2>
              <p className="mt-1 text-ink-700">{a.text[lang]}</p>
              <p className="mt-2 text-sm text-ink-500"><span className="capitalize">{fmt.format(addDays(today, a.day))}</span> · {a.time} · {a.place[lang]}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {joined ? (
                  <>
                    <span className="inline-flex min-h-12 items-center gap-2 rounded-full bg-success-100 px-5 font-semibold text-success-600"><Icon name="check" size={18} />{th(lang, "ac.joined")}</span>
                    <button type="button" className={btnGhost} onClick={() => toggle(a, true)}>{th(lang, "ac.leave")}</button>
                    <span className="w-full text-sm text-ink-500" role="status">{th(lang, "ac.joinedNote")}</span>
                  </>
                ) : (
                  <button type="button" className={btnPrimary} onClick={() => toggle(a, false)}>{th(lang, "ac.join")}</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────── University rules ───────── */
export function RulesView({ lang, openSafe }: { lang: Lang; openSafe: () => void }) {
  const [tab, setTab] = useState<RuleTab>("rights");
  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "ru.title")} sub={th(lang, "ru.sub")} />
      <p role="note" className="rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm">{th(lang, "ru.official")}</p>
      <section className={card}>
        <FilterChips label={th(lang, "ru.title")} value={tab} onChange={setTab}
          options={[{ id: "rights", label: th(lang, "ru.rights") }, { id: "duties", label: th(lang, "ru.duties") }, { id: "procedures", label: th(lang, "ru.procedures") }]} />
        <div className="mt-3 divide-y divide-ink-100">
          {RULES.filter((r) => r.tab === tab).map((r) => (
            <details key={r.id} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {r.title[lang]}
                <Icon name="chev" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-3 text-ink-700">{r.text[lang]}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="rounded-[28px] border border-calm-line bg-calm-bg p-5">
        <p className="font-semibold">{th(lang, "ru.safe")}</p>
        <button type="button" className={`${btnSecondary} mt-3`} onClick={openSafe}><Icon name="shield" size={18} />{th(lang, "ru.safeBtn")}</button>
      </section>
    </div>
  );
}
