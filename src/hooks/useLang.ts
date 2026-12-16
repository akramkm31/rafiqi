"use client";

import { useCallback, useSyncExternalStore } from "react";
import { detectLang, LANG_KEY } from "@/lib/storage";
import type { Lang } from "@/lib/types";

const EVENT = "rafiqi-lang";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};

/** Language preference shared by the public pages (stored on this device). Server render = French. */
export function useLang(): [Lang, (l: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, () => detectLang(), () => "fr" as Lang);
  const set = useCallback((l: Lang) => {
    try { localStorage.setItem(LANG_KEY, l); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [lang, set];
}
