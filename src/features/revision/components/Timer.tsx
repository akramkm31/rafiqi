"use client";

import { useEffect, useState } from "react";
import { btnGhost, btnSecondary, inputBase } from "@/components/ui";
import { Section } from "@/features/hub/kit";
import { readKept, writeKept } from "@/lib/keep";
import type { Lang } from "@/lib/types";
import { clock, newTimer, pause, PRESETS, remaining, start, type Timer as State } from "../study";
import { S } from "../texts";

const KEY = "rafiqi.timer.v1";
function load(): State {
  try {
    const t = JSON.parse(readKept(KEY) ?? "") as State;
    return PRESETS[t.preset] ? t : newTimer();
  } catch { return newTimer(); }
}

/** Work then break. It never starts the next one by itself: the student decides. */
export function Timer({ lang }: { lang: Lang }) {
  const [timer, setTimer] = useState<State>(load);
  const [now, setNow] = useState(() => Date.now());
  const left = remaining(timer, now), running = !!timer.endsAt && left > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);
  const set = (t: State) => { setNow(Date.now()); setTimer(t); writeKept(KEY, JSON.stringify(t)); };
  return (
    <Section title={S.timer[lang]}>
      <p className="text-sm font-semibold text-ink-500">{(timer.rest ? S.rest : S.work)[lang]}</p>
      <p className="font-display text-5xl font-semibold tabular-nums" dir="ltr" role="timer">{clock(left)}</p>
      <p role="status" className="min-h-5 text-sm font-semibold text-success-600">{left === 0 ? (timer.rest ? S.restOver : S.workOver)[lang] : ""}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {left > 0 && <button type="button" className={btnSecondary} onClick={() => set(running ? pause(timer, Date.now()) : start(timer, Date.now()))}>{(running ? S.pause : S.start)[lang]}</button>}
        {left === 0 && <button type="button" className={btnSecondary} onClick={() => set(start(newTimer(timer.preset, !timer.rest), Date.now()))}>{(timer.rest ? S.startWork : S.startRest)[lang]}</button>}
        <button type="button" className={btnGhost} onClick={() => set(newTimer(timer.preset))}>{S.reset[lang]}</button>
        <label className="sr-only" htmlFor="rv-preset">{S.rhythm[lang]}</label>
        <select id="rv-preset" value={timer.preset} onChange={(e) => set(newTimer(Number(e.target.value)))} className={`${inputBase} w-auto`}>
          {PRESETS.map(([w, r], i) => <option key={w} value={i}>{w} / {r} min</option>)}
        </select>
      </div>
    </Section>
  );
}
