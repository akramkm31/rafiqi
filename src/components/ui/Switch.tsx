"use client";

import { useId } from "react";

export function Switch({ checked, onChange, label, note, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; note?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <span id={`${id}-l`} className="text-base font-semibold">{label}</span>
        {note && <p className="text-sm text-ink-500">{note}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative after:absolute after:-inset-2 h-8 w-14 shrink-0 rounded-full border-2 transition-colors disabled:opacity-50 ${checked ? "border-brand-500 bg-brand-500" : "border-ink-300 bg-ink-100"}`}
      >
        <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow-e1 transition-[inset-inline-start] ${checked ? "start-[calc(100%-1.625rem)]" : "start-0.5"}`} />
      </button>
    </div>
  );
}
