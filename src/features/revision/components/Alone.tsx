"use client";

import { useCallback, useEffect, useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { Wordmark } from "@/components/ui/Brand";
import { card, Note } from "@/features/hub/kit";
import { useConsents } from "@/hooks/useConsents";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { allows, isGranted } from "@/lib/consents";
import { prepareStorage, setConsent, wipeDevice } from "@/lib/keep";
import { loadHub, saveHub, type HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { ACCESS_LOST, AloneContext } from "../alone";
import { A, N } from "../texts";
import { Bolt, Night, Tag } from "./Night";
import { RevisionView } from "./RevisionView";

const URL = "/api/revision/acces";
type State = "loading" | "in" | "out" | "offline";

/** The page /revision: an entrance with an access code, then "Mes révisions" and nothing else of My Rafiqi. */
export function Alone() {
  return useHydrated() ? <Shell /> : <div className="nuit min-h-dvh" />;
}

const ask = async (): Promise<State> => {
  try {
    const res = await fetch(URL, { cache: "no-store" });
    if (!res.ok) return "offline";
    const { needed, inside } = (await res.json()) as { needed: boolean; inside: boolean };
    return !needed || inside ? "in" : "out";
  } catch { return "offline"; }
};

function Shell() {
  const [lang, setLang] = useLang();
  const [state, setState] = useState<State>("loading");
  const [lost, setLost] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void ask().then((s) => { if (live) setState(s); });
    const out = () => { setLost(true); setState("out"); };
    window.addEventListener(ACCESS_LOST, out);
    return () => { live = false; window.removeEventListener(ACCESS_LOST, out); };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const leave = async () => {
    setFailed(false);
    const done = await fetch(URL, { method: "DELETE" }).then((r) => r.ok, () => false);
    wipeDevice();
    // The device is emptied either way; without the server, the code still opens on this browser.
    if (!done) return setFailed(true);
    window.location.reload();
  };

  return (
    <div className="nuit min-h-dvh text-ink-900 max-sm:has-[[data-lesson]]:flex max-sm:has-[[data-lesson]]:h-dvh max-sm:has-[[data-lesson]]:flex-col">
      <header className="hide-typing on-night border-b border-white/15 bg-night-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1 sm:py-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="max-sm:hidden"><Wordmark width={96} variant="light" /></span>
            <span aria-hidden="true" className="h-7 w-px bg-white/25 max-sm:hidden" />
            <span className="flex items-center gap-1.5 font-display text-lg whitespace-nowrap"><Bolt size={22} />{N.name[lang]}</span>
          </div>
          <div className="flex items-center gap-1">
            <select aria-label={A.language[lang]} value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="min-h-11 rounded-full border border-white/30 bg-night-900 px-3 text-sm font-semibold">
              <option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option>
            </select>
            {state === "in" && <button type="button" className={`${btnGhost} text-white`} aria-expanded={leaving} onClick={() => setLeaving(!leaving)}>{A.leave[lang]}</button>}
          </div>
        </div>
      </header>
      <main className="max-sm:has-[[data-lesson]]:flex max-sm:has-[[data-lesson]]:min-h-0 max-sm:has-[[data-lesson]]:flex-1 max-sm:has-[[data-lesson]]:flex-col max-sm:has-[[data-lesson]]:overflow-y-auto">
        {leaving && state === "in" && (
          <section className={`${card} mx-auto my-5 max-w-4xl`}>
            <p className="max-w-prose">{A.leaveText[lang]}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => void leave()}>{A.leaveYes[lang]}</button>
              <button type="button" className={btnSecondary} onClick={() => setLeaving(false)}>{A.stay[lang]}</button>
            </div>
            <p role="status" className={failed ? "mt-3 text-sm font-semibold text-danger-600" : "sr-only"}>{failed ? A.leaveFailed[lang] : ""}</p>
          </section>
        )}
        {state === "loading" && <p role="status" className="p-8 text-center text-ink-700">{A.loading[lang]}</p>}
        {state === "offline" && <section className={`${card} mx-auto my-8 max-w-xl`}><p role="alert">{A.offline[lang]}</p><button type="button" className={`${btnPrimary} mt-4`} onClick={() => { setState("loading"); void ask().then(setState); }}>{A.retry[lang]}</button></section>}
        {state === "out" && <Entrance lang={lang} lost={lost} onIn={() => { setState("in"); window.scrollTo({ top: 0 }); }} />}
        {state === "in" && <Inside lang={lang} />}
      </main>
    </div>
  );
}

function Entrance({ lang, lost, onIn }: { lang: Lang; lost: boolean; onIn: () => void }) {
  const [code, setCode] = useState("");
  const [adult, setAdult] = useState(false);
  const [google, setGoogle] = useState(false);
  // Coming back: the answer given before stands, or entering again would erase the work it kept.
  const [keep, setKeep] = useState(() => allows("save"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!code.trim()) return setError(A.noCode[lang]);
    if (!adult || !google) return setError(A.tick[lang]);
    setBusy(true);
    try {
      const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code.trim(), adult, google }), signal: AbortSignal.timeout(20_000) });
      if (!res.ok) return setError((res.status === 403 || res.status === 400 ? A.badCode : res.status === 429 ? A.tooMany : A.offline)[lang]);
      prepareStorage();
      void setConsent("save", keep);
      onIn();
    } catch {
      setError(A.offline[lang]);
    } finally { setBusy(false); }
  };
  const tick = (label: string, on: boolean, set: (v: boolean) => void) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-ink-50 p-4">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-brand-500" />
      <span className="text-sm text-ink-900">{label}</span>
    </label>
  );
  return (
    <Night priority className="min-h-[calc(100dvh-4.5rem)]">
    <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[minmax(0,1fr)_27rem]">
    <div>
      <Tag>{N.tag[lang]}</Tag>
      <h1 className="mt-5 text-4xl leading-[1.12] sm:text-5xl">{N.line1[lang]} <span className="block text-sun-500">{N.line2[lang]}</span></h1>
      <p className="mt-5 max-w-[32rem] text-lg text-brand-100">{A.intro[lang]}</p>
    </div>
    <section className={`${card} text-ink-900`}>
      <h2 className="font-display text-2xl">{A.title[lang]}</h2>
      {lost && <div className="mt-4"><Note tone="warn">{A.access[lang]}</Note></div>}
      <form className="mt-6 space-y-4" noValidate onSubmit={(e) => void enter(e)}>
        <label className="block text-sm font-semibold">{A.code[lang]}
          <input value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="001-XXXXX-XXXXX" className={`${inputBase} mt-1 font-semibold uppercase tracking-wide`} />
        </label>
        <div className="space-y-2">
          {tick(A.adult[lang], adult, setAdult)}
          {tick(A.google[lang], google, setGoogle)}
          {tick(A.keep[lang], keep, setKeep)}
        </div>
        <p role="alert" className={error ? "text-sm font-semibold text-danger-600" : "sr-only"}>{error}</p>
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>{busy ? A.loading[lang] : A.enter[lang]}</button>
      </form>
    </section>
    </div>
    </Night>
  );
}

function Inside({ lang }: { lang: Lang }) {
  const [hub, setHubState] = useState<HubState>(() => { prepareStorage(); return loadHub(); });
  const setHub = useCallback((patch: Partial<HubState>) => setHubState((cur) => { const next = { ...cur, ...patch }; saveHub(next); return next; }), []);
  const saved = isGranted(useConsents(), "save");
  return (
    <AloneContext value={true}>
      <RevisionView lang={lang} hub={hub} setHub={setHub} notice={!saved && (
        <div role="note" className="hide-typing flex items-center justify-between gap-x-3 rounded-2xl bg-sun-50 px-3 text-xs sm:border sm:border-sun-300 sm:px-4 sm:py-1 sm:text-sm max-sm:has-[~[data-lesson]]:rounded-none">
          <span className="min-w-0 flex-1">{A.notKept[lang]}</span>
          <button type="button" className={`${btnGhost} -me-3 shrink-0 font-bold max-sm:max-w-36 max-sm:text-xs`} onClick={() => void setConsent("save", true)}>{A.keepNow[lang]}</button>
        </div>
      )} />
    </AloneContext>
  );
}
