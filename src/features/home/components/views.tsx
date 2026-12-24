"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Dots } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { StatusBadge } from "@/features/verification/components/StatusBadge";
import { HomeShortcuts } from "@/features/hub/components/Shortcuts";
import { displayName, type Account } from "@/lib/account";
import { ts } from "@/i18n/copySignup";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { JOURNEY, PHRASES, td, type JourneyStep } from "@/i18n/copyDash";
import { choiceLabel, summarize } from "@/features/assistant/flow";
import { MINE_KEY, readyToErase } from "@/features/companion/withdraw";
import { clearAll, exportAll, type DashState, type HubState } from "@/lib/storage";
import type { FlowState, Lang, Profile } from "@/lib/types";
import { LANGS, t } from "@/i18n/copy";
import { th } from "@/i18n/copyHub";
import { tc } from "@/i18n/copyCare";

export interface ViewProps {
  lang: Lang;
  flow: FlowState;
  dash: DashState;
  setDash: (patch: Partial<DashState>) => void;
  openSafe: () => void;
  hub: HubState;
  setHub: (patch: Partial<HubState>) => void;
  setLang: (l: Lang) => void;
  account?: Account;
  /** Anchor date, fixed at mount so renders stay pure. */
  today: Date;
}

const card = "rounded-2xl border border-ink-100 bg-white p-5 shadow-e2 sm:p-6";

/* ───────────────────────── Journey logic ───────────────────────── */

export const isPrio = (s: JourneyStep, p: Profile) => s.boost.some((b) => p.seeking.includes(b));

/** Steps for this profile: earlier weeks first, and within a week the ones the person asked for first. */
export function stepsFor(p: Profile): JourneyStep[] {
  const foreign = p.origin === "foreign";
  return JOURNEY.filter((s) => !s.foreignOnly || foreign).sort(
    (a, b) => a.week - b.week || Number(isPrio(b, p)) - Number(isPrio(a, p)),
  );
}

const weekLabel = (lang: Lang, w: 1 | 2 | 3) => (w === 3 ? td(lang, "n.week3") : td(lang, "n.week", { n: w }));

function useToggleStep({ dash, setDash }: Pick<ViewProps, "dash" | "setDash">) {
  return {
    mark: (id: string, done: boolean) =>
      setDash({ done: done ? [...new Set([...dash.done, id])] : dash.done.filter((x) => x !== id), skipped: dash.skipped.filter((x) => x !== id) }),
    later: (id: string) => setDash({ skipped: [...new Set([...dash.skipped, id])] }),
  };
}

/* ───────────────────────── HOME ───────────────────────── */

