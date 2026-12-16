"use client";

import { useEffect, useState } from "react";
import { L } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";

type Item = { id: string; title: string; body: string; at: string };
const HEAD = L("Annonces de l'administration", "Announcements", "إعلانات الإدارة");

/** The team's latest announcements. Draws nothing when there are none or the server can't be reached. */
export function Announcements({ lang }: { lang: Lang }) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const ctl = new AbortController();
    fetch("/api/desk", { signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ announcements: Item[] }>) : Promise.reject(new Error(`announcements ${r.status}`))))
      .then((d) => setItems(d.announcements.slice(0, 3)))
      .catch((e) => { if (!ctl.signal.aborted) console.warn(e); });
    return () => ctl.abort();
  }, []);
  if (items.length === 0) return null;
  return (
    <section aria-label={HEAD[lang]} className="space-y-2">
      {items.map((a) => (
        <article key={a.id} className="flex items-start gap-3 rounded-3xl border border-sun-300 bg-sun-50 p-4">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-sun-500 text-xl">📢</span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold leading-tight" dir="auto">{a.title}</h2>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-700" dir="auto">{a.body}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
