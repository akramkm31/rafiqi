"use client";

import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { t } from "@/i18n/copy";
import { ACCESS, ACCESS_HELP, ACCESS_NONE, OFFERING, SEEKING } from "@/features/assistant/data";
import { extractNext, extractOptions } from "@/features/assistant/extract";
import { dashboardRoute, filledCount, initialState, nextStep, progress, reducer } from "@/features/assistant/flow";
import { loadAccount } from "@/lib/account";
import { SosButton } from "@/features/sos/components/Sos";
import { clearFlow, detectLang, loadFlow, saveFlow } from "@/lib/storage";
import type { Lang, StepId } from "@/lib/types";
import { usePrefs } from "@/hooks/usePrefs";
import { A11yPanel } from "@/features/accessibility/components/A11yPanel";
import { Composer } from "@/features/assistant/components/Composer";
import { Header } from "@/features/assistant/components/Header";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { ProfileCard } from "@/features/assistant/components/ProfileCard";
import { Progress } from "@/features/assistant/components/Progress";
import { SafeSpace } from "@/features/assistant/components/SafeSpace";
import { Thread } from "@/features/assistant/components/Thread";
import { Welcome } from "@/features/assistant/components/Welcome";
import { CountryForm, FinalCard, MultiChips, NextCards, PlaceForm, Recap, RoleCards, SingleChips } from "@/features/assistant/components/Widgets";

