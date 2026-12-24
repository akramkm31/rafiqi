"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { t } from "@/i18n/copy";
import { ACCESS, ACCESS_HELP, ACCESS_NONE, LIVING, OFFERING, SEEKING, STUDY_LANG, optionsFor } from "@/features/assistant/data";
import { AskOnce } from "@/features/consent/Consent";
import { allows } from "@/lib/consents";
import { setConsent } from "@/lib/keep";
import { askAssistant, assistantAvailable, staysOnDevice } from "@/features/assistant/ai";
import { extractNext, extractOptions } from "@/features/assistant/extract";
import { isReport } from "@/features/assistant/sensitive";
import { dashboardRoute, filledCount, initialState, nextStep, prefillFromAccount, progress, reducer } from "@/features/assistant/flow";
import { loadAccount } from "@/lib/account";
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
import { SKIP_AI, Welcome } from "@/features/assistant/components/Welcome";
import { CountryForm, FinalCard, MultiChips, NextCards, PlaceForm, Recap, RoleCards, SingleChips } from "@/features/assistant/components/Widgets";

export function App() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const { prefs, setPrefs, reset: resetPrefs, reduceMotion } = usePrefs();
  const [state, dispatch] = useReducer(reducer, undefined, () => loadFlow() ?? initialState(detectLang()));
  const [profileOpen, setProfileOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [safeOpen, setSafeOpen] = useState(false);
  // Without Claude on the server there is nothing to agree to, so nothing is asked.
  const [aiOn, setAiOn] = useState(false);
  useEffect(() => {
    const check = new AbortController();
    void assistantAvailable(check.signal).then(setAiOn);
    return () => check.abort();
  }, []);
  const composerRef = useRef<HTMLInputElement>(null);
  const [pendingText, setPendingText] = useState<string>();
  const pending = useRef<AbortController | null>(null);

  const lang = state.profile.language;
  const step = nextStep(state);
  const finished = !!state.answered.next;
  const prog = progress(state);

  // <html lang/dir> follow the chosen language (Arabic mirrors the whole layout).
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  // Kept for this tab, or on the device with the consent to save: lib/keep.ts.
  useEffect(() => {
    if (hydrated) saveFlow(state);
  }, [state, hydrated]);

  const setLang = (l: Lang) => dispatch({ type: "SET_LANG", lang: l });

  /** Start the chat; if the student already scanned their card, their details are reused, not asked again. */
  const startChat = () => dispatch({ type: "START", prefill: prefillFromAccount(loadAccount(), lang) });

  /** For people who don't want the assistant: open their space with whatever is already known. */
  const skipAssistant = () => {
    pending.current?.abort();
    saveFlow(reducer(state, { type: "START", prefill: prefillFromAccount(loadAccount(), lang) }));
    router.push("/accueil");
  };

  // With a student card, or from the home page's start buttons (?chat=1), go straight to the conversation.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!hydrated || autoStarted.current) return;
    autoStarted.current = true;
    if (new URLSearchParams(window.location.search).has("skip")) { skipAssistant(); return; }
    // Someone new signs up first; /inscription brings them back to the conversation afterwards.
    if (!loadAccount() && !state.started && new URLSearchParams(window.location.search).has("chat")) {
      window.location.replace("/inscription?next=chat");
      return;
    }
    const fromCard = !!prefillFromAccount(loadAccount(), lang)?.card;
    if (fromCard || (!state.started && new URLSearchParams(window.location.search).has("chat"))) startChat();
  });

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

  /** Drop a message still being read, so a late answer can't land on another question. */
  const cancelPending = () => {
    pending.current?.abort();
    setPendingText(undefined);
  };

  const sendText = async (text: string) => {
    if (step === "accessHelp") applyHelp(extractOptions(text, ACCESS_HELP));
    if (isReport(text) || (step === "next" && extractNext(text) === "safe")) setSafeOpen(true);
    if (!allows("assistant") || staysOnDevice(step, text)) return dispatch({ type: "TEXT", text });

    const request = new AbortController();
    pending.current = request;
    setPendingText(text);
    const ai = await askAssistant({ text, step, lang }, request.signal);
    if (request.signal.aborted) return;
    setPendingText(undefined);
    if (step === "next" && ai?.facts.next === "safe") setSafeOpen(true);
    dispatch({ type: "TEXT", text, ai });
  };

  const edit = (s: StepId) => {
    setProfileOpen(false);
    cancelPending();
    dispatch({ type: "EDIT", step: s });
  };

  const restart = () => {
    clearFlow();
    cancelPending();
    dispatch({ type: "RESET", lang });
  };

  const widget = (() => {
    if (pendingText) return null;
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
      case "studyLang":
      case "living":
        return (
          <SingleChips
            label={t(lang, step === "living" ? "a.askLiving" : "a.askStudyLang")}
            onPick={(id) => choose(step, [id])}
            items={(step === "living" ? LIVING : STUDY_LANG).map((o) => ({ id: o.id, icon: o.icon, label: o.label[lang] }))}
          />
        );
      case "seeking":
        return <MultiChips key={state.profile.origin} lang={lang} options={optionsFor(SEEKING, state.profile.origin)} label={t(lang, "a.askSeeking.newcomer")} onSubmit={(ids) => choose("seeking", ids)} />;
      case "offering":
        return <MultiChips lang={lang} options={optionsFor(OFFERING, state.profile.origin)} accent="sun" label={t(lang, "a.askOffering.rafiq")} onSubmit={(ids) => choose("offering", ids)} />;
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
        return <Recap profile={state.profile} onEdit={edit} onConfirm={(granted) => {
          // "Without saving" is a refusal of the lasting copy: what an older visit kept is moved to this tab.
          void setConsent("save", !!granted);
          for (const p of granted ?? []) if (p !== "save") void setConsent(p, true);
          dispatch({ type: "CONSENT", consent: !!granted });
        }} />;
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
    <div className={`flex h-dvh flex-col ${state.started ? "bg-linear-to-b from-[#eef8fa] to-[#fefefe]" : "bg-white"}`}>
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
            <Welcome lang={lang} onLang={setLang} onStart={startChat} onSkip={skipAssistant} />
          </div>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 flex-col">
              <Progress lang={lang} n={prog.n} total={prog.total} ratio={prog.ratio} done={finished} />
              {!finished && (
                <div className="flex justify-end px-4 pt-2 sm:px-6">
                  <button type="button" onClick={skipAssistant} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink-300 bg-white px-4 text-sm font-semibold text-ink-700 hover:border-brand-500 hover:text-brand-700">
                    {SKIP_AI[lang]}
                    <Icon name="send" size={16} className="rtl:rotate-180" />
                  </button>
                </div>
              )}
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
                  pendingText={pendingText}
                />
              </div>
              {!finished && aiOn && <AskOnce lang={lang} purpose="assistant" className="mx-4 mb-2 sm:mx-6" />}
              {!finished && (
                <Composer
                  lang={lang}
                  placeholder={step === "name" ? t(lang, "n.ph") : t(lang, "c.placeholder")}
                  onSubmit={sendText}
                  busy={!!pendingText}
                  canBack={!pendingText && state.past.length > 0}
                  onBack={() => dispatch({ type: "BACK" })}
                  canSkip={!pendingText && step !== "recap" && step !== "next"}
                  onSkip={() => dispatch({ type: "SKIP" })}
                  inputRef={composerRef}
                  extra={
                    <span className="ms-1 inline-flex items-center gap-2">{safeButton}</span>
                  }
                />
              )}
            </div>
            <aside className="thin-scroll hidden w-[340px] shrink-0 overflow-y-auto border-s border-ink-100 bg-white/60 p-5 lg:block xl:w-[360px]">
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
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </div>
  );
}
