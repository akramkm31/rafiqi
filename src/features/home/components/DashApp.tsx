"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import "@/app/film-fonts.css";
import { SafeSpace } from "@/features/assistant/components/SafeSpace";
import { ActivitiesView } from "@/features/content/components/ContentViews";
import { ActivityGroups, MarketplaceView } from "@/features/marketplace/Marketplace";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { usePrefs } from "@/hooks/usePrefs";
import { displayName, loadAccount, type Account } from "@/lib/account";
import { buildAlerts, unreadCount } from "@/features/alerts/alerts";
import { td } from "@/i18n/copyDash";
import { ts } from "@/i18n/copySignup";
import { initialState } from "@/features/assistant/flow";
import { detectLang, loadDash, loadFlow, loadHub, saveDash, saveFlow, saveHub, saveLang, type DashState, type HubState } from "@/lib/storage";
import { choices, needsSync, syncConsents } from "@/lib/consents";
import { checkOwner, watchOwner } from "@/lib/owner";
import { currentMember, type ServerMember } from "@/lib/session";
import { AskOnce } from "@/features/consent/Consent";
import type { FlowState, Lang } from "@/lib/types";
import { ProfileView, type ViewProps } from "@/features/home/components/views";
import { RafiqFlow } from "@/features/companion/components/Rafiq";
import { Announcements } from "@/features/desk/components/Announcements";
import { InstallApp, LogoutButton } from "@/features/session/components/Session";
import { RafiqOptions } from "@/features/companion/components/RafiqRequests";
import { Friendship } from "@/features/companion/components/Friendship";
import { SosButton } from "@/features/sos/components/Sos";
import { HelpView } from "@/features/support/components/HelpView";
import { ObstacleView } from "@/features/hub/components/Access";
import { OffersView } from "@/features/offers/components/OffersView";
import { FilmPage } from "@/features/film/FilmPage";
import { keepLook, readLook, type Links, type Look, type SpaceDraft } from "@/features/film/bridge";
import { UI } from "@/features/space/content";
import { toProfile } from "@/features/space/rules";
import { L, type L3 } from "@/features/hub/kit";
import { PAGE, PAGES } from "@/features/hub/registry";

type ViewId = string;
/** Pages drawn by features/marketplace, open to every account type: their title, and the film they share. */
const MARKET: Record<string, { title: L3; film: string }> = {
  marketplace: { title: L("Marketplace", "Marketplace", "السوق"), film: "marketplace" },
  restaurants: { title: L("Restaurants", "Restaurants", "المطاعم"), film: "restaurants" },
  emploi: { title: L("Offres d'emploi", "Jobs", "عروض العمل"), film: "emplois" },
  "bons-plans": { title: L("Offres et remises", "Offers and discounts", "العروض والتخفيضات"), film: "remises" },
  loisirs: { title: L("Activités et sorties", "Activities and outings", "الأنشطة والخرجات"), film: "activities" },
  evenements: { title: L("Culture et événements", "Culture and events", "الثقافة والفعاليات"), film: "evenements" },
  linkedin: { title: L("Mon profil LinkedIn", "My LinkedIn profile", "ملفي على لينكدإن"), film: "profil-pro" },
  "compte-pro": { title: L("Créer un compte pro", "Create a business account", "إنشاء حساب مهني"), film: "partenaires" },
  "mes-demandes": { title: L("Mes demandes", "My requests", "طلباتي"), film: "marketplace" },
};
const MARKET_VIEWS = Object.keys(MARKET);
const VIEW_IDS: ViewId[] = [...new Set([...MARKET_VIEWS, "home", "profile", "services", "espace", ...PAGES.map((p) => p.id)])];
const VISITOR_VIEWS: ViewId[] = [...MARKET_VIEWS, "rafiq", "activities", "services", ...PAGES.filter((p) => !p.student).map((p) => p.id)];
/** What a visitor sees with the invitation to create an account. */
const INVITED = ["news", "map", "rafiq", "benefits", "rules", "activities"];
const TITLES: Record<string, L3> = {
  home: L("Accueil", "Home", "الرئيسية"), services: L("Services", "Services", "الخدمات"), profile: L("Mon profil", "My profile", "ملفي"), espace: L("Mon espace", "My space", "فضائي"),
};
const BROWSE = L("Voir les services", "Browse services", "تصفّح الخدمات");
const SIGN_IN = L("J'ai déjà un compte", "I already have an account", "لدي حساب");
const PRIVATE = L("Cette page est personnelle.", "This page is personal.", "هذه الصفحة شخصية.");
const PRIVATE_WHY = L("Elle garde tes dates, tes notes ou tes choix. Crée ton compte pour l'ouvrir, ou continue ta visite.", "It keeps your dates, marks or choices. Create your account to open it, or keep looking around.", "تحفظ تواريخك وعلاماتك واختياراتك. أنشئ حسابك لفتحها، أو واصل زيارتك.");
const HELPER = L("Tu as choisi d'aider. Regarde si un étudiant cherche un rafiq.", "You chose to help. See if a student is looking for a rafiq.", "اخترت أن تساعد. انظر إن كان هناك طالب يبحث عن رفيق.");
const HELP = L("Aide un étudiant.", "Help a student.", "ساعد طالباً.");
const REQUESTS = L("Voir les demandes", "See the requests", "عرض الطلبات");

