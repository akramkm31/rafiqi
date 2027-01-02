"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import "@/app/film-fonts.css";
import { SafeSpace } from "@/features/assistant/components/SafeSpace";
import { initialState, prefillFromAccount, reducer } from "@/features/assistant/flow";
import { keepLook, readLook, type Links, type Look, type SpaceDraft } from "@/features/film/bridge";
import { FilmWait } from "@/features/film/FilmDoor";
import { FilmPage } from "@/features/film/FilmPage";
import { usePrefs } from "@/hooks/usePrefs";
import { displayName, loadAccount } from "@/lib/account";
import { watchOwner } from "@/lib/owner";
import { detectLang, loadDash, loadFlow, loadHub, saveFlow, saveLang } from "@/lib/storage";
import type { FlowState, Lang } from "@/lib/types";
import { toProfile } from "./rules";

const nothing = () => {};

/** The five questions. Nothing of a former visit is shown, and nothing is kept before the last answer. */
export function SpaceApp() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return hydrated ? <Questions /> : <FilmWait />;
}

function Questions() {
  const router = useRouter();
  const { prefs, setPrefs } = usePrefs();
  const [lang, setLangState] = useState<Lang>(() => loadFlow()?.profile.language ?? detectLang());
  const [look, setLookState] = useState<Look>(readLook);
  const setLook = useCallback((l: Look) => { keepLook(l); setLookState(l); }, []);
  const [dash] = useState(loadDash);
  const [hub] = useState(loadHub);
  const [account] = useState(loadAccount);
  const [safeOpen, setSafeOpen] = useState(false);
  const known = useMemo(() => prefillFromAccount(account, lang), [account, lang]);
  // The city of the student card is not asked again.
  const [draft, setDraft] = useState<SpaceDraft>(() => ({ space: {}, city: known?.city, known: !!known?.city }));
  const leaving = useRef(false);

  const open = useCallback((flow: FlowState) => { saveFlow(flow); router.push("/accueil"); }, [router]);
  const begun = useCallback(() => reducer(initialState(lang), { type: "START", prefill: known }), [lang, known]);
  /** Without answers: the space opens with what is already known, and a former profile stays as it was. */
  const skip = useCallback(() => { if (loadFlow()?.started) router.push("/accueil"); else open(begun()); }, [open, begun, router]);

  // From the sign-up: "?skip" goes straight in; "?chat" asks someone new to sign up first, then comes back here.
  const params = new URLSearchParams(window.location.search);
  const turned = params.has("skip") ? "skip" : params.has("chat") && !account ? "signup" : undefined;
  useEffect(() => {
    if (!turned || leaving.current) return;
    leaving.current = true;
    if (turned === "skip") skip(); else window.location.replace("/inscription?next=chat");
  }, [turned, skip]);

  useEffect(() => watchOwner(), []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setSpace = (d: SpaceDraft) => {
    if (d.none) return skip();
    if (!d.done) return setDraft(d);
    const flow = begun();
    open({ ...flow, profile: { ...toProfile(flow.profile, d.space), city: d.city } });
  };
  const setLang = (l: Lang) => { saveLang(l); setLangState(l); };
  const links: Links = { dash, setDash: nothing, hub, setHub: nothing, prefs, setPrefs, look, setLook, space: draft, setSpace };

  if (turned) return <FilmWait />;
  return (
    <>
      <div className="film-app min-h-dvh" data-look={look}>
        <FilmPage page="ask" slot={false} menu="none" back="/" foreign={false} unread={0} who={displayName(account)} lang={lang} setLang={setLang} links={links} openSafe={() => setSafeOpen(true)} />
      </div>
      <SafeSpace open={safeOpen} lang={lang} onClose={() => setSafeOpen(false)} />
    </>
  );
}
