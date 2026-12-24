"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { btnSecondary } from "@/components/ui";
import { tc } from "@/i18n/copyCare";
import { useDemo } from "@/lib/store3";
import type { Lang } from "@/lib/types";
import { ShowCard } from "@/features/sos/components/ShowCard";

/** National emergency numbers. TODO(before launch): have a local partner confirm these and add the university's own listening cell. */
export const EMERGENCY = [
  { n: "17", k: "u.police" as const },
  { n: "14", k: "u.civil" as const },
  { n: "1055", k: "u.gendarmerie" as const },
];

export function SosButton({ lang, className = "" }: { lang: Lang; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={tc(lang, "sos.title")}
        className={`fixed z-40 grid size-14 place-items-center rounded-full bg-danger-600 font-display text-base sm:size-16 sm:text-lg font-semibold text-white shadow-e3 ring-4 ring-white hover:opacity-90 ${className}`}
      >
        {tc(lang, "sos.btn")}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={tc(lang, "sos.title")} variant="full" className="bg-white">
        <SosPanel lang={lang} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function SosPanel({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const [demo] = useDemo();
  const [showCard, setShowCard] = useState(false);
  const c = demo.safety;

  const row = "flex min-h-16 w-full items-center gap-4 rounded-3xl border-2 p-4 text-start font-display text-xl font-semibold";

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col gap-4 p-5 sm:p-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl font-semibold text-danger-600">{tc(lang, "sos.title")}</h2>
          <p className="mt-1 text-lg text-ink-700">{tc(lang, "sos.sub")}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={tc(lang, "sos.close")} className="grid size-12 place-items-center rounded-full hover:bg-ink-50"><Icon name="x" size={26} /></button>
      </header>

      {/* There is no "alert the team" button: nobody is on call to answer it. */}
      <p role="note" className="rounded-2xl border border-sun-300 bg-sun-50 px-4 py-3 text-sm font-semibold">{tc(lang, "sos.note")}</p>

      <ul className="grid gap-3">
        {EMERGENCY.map((e) => (
          <li key={e.n}>
            <a href={`tel:${e.n}`} className={`${row} border-danger-600 bg-danger-100 text-danger-600`}>
              <Icon name="chat" size={28} />
              <span className="flex-1">{tc(lang, "u.call", { n: e.n })}<span className="block text-sm font-normal text-ink-700">{tc(lang, e.k)}</span></span>
              <span dir="ltr" className="text-3xl">{e.n}</span>
            </a>
          </li>
        ))}
      </ul>

      {c.contactPhone ? (
        <a href={`sms:${c.contactPhone}?body=${encodeURIComponent("SOS — j'ai besoin d'aide / I need help / أحتاج مساعدة")}`} className={`${row} border-ink-300 bg-white`}>
          <Icon name="people" size={28} />
          <span>{tc(lang, "sos.contact", { name: c.contactName || c.contactPhone })}</span>
        </a>
      ) : (
        <button type="button" onClick={() => setShowCard(true)} className={`${row} border-ink-300 bg-white`}>
          <Icon name="plus" size={28} /><span>{tc(lang, "sos.noContact")}</span>
        </button>
      )}

      <button type="button" onClick={() => setShowCard((v) => !v)} aria-expanded={showCard} className={btnSecondary}>{tc(lang, "sos.show")}</button>
      {showCard && <ShowCard lang={lang} />}
    </div>
  );
}