/** A signed-in student whose answers are not on this device: the server knows them, so the dashboard opens anyway. */
const flowOf = (m: ServerMember, lang: Lang): FlowState => {
  const s = initialState(lang);
  return { ...s, started: true, profile: { ...s.profile, role: "newcomer", name: m.firstName } };
};

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function DashApp() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return hydrated ? <Dash /> : <Skeleton />;
}

function Dash() {
  const { prefs, setPrefs } = usePrefs();
  const [look, setLookState] = useState<Look>(readLook);
  const setLook = useCallback((l: Look) => { keepLook(l); setLookState(l); }, []);
  const [kept, setFlow] = useState<FlowState | undefined>(() => loadFlow());
  const [dash, setDashState] = useState<DashState>(() => loadDash());
  const [hub, setHubState] = useState<HubState>(() => loadHub());
  const [local] = useState<Account | undefined>(() => loadAccount());
  // Who is signed in, and whether their card was checked, is what the server says; this device only fills the gaps.
  const [member, setMember] = useState<ServerMember>();
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let live = true;
    currentMember().then((m) => {
      if (!live) return;
      const owner = checkOwner(m);
      if (owner === "reload") window.location.reload();
      else if (owner === "out") window.location.replace("/connexion");
      else setMember(m);
    }, (e) => console.error("session: could not read the account", e))
      .finally(() => { if (live) setAsked(true); });
    if (needsSync()) void syncConsents();
    const unwatch = watchOwner();
    return () => { live = false; unwatch(); };
  }, []);
  const account = useMemo<Account | undefined>(() => (member
    ? { ...(local?.matricule === member.matricule ? local : { createdAt: "" }), ...member } : local), [local, member]);
  const [fallbackLang, setFallbackLang] = useState<Lang>(() => detectLang());
  const [today] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); });
  const [safeOpen, setSafeOpen] = useState(false);
  const [draft, setDraft] = useState<SpaceDraft>();
  const [settled] = useState(() => !!choices().save);
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");

  const flow = useMemo(() => (kept?.started ? kept : member ? flowOf(member, fallbackLang) : kept), [kept, member, fallbackLang]);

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
    const title = (PAGE[view]?.title ?? MARKET[view]?.title ?? TITLES[view])?.[lang];
    document.title = title ? `${title} — My Rafiqi` : "My Rafiqi";
  }, [view, lang]);

  const setLang = (l: Lang) => {
    saveLang(l); // the home page, the login and the next visit follow this choice
    if (kept) {
      const next = { ...kept, profile: { ...kept.profile, language: l } };
      setFlow(next);
      saveFlow(next);
    } else setFallbackLang(l);
  };

  const setDash = useCallback(
    (patch: Partial<DashState>) => setDashState((cur) => { const next = { ...cur, ...patch }; saveDash(next); return next; }),
    [],
  );
  const setHub = useCallback(
    (patch: Partial<HubState>) => setHubState((cur) => { const next = { ...cur, ...patch }; saveHub(next); return next; }),
    [],
  );

  const alerts = useMemo(() => buildAlerts(hub, today, lang), [hub, today, lang]);
  const unread = unreadCount(alerts, hub);

  const student = !!flow?.started && !visitor;
  const helper = student && flow!.profile.role === "rafiq";
  // The SOS button belongs to the foreign student's dashboard only.
  const sos = student && flow?.profile.origin === "foreign";

  const props: ViewProps | undefined = flow?.started
    ? { lang, flow, dash, setDash, openSafe: () => setSafeOpen(true), hub, setHub, setLang, today, account }
    : undefined;

  const signedIn = !!account && account.status !== "visitor";
  const who = displayName(account) || flow?.profile.name || undefined;

  // Without answers on this device, wait for the server: a signed-in student must not see the invitation to start.
  if (!asked && !kept?.started && !visitor) return <Skeleton />;

  // Answers being corrected (#espace) count once the last one is given; what is moved on the home page counts at once.
  const answering = view === "espace" && !!props;
  if (!answering && draft) setDraft(undefined);
  const own = flow?.profile.space;
  const space: SpaceDraft = (answering && draft) || { space: own ?? {}, city: flow?.profile.city, ready: !!own && !answering };
  const setSpace = (d: SpaceDraft) => {
    if (!flow || d.none) return;
    if (answering && !d.done) return setDraft(d);
    const next: FlowState = { ...flow, started: true, profile: { ...toProfile(flow.profile, d.space), city: d.city } };
    setFlow(next);
    saveFlow(next);
    if (d.done) window.location.replace("#home"); // the question does not stay behind the home page
  };
  const links: Links = { dash, setDash, hub, setHub, prefs, setPrefs, look, setLook, space, setSpace };
  const loggedIn = !visitor && (!!flow?.started || signedIn);
  const menu = visitor ? "visitor" : student ? "student" : "none";
  const start = visitor ? "#services" : "#home";
  const openSafe = () => setSafeOpen(true);

  /** The film to show, what goes under it, and (`slot`) whether that takes the place of the page's own controls. */
  let film = view, param = "", slot = false, sub = false, title: string | undefined, body: React.ReactNode, bare = false;
  const real = (node: React.ReactNode, o: { film?: string; title?: string; sub?: boolean } = {}) => { slot = true; body = node; film = o.film ?? view; title = o.title; sub = !!o.sub; };

  if (visitor && requested !== "home" && VIEW_IDS.includes(requested) && !VISITOR_VIEWS.includes(requested)) {
    real(
      <section className="rounded-2xl border border-ink-100 bg-white p-5">
        <p className="text-ink-700">{PRIVATE_WHY[lang]}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/inscription" className={`${btnPrimary} w-full !rounded-xl`}>{ts(lang, "vi.create")}</Link>
          <Link href="/connexion" className={`${btnSecondary} w-full !rounded-xl`}>{SIGN_IN[lang]}</Link>
          <a href="#services" className={`${btnGhost} w-full`}>{BROWSE[lang]}</a>
        </div>
      </section>, { film: "home", title: PRIVATE[lang] });
  } else if (MARKET[view]) real(<MarketplaceView lang={lang} page={view} sub={hashParam} />, { film: MARKET[view].film, title: MARKET[view].title[lang] });
  // Asking for help and reporting an obstacle are open to everyone, with or without an account.
  else if (view === "aide") real(<HelpView lang={lang} who={who} ticketId={hashParam} />, { sub: !!hashParam });
  else if (view === "obstacle") real(<ObstacleView lang={lang} />);
  else if (view === "offres") real(<OffersView lang={lang} />);
  // Open to every student, including those who came to help as a rafiq or skipped the assistant.
  else if (view === "rafiq" && (hashParam === "rapide" || hashParam === "amitie")) real(<Friendship key={hashParam} lang={lang} profile={flow?.profile} kind={hashParam} />, { sub: true });
  else if (view === "rafiq" && visitor) real(<RafiqOptions lang={lang} />);
  else if (view === "activities" && visitor) real(<ActivityGroups lang={lang} />);
  else if (!props && (view === "home" || view === "profile" || view === "espace" || view === "rafiq" || PAGE[view]?.student)) {
    bare = true;
    real(
      <Gate lang={lang} text={td(lang, "x.noProfileText")} signedIn={signedIn}>
        {/* Signed in but without a profile on this device: they must still be able to leave a shared computer. */}
        {signedIn && <LogoutButton lang={lang} className="mt-4" />}
      </Gate>, { film: "home", title: td(lang, "x.noProfile") });
  } else if (helper && view === "rafiq" && !hashParam) {
    // Someone who came to help sees who is looking for help, not the form to ask for a companion.
    real(<Invite text={HELPER[lang]} href="#rafiq/amitie" label={REQUESTS[lang]} />, { title: HELP[lang] });
  }
  else if (props && view === "rafiq") real(<RafiqFlow lang={lang} profile={flow!.profile} sub={hashParam} today={today} />, { sub: !!hashParam });
  else if (props && view === "activities") real(<div className="space-y-5"><ActivityGroups lang={lang} /><ActivitiesView lang={lang} hub={hub} setHub={setHub} today={today} /></div>);
  else if (answering) { bare = true; film = "ask"; param = hashParam ? `fix=${encodeURIComponent(hashParam)}` : ""; }
  else if (props && view === "profile") real(<ProfileView {...props} />, { film: "moi", title: TITLES.profile[lang] });
  else {
    // A page of the design, with everything it does.
    param = view === "journey" && hashParam ? `s=${encodeURIComponent(hashParam)}` : hashParam?.includes("=") ? hashParam : "";
    if (!hashParam) body = (
      <div className="space-y-4 empty:hidden">
        {(view === "home" || view === "news") && <Announcements lang={lang} />}
        {loggedIn && (view === "home" || view === "moi") && <AskOnce lang={lang} purpose="save" />}
        {view === "home" && student && !flow?.profile.space && <Invite text={UI.buildWhy[lang]} href="#espace" label={UI.build[lang]} />}
        {helper && view === "home" && <Invite text={HELPER[lang]} href="#rafiq/amitie" label={REQUESTS[lang]} />}
        {visitor && INVITED.includes(view) && <Invite text={ts(lang, "vi.banner")} href="/inscription" label={ts(lang, "vi.create")} />}
        {/* one question at a time: whether to keep the answers comes before installing */}
        {(view === "moi" || (view === "home" && (settled || !flow?.profile.space)) || view === "services") && <InstallApp lang={lang} />}
        {loggedIn && view === "moi" && <LogoutButton lang={lang} />}
      </div>
    );
  }
  if (visitor && slot && film === view && INVITED.includes(view) && !hashParam) body = <div className="space-y-5">{body}<Invite text={ts(lang, "vi.banner")} href="/inscription" label={ts(lang, "vi.create")} /></div>;
  if (slot && view === "profile" && loggedIn && !bare) body = <div className="space-y-5">{body}<LogoutButton lang={lang} /></div>;

  return (
    <>
      <div id="view" className="film-app min-h-dvh" data-look={look}>
        <FilmPage page={film} param={param} sub={sub} slot={slot} title={title} menu={bare ? "none" : menu} back={start} lang={lang} setLang={setLang} links={links} openSafe={openSafe}
          who={who} number={account?.matricule} foreign={flow?.profile.origin === "foreign"} unread={unread}>
          {body}
        </FilmPage>
      </div>
      {sos && !bare && <SosButton lang={lang} className="bottom-20 end-3 !size-12 !text-sm !ring-2" />}
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </>
  );
}

const Invite = ({ text, href, label }: { text: string; href: string; label: string }) => (
  <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-4 py-4 text-sm font-semibold">
    <span className="min-w-0 flex-1 basis-52">{text}</span>
    {/* the router would change the address without telling the dashboard */}
    {href[0] === "#" ? <a href={href} className={btnPrimary}>{label}</a> : <Link href={href} className={btnPrimary}>{label}</Link>}
  </div>
);

/** The dark page while the browser loads what the student saved. */
const Skeleton = () => <div aria-busy="true" className="film-wait min-h-dvh" />;

function Gate({ lang, text, signedIn, children }: { lang: Lang; text: string; signedIn?: boolean; children?: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-ink-100 bg-white p-6 text-center">
      <p className="text-ink-700">{text}</p>
      {children}
      <div className="mt-6 flex flex-col gap-2">
        <Link href="/bienvenue?go=1" className={`${btnPrimary} w-full !rounded-xl`}>{td(lang, "x.start")}</Link>
        {!signedIn && <Link href="/connexion" className={`${btnSecondary} w-full !rounded-xl`}>{SIGN_IN[lang]}</Link>}
        <a href="#services" className={`${btnGhost} w-full`}>{BROWSE[lang]}</a>
      </div>
    </section>
  );
}
