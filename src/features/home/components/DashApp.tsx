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
import { RevisionView } from "@/features/revision/components/RevisionView";
import { MapView } from "@/features/map/components/MapView";
import { ActivityGroups, MarketplaceTeaser, MarketplaceView } from "@/features/marketplace/Marketplace";
import { GoogleMapCard } from "@/features/map/components/GoogleMapCard";
import { ProfsView } from "@/features/professors/components/ProfsView";
import { btnGhost, btnPrimary } from "@/components/ui";
import { usePrefs } from "@/hooks/usePrefs";
import { loadAccount, type Account } from "@/lib/account";
import { buildAlerts, unreadCount } from "@/features/alerts/alerts";
import { LANGS, t } from "@/i18n/copy";
import { td, type DKey } from "@/i18n/copyDash";
import { th, type HKey } from "@/i18n/copyHub";
import { ts } from "@/i18n/copySignup";
import { summarize } from "@/features/assistant/flow";
import { detectLang, loadDash, loadFlow, loadHub, saveDash, saveFlow, saveHub, saveLang, type DashState, type HubState } from "@/lib/storage";
import { isGranted, needsSync, syncConsents } from "@/lib/consents";
import { currentMember, type ServerMember } from "@/lib/session";
import { AskOnce } from "@/features/consent/Consent";
import { connect, deviceState, keepOnDevice, record } from "@/features/student/sync";
import { useConsents } from "@/hooks/useConsents";
import { useRafiqiOpen } from "@/hooks/useRafiqiOpen";
import type { FlowState, Lang } from "@/lib/types";
import { HomeView, JourneyView, ProfileView, type ViewProps } from "@/features/home/components/views";
import { JourneyDetail, StepView, WhereView } from "@/features/home/components/CareViews";
import { RafiqFlow } from "@/features/companion/components/Rafiq";
import { Announcements } from "@/features/desk/components/Announcements";
import { InstallApp, LogoutButton } from "@/features/session/components/Session";
import { RafiqOptions } from "@/features/companion/components/RafiqRequests";
import { Friendship } from "@/features/companion/components/Friendship";
import { PICKUP_ENABLED } from "@/features/companion/pickup";
import { ShowCard } from "@/features/sos/components/ShowCard";
import { SosButton } from "@/features/sos/components/Sos";
import { tc, type CKey } from "@/i18n/copyCare";
import { displayName } from "@/lib/account";
import { HelpView } from "@/features/support/components/HelpView";
import { HubRouter } from "@/features/hub/components/HubRouter";
import { AskRafiqiCard, TOPICS_TITLE, TopicsView } from "@/features/rafiqi/components/TopicsView";
import { RelatedPages } from "@/features/hub/components/Services";
import { L, type L3 } from "@/features/hub/kit";
import { PAGE, PAGES } from "@/features/hub/registry";

type ViewId = string;
/** Views drawn by this file; every other id of the registry is drawn by the HubRouter. */
/** Pages drawn by features/marketplace, open to every account type. */
const MARKET_VIEWS = ["marketplace", "restaurants", "emploi", "bons-plans", "loisirs", "evenements", "linkedin", "compte-pro", "mes-demandes"];
const CORE = [...MARKET_VIEWS, "questions", "etape", "aide", "ou-aller", "carte-a-montrer", "home", "journey", "rafiq", "map", "calendar", "revisions", "activities", "news", "alerts", "profs", "benefits", "rules", "profile"];
const VIEW_IDS: ViewId[] = [...new Set([...CORE, "services", ...PAGES.map((p) => p.id)])];
const VISITOR_VIEWS: ViewId[] = [...MARKET_VIEWS, "rafiq", "services", ...PAGES.filter((p) => !p.student).map((p) => p.id)];

type NavId = ViewId;
interface NavDef { id: NavId; icon: IconId; label: DKey | HKey | CKey | L3; src: "d" | "h" | "c" | "l" }

