"use client";

import { useState } from "react";
import { btnGhost, btnSecondary, inputBase } from "@/components/ui";
import { areaBase, c, Field, newId, Pill } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import type { Revision } from "../state";
import { reviewOrder, type Card, type Priority } from "../study";
import { S } from "../texts";

/** One module's notions, own cards and last sheet. Everything here is written by the student. */
export function ModuleStudy({ lang, moduleId, name, r, save }: { lang: Lang; moduleId: string; name: string; r: Revision; save: (p: Partial<Revision>) => void }) {
  const [notion, setNotion] = useState("");
  const [priority, setPriority] = useState<Priority>(1);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [review, setReview] = useState<{ ids: string[]; shown: boolean }>();
  const notions = r.notions.filter((n) => n.moduleId === moduleId).sort((a, b) => a.priority - b.priority);
  const cards = r.cards.filter((x) => x.moduleId === moduleId);
  const current = review && cards.find((x) => x.id === review.ids[0]);
  const sheet = r.sheets[moduleId] ?? "";

  const answer = (known: boolean) => {
    save({ cards: r.cards.map((x) => (x.id === current!.id ? { ...x, known } : x)) });
    setReview(review!.ids.length > 1 ? { ids: review!.ids.slice(1), shown: false } : undefined);
  };

  const print = () => {
    const w = window.open("", "_blank", "width=700,height=800");
    if (!w) return;
    // Written as text, never as HTML: what the student typed stays text.
    const title = w.document.createElement("h1"), body = w.document.createElement("pre");
    title.textContent = name;
    body.textContent = [sheet, ...notions.map((n) => `• ${n.name}`)].join("\n");
    body.style.cssText = "white-space:pre-wrap;font:14px/1.5 system-ui";
    w.document.body.dir = lang === "ar" ? "rtl" : "ltr";
    w.document.body.append(title, body);
    w.print();
  };

  return (
    <details className="mt-3 border-t border-ink-100 pt-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-brand-700">{S.prepare[lang]} <span className="sr-only">{name}</span></summary>

      <h4 className="mt-2 font-semibold">{S.notions[lang]}</h4>
      <p className="text-sm text-ink-500">{S.notionsText[lang]}</p>
      <ul className="mt-1">
        {notions.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2"><span dir="auto">{n.name}</span><Pill tone={n.priority === 1 ? "sun" : "ink"}>{S.priorities[n.priority][lang]}</Pill></span>
            <button type="button" className={btnGhost} onClick={() => save({ notions: r.notions.filter((x) => x.id !== n.id) })}>{c(lang, "remove")}<span className="sr-only"> {n.name}</span></button>
          </li>
        ))}
      </ul>
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!notion.trim()) return; save({ notions: [...r.notions, { id: newId(), moduleId, name: notion.trim(), priority }] }); setNotion(""); }}>
        <input aria-label={S.notionName[lang]} placeholder={S.notionName[lang]} maxLength={80} value={notion} onChange={(e) => setNotion(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
        <select aria-label={S.priority[lang]} value={priority} onChange={(e) => setPriority(Number(e.target.value) as Priority)} className={`${inputBase} w-auto`}>
          {([1, 2, 3] as const).map((p) => <option key={p} value={p}>{S.priorities[p][lang]}</option>)}
        </select>
        <button type="submit" className={btnSecondary} disabled={!notion.trim()}>{c(lang, "add")}</button>
      </form>

      <h4 className="mt-4 font-semibold">{S.cards[lang]}</h4>
      {current ? (
        <div className="mt-1 rounded-2xl bg-ink-50 p-4" aria-live="polite">
          <p className="font-semibold whitespace-pre-wrap" dir="auto">{current.front}</p>
          {review!.shown ? (
            <>
              <p className="mt-2 whitespace-pre-wrap" dir="auto">{current.back}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnSecondary} onClick={() => answer(true)}>{S.knew[lang]}</button>
                <button type="button" className={btnSecondary} onClick={() => answer(false)}>{S.notYet[lang]}</button>
              </div>
            </>
          ) : <button type="button" className={`${btnSecondary} mt-3`} onClick={() => setReview({ ...review!, shown: true })}>{S.show[lang]}</button>}
          <button type="button" className={`${btnGhost} mt-2`} onClick={() => setReview(undefined)}>{S.stop[lang]}</button>
        </div>
      ) : cards.length > 0 && (
        <>
          <button type="button" className={btnSecondary} onClick={() => setReview({ ids: reviewOrder(cards).map((x: Card) => x.id), shown: false })}>{S.review[lang]} ({cards.length})</button>
          <ul className="mt-1">
            {cards.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2">
                <span dir="auto">{x.front}</span>
                <button type="button" className={btnGhost} onClick={() => save({ cards: r.cards.filter((y) => y.id !== x.id) })}>{c(lang, "remove")}<span className="sr-only"> {x.front}</span></button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!front.trim() || !back.trim()) return; save({ cards: [...r.cards, { id: newId(), moduleId, front: front.trim(), back: back.trim() }] }); setFront(""); setBack(""); }}>
        <input aria-label={S.question[lang]} placeholder={S.question[lang]} maxLength={300} value={front} onChange={(e) => setFront(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
        <input aria-label={S.answerSide[lang]} placeholder={S.answerSide[lang]} maxLength={600} value={back} onChange={(e) => setBack(e.target.value)} className={`${inputBase} min-w-0 flex-1`} />
        <button type="submit" className={btnSecondary} disabled={!front.trim() || !back.trim()}>{S.addCard[lang]}</button>
      </form>

      <div className="mt-4">
        <Field label={S.sheet[lang]} hint={S.sheetHint[lang]}>
          <textarea rows={5} maxLength={4000} dir="auto" value={sheet} onChange={(e) => save({ sheets: { ...r.sheets, [moduleId]: e.target.value } })} className={areaBase} />
        </Field>
        <button type="button" className={btnGhost} disabled={!sheet.trim() && !notions.length} onClick={print}>{S.print[lang]}</button>
      </div>
    </details>
  );
}
