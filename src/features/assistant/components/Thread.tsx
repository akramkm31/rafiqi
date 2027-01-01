"use client";

import { useEffect, useRef, useState } from "react";
import { t, type CopyKey } from "@/i18n/copy";
import { choiceLabel } from "@/features/assistant/flow";
import type { Lang, Message } from "@/lib/types";
import { Dots } from "@/components/ui/Brand";

interface Props {
  messages: Message[];
  lang: Lang;
  reduceMotion: boolean;
  readAloud: boolean;
  /** Changes whenever the expected answer changes (drives focus and scrolling). */
  widgetKey: string;
  widget: React.ReactNode;
  focusFallback: () => void;
  /** True while a dialog is open: never steal focus from it. */
  paused: boolean;
  /** A message the assistant is still reading: shown with the typing dots. */
  pendingText?: string;
}

const SPEECH_LANG: Record<Lang, string> = { fr: "fr-FR", ar: "ar-DZ", en: "en-US" };

export function Thread({ messages, lang, reduceMotion, readAloud, widgetKey, widget, focusFallback, paused, pendingText }: Props) {
  // Messages restored from storage are shown at once; only new ones get the "typing" beat.
  const [shown, setShown] = useState(messages.length);
  const visible = Math.min(shown, messages.length);
  const settled = visible === messages.length;
  const list = useRef<HTMLOListElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);

  // Reveal queued messages one by one (assistant ones after a short typing indicator).
  useEffect(() => {
    if (shown > messages.length) {
      const id = setTimeout(() => setShown(messages.length), 0);
      return () => clearTimeout(id);
    }
    if (shown === messages.length) return;
    const next = messages[shown];
    const delay = next.from === "assistant" && !reduceMotion && shown > 0 ? 600 : 0;
    const id = setTimeout(() => setShown((s) => s + 1), delay);
    return () => clearTimeout(id);
  }, [shown, messages, reduceMotion]);

  // The question comes to the top, with its answers under it: at the bottom, a long list would hide what is asked.
  useEffect(() => {
    const said = [...(list.current?.querySelectorAll<HTMLElement>("[data-from]") ?? [])];
    const mine = said.findLastIndex((x) => x.dataset.from === "user");
    if (mine >= 0) (said[mine + 1] ?? said[mine]).scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [visible, settled, widgetKey, reduceMotion, pendingText]);

  // Move focus to the new question's first control (or the composer for free-text questions).
  useEffect(() => {
    if (!settled || paused) return;
    const id = setTimeout(() => {
      const first = widgetRef.current?.querySelector<HTMLElement>("input, select, button:not([disabled])");
      if (first) first.focus({ preventScroll: true });
      else focusFallback();
    }, 80);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, widgetKey, paused]);

  const textOf = (m: Message): string => {
    if (m.from === "assistant") {
      return [{ key: m.key, vars: m.vars }, ...(m.parts ?? [])].map((p) => t(lang, p.key as CopyKey, p.vars)).join(" ");
    }
    if (m.kind === "text") return m.text;
    return m.values.map((v) => choiceLabel(m.step, v, lang)).join(", ");
  };

  // Read the newest assistant message aloud when the user turned that on.
  const lastShown = messages[visible - 1];
  const lastText = lastShown?.from === "assistant" ? textOf(lastShown) : "";
  useEffect(() => {
    if (!readAloud || !lastText || typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lastText);
    u.lang = SPEECH_LANG[lang];
    speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readAloud, lastText]);

  const shownMessages = messages.slice(0, visible);

  return (
    <div className="flex w-full flex-col gap-3 pb-4 pt-3">
      <ol ref={list} role="log" aria-live="polite" aria-relevant="additions" aria-label={t(lang, "ft.assistant")} className="flex flex-col gap-2.5">
        {shownMessages.map((m, i) => {
          const prev = shownMessages[i - 1];
          const mine = m.from === "user";
          const firstOfGroup = !mine && prev?.from !== "assistant";
          return (
            <li
              key={m.id}
              data-from={m.from}
              className={`flex scroll-mt-4 items-end gap-2 motion-safe:animate-msg-in ${mine ? "justify-end" : ""} ${firstOfGroup && i > 0 ? "mt-2" : ""}`}
            >
              {!mine && (
                <span className="flex w-8 shrink-0 items-end pb-1">
                  {firstOfGroup && <Dots size={30} />}
                </span>
              )}
              <p
                data-bubble
                dir="auto"
                className={`max-w-[85%] text-[1.0625rem] leading-snug sm:max-w-[78%] ${
                  mine
                    ? "rounded-2xl rounded-ee-md bg-brand-500 px-4 py-3 font-semibold text-white"
                    : `rounded-2xl rounded-es-md border border-ink-100 bg-white px-4 py-3 shadow-e1 ${m.strong ? "font-bold" : ""}`
                }`}
              >
                {textOf(m)}
              </p>
            </li>
          );
        })}
        {!settled && messages[visible]?.from === "assistant" && (
          <li className="flex items-end gap-2" role="status">
            <span className="flex w-8 shrink-0 items-end pb-1">
              {shownMessages[shownMessages.length - 1]?.from !== "assistant" && <Dots size={30} />}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-2xl rounded-es-md border border-ink-100 bg-white px-4 py-4 shadow-e1" data-bubble>
              <span className="sr-only">{t(lang, "c.typing")}</span>
              {[0, 1, 2].map((d) => (
                <span key={d} aria-hidden="true" className="size-2 rounded-full bg-brand-500 motion-safe:animate-dot" style={{ animationDelay: `${d * 150}ms` }} />
              ))}
            </span>
          </li>
        )}
        {pendingText && (
          <>
            <li data-from="user" className="flex scroll-mt-4 items-end justify-end gap-2">
              <p data-bubble dir="auto" className="max-w-[85%] rounded-2xl rounded-ee-md bg-brand-500 px-4 py-3 text-white text-[1.0625rem] leading-snug sm:max-w-[78%]">
                {pendingText}
              </p>
            </li>
            <li className="ps-12 text-sm text-ink-500" role="status">{t(lang, "c.typing")}…</li>
          </>
        )}
      </ol>

      {settled && widget && (
        <div ref={widgetRef} className="motion-safe:animate-msg-in" key={widgetKey}>
          {widget}
        </div>
      )}
    </div>
  );
}