const N = (id: NavId, icon: IconId, label: DKey | HKey | CKey, src: "d" | "h" | "c"): NavDef => ({ id, icon, label, src });
const R = (id: string, icon?: IconId): NavDef => ({ id, icon: icon ?? PAGE[id].icon, label: PAGE[id].title, src: "l" });
const M = (id: string, icon: IconId, label: L3): NavDef => ({ id, icon, label, src: "l" });
const MARKET_NAV: NavDef[] = [
  M("marketplace", "star", L("Marketplace", "Marketplace", "السوق")),
  M("restaurants", "heart", L("Restaurants", "Restaurants", "المطاعم")),
  M("emploi", "doc", L("Offres d'emploi", "Jobs", "عروض العمل")),
  M("bons-plans", "flag", L("Offres et remises", "Offers and discounts", "العروض والتخفيضات")),
  M("loisirs", "people", L("Activités et sorties", "Activities and outings", "الأنشطة والخرجات")),
  M("evenements", "globe", L("Culture et événements", "Culture and events", "الثقافة والفعاليات")),
  M("linkedin", "user", L("Mon profil LinkedIn", "My LinkedIn profile", "ملفي على لينكدإن")),
  M("compte-pro", "plus", L("Créer un compte pro", "Create a business account", "إنشاء حساب مهني")),
  M("mes-demandes", "check", L("Mes demandes", "My requests", "طلباتي")),
];
const SERVICES: NavDef = { id: "services", icon: "dots", label: L("Services", "Services", "الخدمات"), src: "l" };
const BROWSE = L("Voir les services", "Browse services", "تصفّح الخدمات");
const ME: NavDef = { id: "moi", icon: "user", label: L("Moi", "Me", "أنا"), src: "l" };

const GROUPS: { label: HKey | L3; items: NavDef[] }[] = [
  { label: "g.space", items: [N("home", "home", "nav.home", "d"), N("etape", "star", "et.title", "c"), N("journey", "path", "nav.journey", "d"), N("rafiq", "people", "nav.rafiq", "d"), SERVICES] },
  { label: L("Vie étudiante", "Student life", "الحياة الطلابية"), items: MARKET_NAV },
  { label: "g.campus", items: [N("map", "map", "n.map", "h"), N("ou-aller", "pin", "ow.title", "c"), N("calendar", "clock", "n.calendar", "h"), N("activities", "flag", "n.activities", "h"), N("news", "star", "n.news", "h"), R("offres")] },
  { label: "g.univ", items: [N("alerts", "chat", "n.alerts", "h"), N("profs", "user", "n.profs", "h"), R("revisions"), R("resultats"), N("benefits", "heart", "n.benefits", "h"), N("rules", "doc", "n.rules", "h")] },
  { label: "g.me", items: [ME, R("traducteur"), R("accessibilite"), R("handicap"), R("minorites"), N("aide", "chat", "ai.title", "c"), N("safe", "shield", "nav.safe", "d")] },
];
const VISITOR_TABS: NavDef[] = [SERVICES, N("rafiq", "people", "nav.rafiq", "d"), N("news", "star", "n.news", "h"), { id: "map", icon: "map", label: L("Carte", "Map", "الخريطة"), src: "l" }, N("benefits", "heart", "n.benefits", "h")];
const TABS: NavDef[] = [
  N("home", "home", "nav.home", "d"), { id: "map", icon: "map", label: L("Carte", "Map", "الخريطة"), src: "l" }, N("rafiq", "people", "nav.rafiq", "d"), SERVICES, ME,
];

const navLabel = (lang: Lang, n: NavDef) => (n.src === "l" ? (n.label as L3)[lang] : n.src === "d" ? td(lang, n.label as DKey) : n.src === "c" ? tc(lang, n.label as CKey) : th(lang, n.label as HKey));

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function DashApp() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return hydrated ? <Dash /> : <Skeleton />;
}

