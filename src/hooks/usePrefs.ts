"use client";

import { useCallback, useEffect, useState } from "react";
import { defaultPrefs, loadPrefs, savePrefs } from "@/lib/storage";
import type { Prefs } from "@/lib/types";

/** Accessibility preferences: applied to <html> immediately, remembered on this device only. */
export function usePrefs() {
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs());

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.scale = String(prefs.scale);
    el.classList.toggle("hc", prefs.contrast);
    el.classList.toggle("dys", prefs.dyslexia);
    el.classList.toggle("rm", prefs.reduceMotion);
  }, [prefs]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((cur) => {
      const next = { ...cur, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    savePrefs(defaultPrefs);
    setPrefsState(defaultPrefs);
  }, []);

  const reducedBySystem =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  return { prefs, setPrefs, reset, reduceMotion: prefs.reduceMotion || !!reducedBySystem };
}
