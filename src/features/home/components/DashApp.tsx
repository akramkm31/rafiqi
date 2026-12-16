"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { A11yPanel } from "@/features/accessibility/components/A11yPanel";
import { Wordmark } from "@/components/ui/Brand";
import { Icon, type IconId } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { SafeSpace } from "@/features/assistant/components/SafeSpace";
import { ActivitiesView, BenefitsView, NewsView, RulesView } from "@/features/content/components/ContentViews";
import { AlertsView, NotificationCenter } from "@/features/alerts/components/AlertsView";
import { CalendarView } from "@/features/calendar/components/CalendarView";
import { MapView } from "@/features/map/components/MapView";
import { ProfsView } from "@/features/professors/components/ProfsView";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { usePrefs } from "@/hooks/usePrefs";
import { loadAccount, type Account } from "@/lib/account";
import { buildAlerts, unreadCount } from "@/features/alerts/alerts";
import { LANGS, t } from "@/i18n/copy";
import { td, type DKey } from "@/i18n/copyDash";
import { th, type HKey } from "@/i18n/copyHub";
import { ts } from "@/i18n/copySignup";
import { summarize } from "@/features/assistant/flow";
import { detectLang, loadDash, loadFlow, loadHub, saveDash, saveFlow, saveHub, type DashState, type HubState } from "@/lib/storage";
import type { FlowState, Lang } from "@/lib/types";
import { HomeView, JourneyView, ProfileView, type ViewProps } from "@/features/home/components/views";
import { HelpView, JourneyDetail, StepView, WhereView } from "@/features/home/components/CareViews";
import { RafiqFlow } from "@/features/companion/components/Rafiq";
import { ShowCard } from "@/features/sos/components/ShowCard";
import { SosButton } from "@/features/sos/components/Sos";
import { tc, type CKey } from "@/i18n/copyCare";
import { displayName } from "@/lib/account";

type ViewId = "etape" | "aide" | "ou-aller" | "carte-a-montrer" | "home" | "journey" | "rafiq" | "map" | "calendar" | "activities" | "news" | "alerts" | "profs" | "benefits" | "rules" | "profile";
const VISITOR_VIEWS: ViewId[] = ["news", "map", "benefits", "rules", "aide", "ou-aller", "carte-a-montrer"];
const VIEW_IDS: ViewId[] = ["etape", "aide", "ou-aller", "carte-a-montrer", "home", "journey", "rafiq", "map", "calendar", "activities", "news", "alerts", "profs", "benefits", "rules", "profile"];

type NavId = ViewId | "safe";
interface NavDef { id: NavId; icon: IconId; label: DKey | HKey | CKey; src: "d" | "h" | "c" }

const N = (id: NavId, icon: IconId, label: DKey | HKey | CKey, src: "d" | "h" | "c"): NavDef => ({ id, icon, label, src });
const GROUPS: { label: HKey; items: NavDef[] }[] = [
  { label: "g.space", items: [N("home", "home", "nav.home", "d"), N("etape", "star", "et.title", "c"), N("journey", "path", "nav.journey", "d"), N("ou-aller", "pin", "ow.title", "c"), N("rafiq", "people", "nav.rafiq", "d")] },
  { label: "g.campus", items: [N("map", "map", "n.map", "h"), N("calendar", "clock", "n.calendar", "h"), N("activities", "flag", "n.activities", "h"), N("news", "star", "n.news", "h")] },
  { label: "g.univ", items: [N("alerts", "chat", "n.alerts", "h"), N("profs", "user", "n.profs", "h"), N("benefits", "heart", "n.benefits", "h"), N("rules", "doc", "n.rules", "h")] },
  { label: "g.me", items: [N("aide", "chat", "ai.title", "c"), N("carte-a-montrer", "doc", "cm.title", "c"), N("safe", "shield", "nav.safe", "d"), N("profile", "cap", "nav.profile", "d")] },
];
const VISITOR_TABS: NavDef[] = [N("news", "star", "n.news", "h"), N("map", "map", "n.map", "h"), N("benefits", "heart", "n.benefits", "h"), N("rules", "doc", "n.rules", "h")];
const TABS: NavDef[] = [
  N("home", "home", "nav.home", "d"), N("map", "map", "n.map", "h"), N("alerts", "chat", "n.alerts", "h"), N("calendar", "clock", "n.calendar", "h"),
];

