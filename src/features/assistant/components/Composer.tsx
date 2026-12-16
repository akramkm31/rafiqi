"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { btnGhost } from "@/components/ui";

interface Props {
  lang: Lang;
  placeholder: string;
  onSubmit: (text: string) => void;
  canBack: boolean;
  onBack: () => void;
  canSkip: boolean;
  onSkip: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Extra control rendered in the action row (e.g. the mobile confidential-space button). */
  extra?: React.ReactNode;
  /** True while the assistant is reading the last message. */
  busy?: boolean;
}

/* Minimal typing for the (still prefixed) Web Speech API. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => Recognition;
const getCtor = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const SPEECH_LANG: Record<Lang, string> = { fr: "fr-FR", ar: "ar-DZ", en: "en-US" };

export function Composer({ lang, placeholder, onSubmit, canBack, onBack, canSkip, onSkip, inputRef, extra, busy = false }: Props) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const micOk = useSyncExternalStore(() => () => {}, () => !!getCtor(), () => false);

  const submit = () => {
    const v = text.trim();
    if (!v || busy) return;
    onSubmit(v);
    setText("");
  };

  const toggleMic = () => {
    if (listening) { rec.current?.stop(); return; }
    const C = getCtor();
    if (!C) return;
    const r = new C();
    r.lang = SPEECH_LANG[lang];
    r.interimResults = false;
    r.onresult = (e) => setText((cur) => `${cur} ${e.results[0][0].transcript}`.trim());
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <div className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">
      <div className="mx-auto w-full max-w-[760px]">
        <form
          onSubmit={(e) => { e.preventDefault(); submit(); }}
          className="flex items-center gap-2 rounded-2xl border border-ink-100 bg-white py-2 ps-5 pe-2 shadow-e3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30"
        >
          <label htmlFor="composer" className="sr-only">{placeholder}</label>
          <input
            id="composer"
            ref={inputRef}
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            enterKeyHint="send"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink-900 outline-none placeholder:text-ink-500 focus-visible:outline-none"
          />
          {micOk && (
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? t(lang, "c.micOn") : t(lang, "c.mic")}
              className={`grid size-11 shrink-0 place-items-center rounded-xl ${listening ? "bg-sun-500 text-ink-900" : "text-brand-700 hover:bg-brand-50"}`}
            >
              <Icon name="mic" size={22} />
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label={t(lang, "c.send")}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-sun-500 text-ink-900 transition-colors hover:bg-sun-600 disabled:bg-ink-100 disabled:text-ink-500"
          >
            <Icon name="send" size={22} />
          </button>
        </form>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1 text-sm">
          <button type="button" className={btnGhost} disabled={!canBack} onClick={onBack}>
            <Icon name="back" size={16} />
            {t(lang, "c.back")}
          </button>
          <span aria-hidden="true" className="text-ink-300">|</span>
          <button type="button" className={btnGhost} disabled={!canSkip} onClick={onSkip}>
            {t(lang, "c.skip")}
          </button>
          {extra}
        </div>
        <p className="text-center text-xs text-ink-500">{t(lang, "c.aiNote")}</p>
      </div>
    </div>
  );
}
