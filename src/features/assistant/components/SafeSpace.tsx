"use client";

import { useRef, useState } from "react";
import { t, type CopyKey } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { ConfidentialReport } from "@/features/support/components/ConfidentialReport";

type Opt = "talk" | "orient" | "report" | "keep";
const OPTS: Opt[] = ["talk", "orient", "report", "keep"];

/**
 * Confidential space. Deliberately calm: no amber, no animation, no emoji, no analytics.
 * Nothing is stored on the device, and the text disappears on close or quick exit. It leaves the
 * page only through the report form, after an explicit confirmation. Orientation is announced as
 * "not available yet" instead of pretending to work.
 */
export function SafeSpace({ open, lang, onClose }: { open: boolean; lang: Lang; onClose: () => void }) {
  const [text, setText] = useState("");
  const [opt, setOpt] = useState<Opt | null>(null);
  const [hint, setHint] = useState(false);
  const lastEsc = useRef(0);

  const quickExit = () => {
    setText("");
    // replace(): the safe space is removed from history so "Back" doesn't return to it.
    window.location.replace("https://www.google.com");
  };

  const close = () => {
    setText("");
    setOpt(null);
    setHint(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      label={t(lang, "s.title")}
      variant="full"
      className="bg-calm-bg"
      onEscape={() => {
        const now = Date.now();
        if (now - lastEsc.current < 1500) quickExit();
        else { lastEsc.current = now; setHint(true); }
        return true; // never close on a single Esc: a stray key press must not expose the screen
      }}
    >
      <div className="flex min-h-full flex-col p-5 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-white text-calm-accent"><Icon name="shield" size={24} /></span>
            <h2 className="font-display text-2xl font-semibold">{t(lang, "s.title")}</h2>
          </div>
          <button
            type="button"
            onClick={quickExit}
            className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-4 font-semibold text-ink-900 hover:bg-ink-900 hover:text-white"
          >
            <Icon name="x" size={18} />
            {t(lang, "s.quit")}
          </button>
        </header>
        <p className={`mt-2 text-sm ${hint ? "font-semibold text-ink-900" : "text-ink-500"}`} role="status">{t(lang, "s.quitHint")}</p>

        <p className="mt-5 rounded-3xl border border-calm-line bg-white p-4 text-[1.0625rem] leading-snug">{t(lang, "s.banner")}</p>
        <p className="mt-3 font-semibold text-calm-accent">{t(lang, "s.believe")}</p>

        <div className="mt-4">
          <label htmlFor="safe-text" className="mb-1.5 block text-sm font-semibold text-ink-700">{t(lang, "s.label")}</label>
          <textarea
            id="safe-text"
            dir="auto"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t(lang, "s.placeholder")}
            autoComplete="off"
            spellCheck={false}
            className="w-full resize-y rounded-3xl border border-calm-line bg-white p-4 text-base placeholder:text-ink-500 focus:border-calm-accent"
          />
          {text && (
            <button type="button" onClick={() => setText("")} className="mt-1 min-h-11 text-sm font-semibold text-calm-accent underline underline-offset-4">
              {t(lang, "s.clear")}
            </button>
          )}
        </div>

        <h3 className="mt-5 font-display text-lg font-semibold">{t(lang, "s.optTitle")}</h3>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2" role="group" aria-label={t(lang, "s.optTitle")}>
          {OPTS.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={opt === o}
              onClick={() => setOpt(o)}
              className={`min-h-14 rounded-2xl border bg-white px-4 py-2 text-start font-semibold transition ${opt === o ? "border-calm-accent ring-2 ring-calm-accent" : "border-calm-line hover:border-calm-accent"}`}
            >
              {t(lang, `s.opt.${o}` as CopyKey)}
            </button>
          ))}
        </div>

        {opt && (
          <div className="mt-3 rounded-3xl border border-calm-line bg-white p-4" role="status">
            <p>{t(lang, `s.opt.${opt}.res` as CopyKey)}</p>
          </div>
        )}

        {opt === "report" && <ConfidentialReport lang={lang} text={text} onSent={() => setText("")} />}

        {opt === "orient" && <Urgent lang={lang} />}
        {opt !== "orient" && (
          <details className="mt-3 rounded-3xl border border-calm-line bg-white p-4">
            <summary className="cursor-pointer font-semibold">{t(lang, "s.urgent.title")}</summary>
            <Urgent lang={lang} bare />
          </details>
        )}

        <section className="mt-5 rounded-3xl bg-white/70 p-4" aria-labelledby="guar">
          <h3 id="guar" className="font-semibold">{t(lang, "s.guar.title")}</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-700">
            {(["s.guar.1", "s.guar.2", "s.guar.3"] as const).map((k) => (
              <li key={k} className="flex gap-2"><Icon name="check" size={18} className="mt-0.5 shrink-0 text-calm-accent" />{t(lang, k)}</li>
            ))}
          </ul>
        </section>

        <div className="mt-auto pt-6">
          <button type="button" onClick={close} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-calm-accent px-6 font-semibold text-white hover:bg-brand-700 sm:w-auto">
            <Icon name="back" size={18} />
            {t(lang, "s.close")}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Algerian emergency numbers: police 17, civil protection 14, gendarmerie 1055.
 * TODO(before launch): have a local partner verify these and add the university's own listening cell.
 */
function Urgent({ lang, bare }: { lang: Lang; bare?: boolean }) {
  const nums: { n: string; k: CopyKey }[] = [
    { n: "17", k: "s.urgent.17" },
    { n: "14", k: "s.urgent.14" },
    { n: "1055", k: "s.urgent.1055" },
  ];
  return (
    <div className={bare ? "mt-3" : "mt-3 rounded-3xl border border-calm-line bg-white p-4"}>
      {!bare && <h3 className="font-semibold">{t(lang, "s.urgent.title")}</h3>}
      <p className="mt-1 text-sm text-ink-700">{t(lang, "s.urgent.sub")}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {nums.map((x) => (
          <li key={x.n}>
            <a href={`tel:${x.n}`} className="flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-calm-line px-4 hover:border-calm-accent">
              <span className="text-sm">{t(lang, x.k)}</span>
              <span dir="ltr" className="font-display text-xl font-semibold">{x.n}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