function Dash() {
  const { prefs, setPrefs, reset } = usePrefs();
  const [flow, setFlow] = useState<FlowState | undefined>(() => loadFlow());
  const [dash, setDashState] = useState<DashState>(() => loadDash());
  const [hub, setHubState] = useState<HubState>(() => loadHub());
  const [local] = useState<Account | undefined>(() => loadAccount());
  // Who is signed in, and whether their card was checked, is what the server says; this device only fills the gaps.
  const [member, setMember] = useState<ServerMember>();
  useEffect(() => {
    let live = true;
    currentMember().then((m) => { if (live) setMember(m); }, (e) => console.error("session: could not read the account", e));
    if (needsSync()) void syncConsents();
    return () => { live = false; };
  }, []);
  const account = useMemo<Account | undefined>(() => (member
    ? { ...(local?.matricule === member.matricule ? local : { createdAt: "" }), ...member } : local), [local, member]);
  const [fallbackLang, setFallbackLang] = useState<Lang>(() => detectLang());
  const [today] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); });
  const [a11yOpen, setA11yOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");

  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : undefined;
  const [hashKey, hashParam] = hash.slice(1).split("/");
  const requested = hashKey as ViewId;
  // Without a profile, a link to a public page (news, map, benefits, rules) opens it in visitor mode instead of a dead end.
  const visitor = params?.get("as") === "explorer" || account?.status === "visitor" || flow?.profile.role === "explorer"
    || (!flow?.started && VISITOR_VIEWS.includes(requested));
  const allowedViews = visitor ? VISITOR_VIEWS : VIEW_IDS;

  const lang = flow?.profile.language ?? fallbackLang;
  const view: ViewId = allowedViews.includes(requested) ? requested : visitor ? "news" : "home";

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

  // Each page has its own tab title, so history and screen readers can tell them apart.
  useEffect(() => {
    const nav = [...MARKET_NAV, SERVICES, ...TABS].find((n) => n.id === view);
    const title = (view === "questions" ? TOPICS_TITLE : PAGE[view]?.title)?.[lang] ?? (nav && navLabel(lang, nav));
    document.title = title ? `${title} — My Rafiqi` : "My Rafiqi";
  }, [view, lang]);

  const setLang = (l: Lang) => {
    saveLang(l); // the home page, the login and the next visit follow this choice
    if (flow) {
      const next = { ...flow, profile: { ...flow.profile, language: l } };
      setFlow(next);
      saveFlow(next);
    } else setFallbackLang(l);
  };

  const setDash = useCallback(
    (patch: Partial<DashState>) => setDashState((cur) => { const next = { ...cur, ...patch }; saveDash(next); record(deviceState(cur), deviceState(next)); return next; }),
    [],
  );
  const setHub = useCallback(
    (patch: Partial<HubState>) => setHubState((cur) => { const next = { ...cur, ...patch }; saveHub(next); record(deviceState(undefined, cur), deviceState(undefined, next)); return next; }),
    [],
  );

  // Rafiqi's copy of the lists on the server: only once it is open, for a checked student who said yes.
  const verified = member?.status === "verified" ? member.matricule : undefined;
  const rafiqi = useRafiqiOpen(!!verified);
  const personalised = isGranted(useConsents(), "rafiqi_personnalisation");
  useEffect(() => {
    if (!rafiqi || !personalised || !verified) return;
    return connect(verified, (s) => { const kept = keepOnDevice(s); setDashState(kept.dash); setHubState(kept.hub); });
  }, [rafiqi, personalised, verified]);

  const alerts = useMemo(() => buildAlerts(hub, today, lang), [hub, today, lang]);
  const unread = unreadCount(alerts, hub);

  const student = !!flow?.started && !visitor && flow.profile.role !== "rafiq";
  // The SOS button belongs to the foreign student's dashboard only.
  const sos = student && flow?.profile.origin === "foreign";

  const props: ViewProps | undefined = flow?.started
    ? { lang, flow, dash, setDash, openSafe: () => setSafeOpen(true), hub, setHub, setLang, today, account }
    : undefined;

  const signedIn = !!account && account.status !== "visitor";
  const who = displayName(account) || flow?.profile.name || undefined;

  const hubPage = (
    <HubRouter id={view} lang={lang} visitor={visitor} who={who} prefs={prefs} setPrefs={setPrefs}
      openA11y={() => setA11yOpen(true)} openSafe={() => setSafeOpen(true)} />
  );

  let body: React.ReactNode;
  // Set when the page is only an invitation to the assistant: no menu to show yet.
  let gated = false;
  if (MARKET_VIEWS.includes(view)) {
    body = <MarketplaceView lang={lang} page={view} sub={hashParam} />;
  } else if (view === "aide" || view === "ou-aller" || view === "carte-a-montrer") {
    // Safety and orientation pages are open to everyone, with or without an account.
    body = view === "aide" ? <HelpView lang={lang} who={who} ticketId={hashParam} />
      : view === "ou-aller" ? <WhereView lang={lang} who={who} />
      : (
        <div className="space-y-5">
          <header className="px-1"><h1 className="font-display text-3xl font-semibold">{tc(lang, "cm.title")}</h1><p className="mt-1 text-ink-700">{tc(lang, "cm.sub")}</p></header>
          <section className="rounded-[28px] bg-white p-5 shadow-e2 sm:p-6"><ShowCard lang={lang} /></section>
        </div>
      );
  } else if (view === "rafiq" && (hashParam === "rapide" || hashParam === "amitie")) {
    // Open to every student, including those who came to help as a rafiq or skipped the assistant.
    body = <Friendship key={hashParam} lang={lang} profile={flow?.profile} kind={hashParam} />;
  } else if (visitor && CORE.includes(view)) {
    const vp = { lang, hub, setHub, today };
    body = (
      <div className="space-y-5">
        <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold">
          <span>{ts(lang, "vi.banner")}</span>
          <Link href="/inscription" className={btnPrimary}>{ts(lang, "vi.create")}</Link>
        </div>
        {(!requested || hashKey === "home") && <><MarketplaceTeaser lang={lang} /><GoogleMapCard lang={lang} /></>}
        {view === "rafiq" ? (
          <>
            <header className="px-1"><h1 className="font-display text-3xl font-semibold">{td(lang, "nav.rafiq")}</h1></header>
            <RafiqOptions lang={lang} />
          </>
        ) : view === "map" ? <MapView lang={lang} /> : view === "benefits" ? <BenefitsView {...vp} /> : view === "rules" ? <RulesView lang={lang} openSafe={() => setSafeOpen(true)} /> : <NewsView {...vp} />}
      </div>
    );
  } else if (!CORE.includes(view) && (props || !PAGE[view]?.student)) {
    body = hubPage;
  } else if (!props) {
    gated = true;
    body = (
      <Gate lang={lang} title={td(lang, "x.noProfile")} text={td(lang, "x.noProfileText")}>
        {/* Signed in but without a profile on this device: they must still be able to leave a shared computer. */}
        {signedIn && <LogoutButton lang={lang} className="mt-4" />}
      </Gate>
    );
  } else if (flow!.profile.role === "rafiq") {
    gated = true;
    body = (
      <Gate lang={lang} title={td(lang, "x.rafiqSoon")} text={td(lang, "x.rafiqText")} done>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {PICKUP_ENABLED && <a href="#rafiq/rapide" className={btnPrimary}>{L("Demandes d'accueil à l'aéroport", "Airport pickup requests", "طلبات الاستقبال في المطار")[lang]}</a>}
          <a href="#rafiq/amitie" className={btnPrimary}>{L("Demandes d'amitié", "Friendship requests", "طلبات الصداقة")[lang]}</a>
        </div>
        {signedIn && <LogoutButton lang={lang} className="mt-4" />}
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
      case "rafiq": body = <RafiqFlow lang={lang} profile={flow!.profile} sub={hashParam} today={today} />; break;
      case "map": body = <MapView lang={lang} />; break;
      case "calendar": body = <CalendarView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "revisions": body = <RevisionView lang={lang} hub={hub} setHub={setHub} />; break;
      case "activities": body = <div className="space-y-5"><ActivityGroups lang={lang} /><ActivitiesView lang={lang} hub={hub} setHub={setHub} today={today} /></div>; break;
      case "news": body = <NewsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "alerts": body = <AlertsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "profs": body = <ProfsView lang={lang} flow={flow!} hub={hub} setHub={setHub} />; break;
      case "benefits": body = <BenefitsView lang={lang} hub={hub} setHub={setHub} today={today} />; break;
      case "rules": body = <RulesView lang={lang} openSafe={() => setSafeOpen(true)} />; break;
      case "profile": body = <ProfileView {...props} />; break;
      // Until the server says Rafiqi is open, the address leads to the home page like any unknown one.
      case "questions": if (rafiqi) { body = <TopicsView lang={lang} sub={hashParam} openSafe={() => setSafeOpen(true)} />; break; }
      // falls through
      default: body = <div className="space-y-5"><HomeView {...props} /><MarketplaceTeaser lang={lang} /><GoogleMapCard lang={lang} /></div>;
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

  if (gated) {
    return (
      <div className="min-h-dvh bg-linear-to-b from-[#eef8fa] to-[#fefefe]">
        <header className="border-b border-ink-100 bg-white">
          <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
            <Link href="/" aria-label="My Rafiqi" className="rounded-lg py-2"><Wordmark width={104} /></Link>
            <Controls lang={lang} setLang={setLang} onA11y={() => setA11yOpen(true)} />
          </div>
        </header>
        <main id="view" className={`mx-auto w-full max-w-xl px-4 py-8 sm:px-6 lg:py-16 ${view === "home" ? "" : "pb-28"}`}>{body}</main>
        {view === "home" && <div className="mx-auto w-full max-w-[1080px] px-4 space-y-5 pb-28 sm:px-6"><MarketplaceTeaser lang={lang} /><GoogleMapCard lang={lang} /></div>}
        <Modal open={a11yOpen} onClose={() => setA11yOpen(false)} label={td(lang, "top.a11y")} variant="drawer">
          <A11yPanel lang={lang} prefs={prefs} setPrefs={setPrefs} reset={reset} onClose={() => setA11yOpen(false)} />
        </Modal>
        <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
      </div>
    );
  }

  const loggedIn = !visitor && (!!flow?.started || signedIn);
  const onNav = (id: NavId) => { if (id === "safe") setSafeOpen(true); };
  const tabs = visitor ? VISITOR_TABS : TABS;
  // A page reached through "Services" keeps that tab lit.
  const activeTab = tabs.some((n) => n.id === view) ? view : view === "home" ? "home" : "services";

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr]">
      <a href="#view" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:shadow-e3">
        {td(lang, "nav.main")}
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-e border-ink-100 bg-white p-5 md:flex">
        <Link href="/" aria-label="My Rafiqi" className="rounded-lg py-1"><Wordmark width={112} /></Link>
        {(student || visitor) && <NavGroups lang={lang} view={view} onNav={onNav} unread={unread} allowed={allowedViews} />}
        <div className="mt-4 space-y-2">
          <InstallApp lang={lang} />
          {loggedIn && <LogoutButton lang={lang} />}
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top bar: logo on mobile; controls everywhere */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-ink-100 bg-white/95 px-4 backdrop-blur md:justify-end md:border-0 md:bg-ink-50/90 md:px-8">
          <Link href="/" aria-label="My Rafiqi" className="rounded-lg py-2 md:hidden"><Wordmark width={96} crowded /></Link>
          <div className="flex items-center gap-2">
            {student && bell}
            <Controls lang={lang} setLang={setLang} onA11y={() => setA11yOpen(true)} />
          </div>
        </header>

        <main id="view" className={`mx-auto w-full max-w-[1080px] p-4 sm:p-6 lg:p-8 ${student || visitor ? "pb-28 md:pb-8" : ""}`}>
          {(view === "home" || view === "news") && !hashParam && <div className="mb-5 empty:hidden"><Announcements lang={lang} /></div>}
          {loggedIn && (view === "home" || view === "moi") && <AskOnce lang={lang} purpose="save" className="mb-5" />}
          {rafiqi && student && (view === "home" || view === "moi") && <AskOnce lang={lang} purpose="rafiqi_personnalisation" className="mb-5" />}
          {rafiqi && student && view === "home" && <AskRafiqiCard lang={lang} />}
          {body}
          {(view === "moi" || view === "profile" || view === "services" || view === "home") && (
            <div className="mt-5 space-y-2 md:hidden">
              <InstallApp lang={lang} />
              {loggedIn && view !== "home" && view !== "services" && <LogoutButton lang={lang} />}
            </div>
          )}
          {view !== "map" && !hashParam && <RelatedPages lang={lang} id={view} allowed={allowedViews} />}
        </main>
      </div>

      {/* Mobile bottom tabs */}
      {(student || visitor) && (
        <nav aria-label={td(lang, "nav.main")} className={`fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden`}>
          {tabs.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={view === n.id ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-center text-xs font-semibold ${activeTab === n.id ? "text-brand-700" : "text-ink-700"}`}>
              <span className={activeTab === n.id ? "rounded-full bg-brand-100 px-4 py-1" : ""}><Icon name={n.icon} size={24} /></span>
              <span>{navLabel(lang, n)}</span>
            </a>
          ))}
        </nav>
      )}

      <Modal open={a11yOpen} onClose={() => setA11yOpen(false)} label={td(lang, "top.a11y")} variant="drawer">
        <A11yPanel lang={lang} prefs={prefs} setPrefs={setPrefs} reset={reset} onClose={() => setA11yOpen(false)} />
      </Modal>
      <Modal open={bellOpen} onClose={() => setBellOpen(false)} label={th(lang, "bell.title")} variant="drawer">
        <NotificationCenter lang={lang} hub={hub} setHub={setHub} today={today} onClose={() => setBellOpen(false)} />
      </Modal>
      {sos && <SosButton lang={lang} className="bottom-24 end-4 md:bottom-6" />}
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </div>
  );
}

function NavGroups({ lang, view, onNav, unread, allowed }: { lang: Lang; view: ViewId; onNav: (id: NavId) => void; unread: number; allowed: ViewId[] }) {
  return (
    <nav aria-label={td(lang, "nav.main")} className="mt-4 flex flex-col gap-3">
      {GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => n.id === "safe" || allowed.includes(n.id as ViewId)) })).filter((g) => g.items.length > 0).map((g) => (
        <div key={typeof g.label === "string" ? g.label : g.label.en}>
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-ink-500">{typeof g.label === "string" ? th(lang, g.label) : g.label[lang]}</p>
          <ul className="flex flex-col">
            {g.items.map((n) => {
              const active = view === n.id;
              const cls = `flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-semibold ${active ? "bg-brand-100 text-brand-700" : n.id === "safe" ? "text-calm-accent hover:bg-calm-bg" : "text-ink-700 hover:bg-ink-50"}`;
              const inner = (
                <>
                  <Icon name={n.icon} size={18} />
                  <span className="flex-1 truncate text-start">{navLabel(lang, n)}</span>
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

/** Shape of the page while the browser loads what the student saved. */
function Skeleton() {
  return (
    <div aria-busy="true" className="mx-auto min-h-dvh max-w-[1080px] space-y-5 p-4 pt-20 sm:p-8 sm:pt-20">
      <div className="h-32 animate-pulse rounded-[28px] bg-ink-100" />
      <div className="h-64 animate-pulse rounded-[28px] bg-ink-100" />
    </div>
  );
}

/** `done`: the assistant was already completed, so the only way on is back to it. */
function Gate({ lang, title, text, done, children }: { lang: Lang; title: string; text: string; done?: boolean; children?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-6 text-center shadow-e2 sm:p-10">
      <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-sun-500 text-ink-900"><Icon name="chat" size={28} /></span>
      <h1 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
      <p className="mt-3 text-ink-700">{text}</p>
      {children}
      <div className="mt-8 flex flex-col gap-2">
        <Link href="/bienvenue" className={`${btnPrimary} w-full !rounded-xl`}>{td(lang, done ? "x.back" : "x.start")}</Link>
        {!done && <a href="#services" className={`${btnGhost} w-full`}>{BROWSE[lang]}</a>}
      </div>
    </section>
  );
}