export function HomeView(props: ViewProps) {
  const { lang, flow, dash, openSafe } = props;
  const p = flow.profile;
  const steps = stepsFor(p);
  const left = steps.filter((s) => !dash.done.includes(s.id));
  const next = left.find((s) => !dash.skipped.includes(s.id)) ?? left[0];
  const { mark, later } = useToggleStep(props);
  const cityLabel = summarize(p).find((r) => r.id === "place")?.value?.split(" · ")[0];
  const doneCount = steps.length - left.length;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-6 overflow-hidden rounded-3xl bg-linear-to-br from-[#015a61] to-[#017a76] p-6 text-white shadow-e3 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
            {p.name ? td(lang, "h.hello", { name: p.name }) : td(lang, "h.helloNoName")}
          </h1>
          <p className="mt-2 text-lg text-brand-100">
            {cityLabel ? td(lang, "h.sub", { city: cityLabel }) : td(lang, "h.subNoCity")}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {props.account && props.account.status !== "visitor" && <StatusBadge lang={lang} status={props.account.status} />}
            <span className="text-sm font-semibold text-brand-100">{td(lang, "h.decide")}</span>
          </div>
        </div>
        <a href="#journey" className="flex shrink-0 items-center gap-4 rounded-2xl bg-white/10 p-4 hover:bg-white/15">
          <span
            role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}
            aria-label={td(lang, "h.progress", { done: doneCount, total: steps.length })}
            className="grid size-20 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(#ffb64a ${steps.length ? (doneCount / steps.length) * 360 : 0}deg, rgb(255 255 255 / .25) 0)` }}
          >
            <span className="grid size-16 place-items-center rounded-full bg-[#016a6d] font-display text-xl font-semibold"><bdi dir="ltr">{doneCount}/{steps.length}</bdi></span>
          </span>
          <span className="max-w-32 text-sm font-semibold">{td(lang, "h.progress", { done: doneCount, total: steps.length })}</span>
        </a>
      </header>

      <HomeShortcuts lang={lang} />

      <div className="grid gap-5 lg:grid-cols-12">
        <section aria-labelledby="next-title" className={`${card} lg:col-span-7`}>
          <h2 id="next-title" className="font-display text-xl font-semibold">{td(lang, "n.title")}</h2>
          {next ? (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-full bg-ink-50 px-3 py-1 font-semibold text-ink-700">{weekLabel(lang, next.week)}</span>
                {isPrio(next, p) && <span className="rounded-full bg-sun-500 px-3 py-1 font-semibold text-ink-900">{td(lang, "n.prio")}</span>}
              </div>
              <h3 className="mt-3 font-display text-2xl font-semibold leading-tight">{next.c[lang].title}</h3>
              <p className="mt-1 text-ink-700">{next.c[lang].why}</p>
              <p className="mt-4 text-sm font-bold uppercase tracking-wide text-ink-500">{td(lang, "n.how")}</p>
              <ol className="mt-2 space-y-2">
                {next.c[lang].how.map((h, i) => (
                  <li key={i} className="flex gap-3">
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{i + 1}</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-ink-500">{td(lang, "j.verify")}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button type="button" className={btnPrimary} onClick={() => mark(next.id, true)}>
                  <Icon name="check" size={18} />
                  {td(lang, "n.done")}
                </button>
                {left.length > 1 && (
                  <button type="button" className={btnSecondary} onClick={() => later(next.id)}>{td(lang, "n.later")}</button>
                )}
                <a href="#journey" className={btnGhost}>{td(lang, "n.see")}</a>
              </div>
            </>
          ) : (
            <div className="mt-3" role="status">
              <p className="font-display text-2xl font-semibold">{td(lang, "n.allDone")}</p>
              <p className="mt-1 text-ink-700">{td(lang, "n.allDoneSub")}</p>
              <a href="#journey" className={`${btnSecondary} mt-4`}>{td(lang, "n.see")}</a>
            </div>
          )}
        </section>

        <RafiqCard {...props} className="lg:col-span-5" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section aria-labelledby="safe-title" className="rounded-[28px] border border-calm-line bg-calm-bg p-5 sm:p-6">
          <span className="grid size-11 place-items-center rounded-full bg-white text-calm-accent"><Icon name="shield" size={24} /></span>
          <h2 id="safe-title" className="mt-3 font-display text-xl font-semibold">{td(lang, "s.title")}</h2>
          <p className="mt-1 text-ink-700">{td(lang, "s.text")}</p>
          <button type="button" onClick={openSafe} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-calm-accent px-6 font-semibold text-white hover:bg-brand-700">
            {td(lang, "s.open")}
          </button>
        </section>
        <PhraseCard {...props} />
      </div>
    </div>
  );
}

function RafiqCard({ lang, flow, className = "" }: ViewProps & { className?: string }) {
  const p = flow.profile;
  return (
    <section aria-labelledby="rafiq-title" className={`${card} ${className}`}>
      <div className="flex items-center gap-3">
        <Dots size={44} />
        <h2 id="rafiq-title" className="font-display text-xl font-semibold">{td(lang, "r.title")}</h2>
      </div>
      <p className="mt-3 font-semibold">{td(lang, "r.soonTitle")}</p>
      <p className="mt-1 text-sm text-ink-700">{td(lang, "r.avail")}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <ExchangeLine lang={lang} label={td(lang, "r.youGet")} ids={p.seeking} step="seeking" tone="brand" />
        <ExchangeLine lang={lang} label={td(lang, "r.youGive")} ids={p.offering} step="offering" tone="sun" />
      </dl>
      <a href="#rafiq" className={`${btnSecondary} mt-5`}>{td(lang, "nav.rafiq")}</a>
    </section>
  );
}

function ExchangeLine({ lang, label, ids, step, tone }: { lang: Lang; label: string; ids: string[]; step: "seeking" | "offering"; tone: "brand" | "sun" }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-ink-500">{label}</dt>
      <dd className="mt-1 flex flex-wrap gap-1.5">
        {ids.length ? ids.map((id) => (
          <span key={id} className={`rounded-full px-3 py-1 font-semibold ${tone === "sun" ? "bg-sun-100 text-ink-900" : "bg-brand-100 text-brand-700"}`}>
            {choiceLabel(step, id, lang)}
          </span>
        )) : <span className="text-ink-500">{td(lang, "r.noneYet")}</span>}
      </dd>
    </div>
  );
}

function PhraseCard({ lang, dash, setDash }: ViewProps) {
  const [day] = useState(() => Math.floor(Date.now() / 86_400_000));
  const ph = PHRASES[(day + dash.phrase) % PHRASES.length];
  return (
    <section aria-labelledby="darija-title" className={`${card} bg-sun-50`}>
      <h2 id="darija-title" className="font-display text-xl font-semibold">{td(lang, "d.title")}</h2>
      <p className="text-sm text-ink-500">{td(lang, "d.sub")}</p>
      <p className="mt-4 font-display text-3xl font-semibold" lang="ar-DZ">{ph.ar}</p>
      <p className="font-display text-xl font-semibold text-brand-700" dir="ltr">{ph.lat}</p>
      <p className="mt-2 text-ink-700">{td(lang, "d.meaning")} : <strong>{lang === "en" ? ph.en : ph.fr}</strong></p>
      <button type="button" className={`${btnGhost} mt-2 -ms-3`} onClick={() => setDash({ phrase: dash.phrase + 1 })}>
        <Icon name="undo" size={16} />
        {td(lang, "d.next")}
      </button>
    </section>
  );
}

/* ───────────────────────── JOURNEY ───────────────────────── */

export function JourneyView(props: ViewProps) {
  const { lang, flow, dash } = props;
  const p = flow.profile;
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const { mark } = useToggleStep(props);
  const steps = stepsFor(p).filter((s) => filter === "all" || (filter === "done") === dash.done.includes(s.id));
  const weeks = ([1, 2, 3] as const).filter((w) => steps.some((s) => s.week === w));

  return (
    <div className="space-y-5">
      <header className={card}>
        <h1 className="font-display text-3xl font-semibold">{td(lang, "j.title")}</h1>
        <p className="mt-2 max-w-2xl text-ink-700">{td(lang, "j.intro")}</p>
        <div role="radiogroup" aria-label={td(lang, "j.filter")} className="mt-4 flex flex-wrap gap-2">
          {([["all", "j.all"], ["todo", "j.todo"], ["done", "j.doneF"]] as const).map(([id, k]) => (
            <button
              key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)}
              className={`min-h-11 rounded-full border-2 px-5 font-semibold ${filter === id ? "border-brand-500 bg-brand-500 text-white" : "border-ink-100 bg-white hover:border-brand-500"}`}
            >
              {td(lang, k)}
            </button>
          ))}
        </div>
      </header>

      {weeks.length === 0 && <p className={`${card} text-ink-500`}>{td(lang, "j.empty")}</p>}
      {weeks.map((w) => (
        <section key={w} aria-labelledby={`wk-${w}`}>
          <h2 id={`wk-${w}`} className="mb-3 px-1 font-display text-xl font-semibold">{weekLabel(lang, w)}</h2>
          <ul className="space-y-3">
            {steps.filter((s) => s.week === w).map((s) => {
              const done = dash.done.includes(s.id);
              return (
                <li key={s.id} className={`rounded-3xl border bg-white p-4 shadow-e1 sm:p-5 ${done ? "border-success-600/40" : "border-ink-100"}`} data-card>
                  <div className="flex items-start gap-3">
                    <button
                      type="button" role="checkbox" aria-checked={done}
                      aria-label={`${td(lang, "j.mark")} : ${s.c[lang].title}`}
                      onClick={() => mark(s.id, !done)}
                      className={`grid size-11 shrink-0 place-items-center rounded-xl border-2 ${done ? "border-success-600 bg-success-600 text-white" : "border-ink-300 bg-white text-transparent hover:border-brand-500"}`}
                    >
                      <Icon name="check" size={20} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-display text-lg font-semibold leading-tight ${done ? "text-ink-500 line-through decoration-1" : ""}`}>{s.c[lang].title}</h3>
                        {isPrio(s, p) && !done && <span className="rounded-full bg-sun-500 px-2.5 py-0.5 text-xs font-bold text-ink-900">{td(lang, "n.prio")}</span>}
                      </div>
                      <p className="mt-0.5 text-ink-700">{s.c[lang].why}</p>
                      <details className="group mt-2">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-brand-700 [&::-webkit-details-marker]:hidden">
                          {td(lang, "n.how")}
                          <Icon name="chev" size={16} className="transition-transform group-open:rotate-180" />
                        </summary>
                        <ol className="mt-1 space-y-2">
                          {s.c[lang].how.map((h, i) => (
                            <li key={i} className="flex gap-3">
                              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{i + 1}</span>
                              <span>{h}</span>
                            </li>
                          ))}
                        </ol>
                        <p className="mt-2 text-sm text-ink-500">{td(lang, "j.verify")}</p>
                        <Link href={`#journey/${s.id}`} className={`${btnGhost} -ms-3`}>{tc(lang, "et.details")}</Link>
                      </details>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ───────────────────────── RAFIQ ───────────────────────── */

export function RafiqView({ lang, flow, dash, setDash }: ViewProps) {
  const p = flow.profile;
  const hasNeeds = p.access.some((a) => a !== "none" && a !== "private");
  return (
    <div className="space-y-5">
      <header className={card}>
        <h1 className="font-display text-3xl font-semibold">{td(lang, "r.title")}</h1>
        <div className="mt-4 rounded-3xl bg-brand-50 p-4">
          <p className="font-display text-lg font-semibold">{td(lang, "r.soonTitle")}</p>
          <p className="mt-1 text-ink-700">{td(lang, "r.soonText")}</p>
        </div>
      </header>

      <section aria-labelledby="ex-title" className={card}>
        <h2 id="ex-title" className="font-display text-xl font-semibold">{td(lang, "r.exchange")}</h2>
        <div className="mt-4 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <div className="rounded-3xl bg-brand-50 p-4">
            <span aria-hidden="true" className="mb-2 block size-6 rounded-full bg-brand-500" />
            <ExchangeLine lang={lang} label={td(lang, "r.youGet")} ids={p.seeking} step="seeking" tone="brand" />
          </div>
          <Icon name="send" size={28} className="mx-auto rotate-90 text-ink-300 sm:rotate-0" />
          <div className="rounded-3xl bg-sun-50 p-4">
            <span aria-hidden="true" className="mb-2 block size-6 rounded-full bg-sun-500" />
            <ExchangeLine lang={lang} label={td(lang, "r.youGive")} ids={p.offering} step="offering" tone="sun" />
          </div>
        </div>
        <Link href="/bienvenue" className={`${btnGhost} mt-3 -ms-3`}>{td(lang, "r.edit")}</Link>
      </section>

      <section aria-labelledby="how-title" className={card}>
        <h2 id="how-title" className="font-display text-xl font-semibold">{td(lang, "r.how")}</h2>
        <ol className="mt-3 grid gap-3 md:grid-cols-3">
          {([["r.s1t", "r.s1d"], ["r.s2t", "r.s2d"], ["r.s3t", "r.s3d"]] as const).map(([a, b], i) => (
            <li key={a} className="rounded-3xl border border-ink-100 p-4">
              <span aria-hidden="true" className={`grid size-9 place-items-center rounded-full font-bold ${i === 1 ? "bg-sun-500 text-ink-900" : "bg-brand-500 text-white"}`}>{i + 1}</span>
              <p className="mt-2 font-display text-lg font-semibold">{td(lang, a)}</p>
              <p className="mt-1 text-sm text-ink-700">{td(lang, b)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="share-title" className={card}>
        <h2 id="share-title" className="font-display text-xl font-semibold">{td(lang, "r.shareTitle")}</h2>
        <p className="mt-1 text-sm text-ink-700">{td(lang, "r.shareSub")}</p>
        <div className="mt-2 divide-y divide-ink-100">
          <Switch checked={dash.share.name} onChange={(v) => setDash({ share: { ...dash.share, name: v } })} label={td(lang, "r.shareName")} />
          <Switch checked={dash.share.place} onChange={(v) => setDash({ share: { ...dash.share, place: v } })} label={td(lang, "r.sharePlace")} />
          <Switch checked={dash.share.field} onChange={(v) => setDash({ share: { ...dash.share, field: v } })} label={td(lang, "r.shareField")} />
          {hasNeeds && (
            <Switch checked={dash.share.needs} onChange={(v) => setDash({ share: { ...dash.share, needs: v } })} label={td(lang, "r.shareNeeds")} note={td(lang, "r.shareNeedsNote")} />
          )}
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────── PROFILE ───────────────────────── */

export function ProfileView({ lang, flow, hub, setHub, setLang, account }: ViewProps) {
  const p = flow.profile;
  const [confirm, setConfirm] = useState(false);
  const uid = useId();

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), data: exportAll() }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rafiqi-mes-donnees.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const [wiping, setWiping] = useState(false);
  const wipe = async () => {
    setWiping(true);
    if (!(await readyToErase(lang, localStorage.getItem(MINE_KEY)))) return setWiping(false);
    clearAll();
    window.location.replace("/");
  };

  return (
    <div className="space-y-5">
      <header className={card}>
        <h1 className="font-display text-3xl font-semibold">{td(lang, "p.title")}</h1>
        <p className="mt-2 text-ink-700">{td(lang, "p.sub")}</p>
        <dl className="mt-4 divide-y divide-ink-100">
          {summarize(p).map((r) => (
            <div key={r.id} className="py-2.5">
              <dt className="text-xs font-bold uppercase tracking-wide text-ink-500">{t(lang, r.label)}</dt>
              <dd className="font-semibold">
                {r.locked && r.value && <Icon name="lock" size={14} className="me-1 inline align-[-2px] text-ink-500" />}
                {r.value ?? t(lang, "pr.empty")}
              </dd>
            </div>
          ))}
        </dl>
        <Link href="/bienvenue" className={`${btnSecondary} mt-4`}>{td(lang, "p.edit")}</Link>
      </header>

      {account && account.status !== "visitor" && (
        <section aria-labelledby={`${uid}-a`} className={card}>
          <h2 id={`${uid}-a`} className="font-display text-xl font-semibold">{ts(lang, "up.account")}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusBadge lang={lang} status={account.status} />
            {displayName(account) && <span className="font-semibold" dir="auto">{displayName(account)}</span>}
            {account.matricule && <span dir="ltr" className="rounded-lg bg-ink-50 px-2 py-0.5 text-sm font-semibold">{account.matricule}</span>}
          </div>
          {account.status === "unverified" && (
            <div className="mt-4 rounded-2xl bg-brand-50 p-4">
              <p className="font-semibold">{ts(lang, "up.title")}</p>
              <p className="text-sm text-ink-700">{ts(lang, "up.text")}</p>
              <Link href="/inscription#scan" className={`${btnPrimary} mt-3`}>{ts(lang, "up.btn")}</Link>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby={`${uid}-l`} className={card}>
        <h2 id={`${uid}-l`} className="font-display text-xl font-semibold">{th(lang, "lg.title")}</h2>
        <p className="mt-1 text-sm text-ink-700">{th(lang, "lg.sub")}</p>
        <div role="radiogroup" aria-label={th(lang, "lg.current")} className="mt-3 grid gap-2 sm:grid-cols-3">
          {LANGS.map((l) => (
            <button
              key={l.id} type="button" role="radio" aria-checked={lang === l.id} onClick={() => setLang(l.id)}
              className={`min-h-14 rounded-2xl border-2 text-lg font-semibold ${lang === l.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 bg-white hover:border-brand-500"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="mt-3 border-t border-ink-100 pt-1">
          <Switch checked={hub.showDemo} onChange={(v) => setHub({ showDemo: v })} label={th(lang, "demo.toggle")} note={th(lang, "demo.toggleNote")} />
        </div>
      </section>

      <section aria-labelledby={`${uid}-d`} className={card}>
        <h2 id={`${uid}-d`} className="font-display text-xl font-semibold">{td(lang, "p.data")}</h2>
        <p className="mt-2 text-ink-700">{p.consent ? td(lang, "p.consentOn") : td(lang, "p.consentOff")}</p>
        <p className="mt-1 text-sm text-ink-500">{td(lang, "p.where")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={btnSecondary} onClick={exportData}>{td(lang, "p.export")}</button>
          <button type="button" onClick={() => setConfirm(true)} className="inline-flex min-h-12 items-center rounded-full border-2 border-danger-600 px-6 font-semibold text-danger-600 hover:bg-danger-100">
            {td(lang, "p.delete")}
          </button>
        </div>
      </section>

      <Modal open={confirm} onClose={() => setConfirm(false)} label={td(lang, "p.deleteConfirm")}>
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">{td(lang, "p.deleteConfirm")}</h2>
          <p className="mt-2 text-ink-700">{td(lang, "p.deleteText")}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={() => setConfirm(false)}>{td(lang, "p.cancel")}</button>
            <button type="button" disabled={wiping} onClick={() => void wipe()} className="inline-flex min-h-12 items-center rounded-full bg-danger-600 px-6 font-semibold text-white hover:opacity-90">
              {td(lang, "p.deleteYes")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