export function App() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const { prefs, setPrefs, reset: resetPrefs, reduceMotion } = usePrefs();
  const [state, dispatch] = useReducer(reducer, undefined, () => loadFlow() ?? initialState(detectLang()));
  const [profileOpen, setProfileOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  const composerRef = useRef<HTMLInputElement>(null);

  const lang = state.profile.language;
  const step = nextStep(state);
  const finished = !!state.answered.next;
  const prog = progress(state);

  // <html lang/dir> follow the chosen language (Arabic mirrors the whole layout).
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  // Persist progress (sessionStorage until the user consents, localStorage after).
  useEffect(() => {
    if (hydrated) saveFlow(state);
  }, [state, hydrated]);

  const setLang = (l: Lang) => dispatch({ type: "SET_LANG", lang: l });

  /** Start the chat; if the student already scanned their card, their details are reused, not asked again. */
  const startChat = () => {
    const acc = loadAccount();
    const prefill = acc && acc.status !== "visitor"
      ? { name: acc.firstName ?? acc.lastName, university: acc.university, field: acc.field }
      : undefined;
    dispatch({ type: "START", prefill });
  };

  /** Concrete accessibility help chosen in the chat is applied to the UI immediately. */
  const applyHelp = (ids: string[]) => {
    const patch: Partial<typeof prefs> = {};
    if (ids.includes("bigtext")) patch.scale = prefs.scale < 125 ? 125 : prefs.scale;
    if (ids.includes("contrast")) patch.contrast = true;
    if (ids.includes("dyslexia")) patch.dyslexia = true;
    if (ids.includes("calm")) patch.reduceMotion = true;
    if (ids.includes("voice") && typeof speechSynthesis !== "undefined") patch.readAloud = true;
    setPrefs(patch);
  };

  const choose = (s: StepId, values: string[]) => {
    if (s === "accessHelp") applyHelp(values);
    if (s === "next" && values[0] === "safe") setSafeOpen(true);
    dispatch({ type: "CHOICE", step: s, values });
  };

  const sendText = (text: string) => {
    if (step === "accessHelp") applyHelp(extractOptions(text, ACCESS_HELP));
    if (step === "next" && extractNext(text) === "safe") setSafeOpen(true);
    dispatch({ type: "TEXT", text });
  };

  const edit = (s: StepId) => {
    setProfileOpen(false);
    dispatch({ type: "EDIT", step: s });
  };

  const restart = () => {
    clearFlow();
    dispatch({ type: "RESET", lang });
  };

  const widget = (() => {
    if (finished) return <FinalCard lang={lang} href={dashboardRoute(state.profile)} onRestart={restart} />;
    switch (step) {
      case "role":
        return <RoleCards lang={lang} onPick={(r) => choose("role", [r])} />;
      case "origin":
        return (
          <SingleChips
            label={t(lang, "a.askOrigin")}
            onPick={(id) => choose("origin", [id])}
            items={[
              { id: "algerian", icon: "flag", label: t(lang, "o.origin.algerian") },
              { id: "foreign", icon: "globe", label: t(lang, "o.origin.foreign") },
              { id: "undisclosed", icon: "lock", label: t(lang, "o.origin.undisclosed") },
            ]}
          />
        );
      case "country":
        return <CountryForm lang={lang} onSubmit={(c) => dispatch({ type: "FORM_COUNTRY", country: c })} />;
      case "arrival":
        return (
          <SingleChips
            label={t(lang, "a.askArrival")}
            onPick={(id) => choose("arrival", [id])}
            items={[
              { id: "here", icon: "pin", label: t(lang, "o.arrival.here") },
              { id: "planned", icon: "clock", label: t(lang, "o.arrival.planned") },
            ]}
          />
        );
      case "place":
        return <PlaceForm lang={lang} initialUniversity={state.profile.university} onSubmit={(d) => dispatch({ type: "FORM_PLACE", ...d })} />;
      case "seeking":
        return <MultiChips lang={lang} options={SEEKING} label={t(lang, "a.askSeeking.newcomer")} onSubmit={(ids) => choose("seeking", ids)} />;
      case "offering":
        return <MultiChips lang={lang} options={OFFERING} accent="sun" label={t(lang, "a.askOffering.rafiq")} onSubmit={(ids) => choose("offering", ids)} />;
      case "access":
        return (
          <MultiChips
            lang={lang}
            options={[...ACCESS, ...ACCESS_NONE]}
            exclusive={["none", "private"]}
            label={t(lang, "a.askAccess")}
            hint={t(lang, "ac.lockNote")}
            onSubmit={(ids) => choose("access", ids)}
          />
        );
      case "accessHelp":
        return <MultiChips lang={lang} options={ACCESS_HELP} label={t(lang, "a.askAccessHelp")} hint={t(lang, "ac.helpHint")} onSubmit={(ids) => choose("accessHelp", ids)} />;
      case "recap":
        return <Recap profile={state.profile} onEdit={edit} onConfirm={(consent) => dispatch({ type: "CONSENT", consent })} />;
      case "next":
        return <NextCards lang={lang} onPick={(c) => choose("next", [c])} />;
      default:
        return null; // "name": answered in the composer
    }
  })();

  const safeButton = (
    <button
      type="button"
      onClick={() => setSafeOpen(true)}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-calm-line bg-white px-3.5 text-sm font-semibold text-ink-900 hover:border-calm-accent"
    >
      <Icon name="shield" size={18} className="text-calm-accent" />
      {t(lang, "s.open")}
    </button>
  );

  if (!hydrated) {
    return <div className="grid min-h-dvh place-items-center" aria-busy="true" />;
  }

  return (
    <div className="flex h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:shadow-e3">
        {t(lang, "app.skip")}
      </a>
      <Header
        lang={lang}
        onLang={setLang}
        onA11y={() => setA11yOpen(true)}
        onProfile={state.started ? () => setProfileOpen(true) : undefined}
        profileCount={filledCount(state.profile)}
      />

      <main id="main" className="relative flex min-h-0 flex-1">
        {!state.started ? (
          <div className="flex min-w-0 flex-1 overflow-y-auto">
            <Welcome lang={lang} onLang={setLang} onStart={startChat} />
          </div>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 flex-col">
              <Progress lang={lang} n={prog.n} total={prog.total} ratio={prog.ratio} done={finished} />
              <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
                <Thread
                  messages={state.messages}
                  lang={lang}
                  reduceMotion={reduceMotion}
                  readAloud={prefs.readAloud}
                  widgetKey={finished ? "final" : step}
                  widget={widget}
                  focusFallback={() => composerRef.current?.focus({ preventScroll: true })}
                  paused={profileOpen || a11yOpen || safeOpen}
                />
              </div>
              {!finished && (
                <Composer
                  lang={lang}
                  placeholder={step === "name" ? t(lang, "n.ph") : t(lang, "c.placeholder")}
                  onSubmit={sendText}
                  canBack={state.past.length > 0}
                  onBack={() => dispatch({ type: "BACK" })}
                  canSkip={step !== "recap" && step !== "next"}
                  onSkip={() => dispatch({ type: "SKIP" })}
                  inputRef={composerRef}
                  extra={<span className="ms-1">{safeButton}</span>}
                />
              )}
            </div>
            <aside className="thin-scroll hidden w-[340px] shrink-0 overflow-y-auto p-4 ps-0 lg:block xl:w-[360px]">
              <ProfileCard profile={state.profile} onEdit={edit} />
            </aside>
          </>
        )}
      </main>

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} label={t(lang, "pr.title")} variant="drawer" className="bg-ink-50">
        <div className="h-full p-3"><ProfileCard profile={state.profile} onEdit={edit} onClose={() => setProfileOpen(false)} /></div>
      </Modal>
      <Modal open={a11yOpen} onClose={() => setA11yOpen(false)} label={t(lang, "x.title")} variant="drawer">
        <A11yPanel lang={lang} prefs={prefs} setPrefs={setPrefs} reset={resetPrefs} onClose={() => setA11yOpen(false)} />
      </Modal>
      {state.started && <SosButton lang={lang} className="bottom-36 end-4 sm:bottom-28" />}
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </div>
  );
}