const navLabel = (lang: Lang, n: NavDef) => (n.src === "d" ? td(lang, n.label as DKey) : n.src === "c" ? tc(lang, n.label as CKey) : th(lang, n.label as HKey));

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function DashApp() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return hydrated ? <Dash /> : <div aria-busy="true" className="min-h-dvh" />;
}

function Dash() {
  const { prefs, setPrefs, reset } = usePrefs();
  const [flow, setFlow] = useState<FlowState | undefined>(() => loadFlow());
  const [dash, setDashState] = useState<DashState>(() => loadDash());
  const [hub, setHubState] = useState<HubState>(() => loadHub());
  const [account] = useState<Account | undefined>(() => loadAccount());
  const [fallbackLang, setFallbackLang] = useState<Lang>(() => detectLang());
  const [today] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); });
  const [a11yOpen, setA11yOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");

  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : undefined;
  const visitor = params?.get("as") === "explorer" || account?.status === "visitor" || flow?.profile.role === "explorer";
  const allowedViews = visitor ? VISITOR_VIEWS : VIEW_IDS;

  const lang = flow?.profile.language ?? fallbackLang;
  const [hashKey, hashParam] = hash.slice(1).split("/");
  const requested = hashKey as ViewId;
  const view: ViewId = allowedViews.includes(requested) ? requested : visitor ? "news" : "home";
  const consent = !!flow?.profile.consent;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  // "#safe" (linked from the emergency page) opens the confidential space.
  useEffect(() => {
    if (hashKey === "safe") { const id = setTimeout(() => setSafeOpen(true), 0); return () => clearTimeout(id); }
  }, [hashKey]);

  // Land on the new page's title after navigation (screen readers and keyboard users).
  useEffect(() => {
    const h1 = document.getElementById("view")?.querySelector<HTMLElement>("h1");
    h1?.setAttribute("tabindex", "-1");
    h1?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [view, hashParam]);

  const setLang = (l: Lang) => {
    if (flow) {
      const next = { ...flow, profile: { ...flow.profile, language: l } };
      setFlow(next);
      saveFlow(next);
    } else setFallbackLang(l);
  };

  const setDash = useCallback(
    (patch: Partial<DashState>) => setDashState((cur) => { const next = { ...cur, ...patch }; saveDash(next, consent); return next; }),
    [consent],
  );
  const setHub = useCallback(
    (patch: Partial<HubState>) => setHubState((cur) => { const next = { ...cur, ...patch }; saveHub(next, consent); return next; }),
    [consent],
  );

  const alerts = useMemo(() => buildAlerts(hub, today, lang), [hub, today, lang]);
  const unread = unreadCount(alerts, hub);

  const student = !!flow?.started && !visitor && flow.profile.role !== "rafiq";

  const props: ViewProps | undefined = flow?.started
    ? { lang, flow, dash, setDash, openSafe: () => setSafeOpen(true), hub, setHub, setLang, today, account }
    : undefined;

  const who = displayName(account) || flow?.profile.name || undefined;

  let body: React.ReactNode;
  if (view === "aide" || view === "ou-aller" || view === "carte-a-montrer") {
    // Safety and orientation pages are open to everyone, with or without an account.
    body = view === "aide" ? <HelpView lang={lang} who={who} ticketId={hashParam} />
      : view === "ou-aller" ? <WhereView lang={lang} who={who} today={today} />
      : (
        <div className="space-y-5">
          <header className="px-1"><h1 className="font-display text-3xl font-semibold">{tc(lang, "cm.title")}</h1><p className="mt-1 text-ink-700">{tc(lang, "cm.sub")}</p></header>
          <section className="rounded-[28px] bg-white p-5 shadow-e2 sm:p-6"><ShowCard lang={lang} /></section>
        </div>
      );
  } else if (visitor) {
    const vp = { lang, hub, setHub, today };
    body = (
      <div className="space-y-5">
        <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold">
          <span>{ts(lang, "vi.banner")}</span>
          <Link href="/inscription" className={btnPrimary}>{ts(lang, "vi.create")}</Link>
        </div>
        {view === "map" ? <MapView lang={lang} /> : view === "benefits" ? <BenefitsView {...vp} /> : view === "rules" ? <RulesView lang={lang} openSafe={() => setSafeOpen(true)} /> : <NewsView {...vp} />}
      </div>
    );
  } else if (!props) {
    body = <Gate lang={lang} title={td(lang, "x.noProfile")} text={td(lang, "x.noProfileText")} />;
  } else if (flow!.profile.role === "rafiq") {
    body = (
      <Gate lang={lang} title={td(lang, "x.rafiqSoon")} text={td(lang, "x.rafiqText")}>
        <dl className="mt-4 divide-y divide-ink-100 text-start">
          {summarize(flow!.profile).filter((r) => r.value).map((r) => (
            <div key={r.id} className="py-2"><dt className="text-xs font-bold uppercase text-ink-500">{t(lang, r.label)}</dt><dd className="font-semibold">{r.value}</dd></div>
          ))}
        </dl>
      </Gate>
    );
  } else {
    switch (view) {
      case "etape": body = <StepView lang={lang} profile={flow!.profile} dash={dash} setDash={setDash} />; break;
      case "journey": body = hashParam ? <JourneyDetail lang={lang} id={hashParam} dash={dash} setDash={setDash} /> : <JourneyView {...props} />; break;
      case "rafiq": body = <RafiqFlow lang={lang} profile={flow!.profile} account={account} sub={hashParam} today={today} />; break;
      case "map": body = <MapView lang={lang} city={flow!.profile.city} />; break;
      case "calendar": body = <CalendarView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "activities": body = <ActivitiesView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "news": body = <NewsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "alerts": body = <AlertsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "profs": body = <ProfsView lang={lang} flow={flow!} hub={hub} setHub={setHub} />; break;
      case "benefits": body = <BenefitsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "rules": body = <RulesView lang={lang} openSafe={() => setSafeOpen(true)} />; break;
      case "profile": body = <ProfileView {...props} />; break;
      default: body = <HomeView {...props} />;
    }
  }

  const bell = (
    <button
      type="button" onClick={() => setBellOpen(true)}
      aria-label={`${th(lang, "bell.open")} — ${th(lang, "bell.unread", { n: unread })}`}
      className="relative grid size-11 place-items-center rounded-xl hover:bg-ink-50"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 && <span aria-hidden="true" className="absolute -top-0.5 -end-0.5 grid min-w-5 place-items-center rounded-full bg-danger-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
    </button>
  );

  const onNav = (id: NavId) => { if (id === "safe") setSafeOpen(true); setMoreOpen(false); };

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr]">
      <a href="#view" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:shadow-e3">
        {td(lang, "nav.main")}
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-e border-ink-100 bg-white p-5 md:flex">
        <Link href="/" aria-label="rafiqi" className="rounded-lg py-1"><Wordmark width={112} /></Link>
        {(student || visitor) && <NavGroups lang={lang} view={view} onNav={onNav} unread={unread} allowed={allowedViews} />}
      </aside>

      <div className="min-w-0">
        {/* Top bar: logo on mobile; controls everywhere */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-ink-100 bg-white/95 px-4 backdrop-blur md:justify-end md:border-0 md:bg-ink-50/90 md:px-8">
          <Link href="/" aria-label="rafiqi" className="rounded-lg py-2 md:hidden"><Wordmark width={96} /></Link>
          <div className="flex items-center gap-2">
            {student && bell}
            <Controls lang={lang} setLang={setLang} onA11y={() => setA11yOpen(true)} />
          </div>
        </header>

        <main id="view" className={`mx-auto w-full max-w-[1080px] p-4 sm:p-6 lg:p-8 ${student || visitor ? "pb-28 md:pb-8" : ""}`}>{body}</main>
      </div>

      {/* Mobile bottom tabs */}
      {(student || visitor) && (
        <nav aria-label={td(lang, "nav.main")} className={`fixed inset-x-0 bottom-0 z-30 grid ${visitor ? "grid-cols-4" : "grid-cols-5"} border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden`}>
          {(visitor ? VISITOR_TABS : TABS).map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={view === n.id ? "page" : undefined}
              className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold ${view === n.id ? "text-brand-700" : "text-ink-700"}`}>
              <span className={view === n.id ? "rounded-full bg-brand-100 px-4 py-1" : ""}><Icon name={n.icon} size={24} /></span>
              <span>{navLabel(lang, n)}</span>
              {n.id === "alerts" && unread > 0 && <span aria-hidden="true" className="absolute end-[22%] top-1.5 size-2.5 rounded-full bg-danger-600" />}
            </a>
          ))}
          {!visitor && <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" className="flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold text-ink-700">
            <span><Icon name="menu" size={24} /></span>
            <span>{th(lang, "n.more")}</span>
          </button>}
        </nav>
      )}

      <Modal open={a11yOpen} onClose={() => setA11yOpen(false)} label={td(lang, "top.a11y")} variant="drawer">
        <A11yPanel lang={lang} prefs={prefs} setPrefs={setPrefs} reset={reset} onClose={() => setA11yOpen(false)} />
      </Modal>
      <Modal open={bellOpen} onClose={() => setBellOpen(false)} label={th(lang, "bell.title")} variant="drawer">
        <NotificationCenter lang={lang} hub={hub} setHub={setHub} today={today} onClose={() => setBellOpen(false)} />
      </Modal>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} label={th(lang, "more.title")} variant="drawer">
        <div className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">{th(lang, "more.title")}</h2>
            <button type="button" onClick={() => setMoreOpen(false)} aria-label={th(lang, "common.close")} className="grid size-11 place-items-center rounded-full hover:bg-ink-50"><Icon name="x" size={22} /></button>
          </div>
          <NavGroups lang={lang} view={view} onNav={onNav} unread={unread} allowed={allowedViews} />
        </div>
      </Modal>
      <SosButton lang={lang} who={who} className="bottom-24 end-4 md:bottom-6" />
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </div>
  );
}

function NavGroups({ lang, view, onNav, unread, allowed }: { lang: Lang; view: ViewId; onNav: (id: NavId) => void; unread: number; allowed: ViewId[] }) {
  return (
    <nav aria-label={td(lang, "nav.main")} className="mt-6 flex flex-col gap-4">
      {GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => n.id === "safe" || allowed.includes(n.id as ViewId)) })).filter((g) => g.items.length > 0).map((g) => (
        <div key={g.label}>
          <p className="px-4 pb-1 text-xs font-bold uppercase tracking-wide text-ink-500">{th(lang, g.label)}</p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((n) => {
              const active = view === n.id;
              const cls = `flex min-h-11 w-full items-center gap-3 rounded-2xl px-4 font-semibold ${active ? "bg-brand-100 text-brand-700" : n.id === "safe" ? "text-calm-accent hover:bg-calm-bg" : "text-ink-700 hover:bg-ink-50"}`;
              const inner = (
                <>
                  <Icon name={n.icon} size={20} />
                  <span className="flex-1 text-start">{navLabel(lang, n)}</span>
                  {n.id === "alerts" && unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-danger-600 px-1.5 text-xs font-bold text-white">{unread}</span>}
                </>
              );
              return (
                <li key={n.id}>
                  {n.id === "safe" ? (
                    <button type="button" onClick={() => onNav("safe")} className={cls}>{inner}</button>
                  ) : (
                    <a href={`#${n.id}`} onClick={() => onNav(n.id)} aria-current={active ? "page" : undefined} className={cls}>{inner}</a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Controls({ lang, setLang, onA11y }: { lang: Lang; setLang: (l: Lang) => void; onA11y: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <label htmlFor="dlang" className="sr-only">{td(lang, "top.lang")}</label>
        <select id="dlang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3.5 pe-9 text-sm font-semibold hover:border-brand-500">
          {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
        <Icon name="chev" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
      </div>
      <button type="button" onClick={onA11y} aria-label={td(lang, "top.a11y")} title={td(lang, "top.a11y")} className="grid size-11 place-items-center rounded-xl hover:bg-ink-50">
        <Icon name="access" size={26} />
      </button>
    </div>
  );
}

function Gate({ lang, title, text, children }: { lang: Lang; title: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-xl rounded-[28px] bg-white p-6 text-center shadow-e2 sm:p-8">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-2 text-ink-700">{text}</p>
      {children}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/bienvenue" className={btnPrimary}>{td(lang, "x.start")}</Link>
        <Link href="/bienvenue" className={btnSecondary}>{td(lang, "x.back")}</Link>
      </div>
    </section>
  );
}
