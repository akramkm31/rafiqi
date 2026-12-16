"use client";

import { useSyncExternalStore } from "react";
import { t } from "@/i18n/copy";
import type { Lang, Prefs } from "@/lib/types";
import { Icon } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import { btnSecondary } from "@/components/ui";

export function A11yPanel({ lang, prefs, setPrefs, reset, onClose }: { lang: Lang; prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void; reset: () => void; onClose: () => void }) {
  const canSpeak = useSyncExternalStore(() => () => {}, () => typeof speechSynthesis !== "undefined", () => false);
  return (
    <div className="flex min-h-full flex-col p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">{t(lang, "x.title")}</h2>
          <p className="mt-1 text-sm text-ink-500">{t(lang, "x.sub")}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t(lang, "x.close")} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink-50">
          <Icon name="x" size={22} />
        </button>
      </header>

      <div className="mt-5">
        <p id="size-label" className="text-base font-semibold">{t(lang, "x.size")}</p>
        <div role="radiogroup" aria-labelledby="size-label" className="mt-2 grid grid-cols-3 gap-2">
          {([100, 125, 150] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={prefs.scale === s}
              onClick={() => setPrefs({ scale: s })}
              className={`min-h-12 rounded-2xl border-2 font-semibold ${prefs.scale === s ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 bg-white"}`}
            >
              <span style={{ fontSize: `${s / 100}rem` }} aria-hidden="true">A</span>
              <span className="sr-only">{s}%</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 divide-y divide-ink-100">
        <Switch checked={prefs.contrast} onChange={(v) => setPrefs({ contrast: v })} label={t(lang, "x.contrast")} />
        <Switch checked={prefs.dyslexia} onChange={(v) => setPrefs({ dyslexia: v })} label={t(lang, "x.dys")} />
        <Switch checked={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} label={t(lang, "x.motion")} />
        <Switch
          checked={prefs.readAloud && canSpeak}
          onChange={(v) => setPrefs({ readAloud: v })}
          label={t(lang, "x.read")}
          disabled={!canSpeak}
          note={canSpeak ? undefined : t(lang, "x.readUnsupported")}
        />
      </div>

      <div className="mt-auto pt-6">
        <button type="button" className={`${btnSecondary} w-full`} onClick={reset}>{t(lang, "x.reset")}</button>
      </div>
    </div>
  );
}
