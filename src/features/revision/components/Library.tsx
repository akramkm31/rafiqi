"use client";

import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { card, Note } from "@/features/hub/kit";
import { allows } from "@/lib/consents";
import type { Lang } from "@/lib/types";
import { useAlone } from "../alone";
import { ltr } from "../names";
import type { Revision } from "../state";
import { A, B, K, U } from "../texts";
import type { DocKind, Source } from "../tutor";
import { FileButton } from "./Chat";
import { useAiOpen } from "./FileRead";
import { fill, Thinking } from "./TutorParts";
import type { useDocs } from "./useDocs";
import type { Folders } from "./useFolders";
import type { StudyModule } from "./useTutor";

const KINDS: DocKind[] = ["course", "td", "td_solution", "other"];
const size = (n: number) => (n < 100_000 ? `${Math.max(1, Math.round(n / 1000))} Ko` : `${(n / 1_000_000).toFixed(1).replace(".", ",")} Mo`);

/** One folder per module, always open to changes: files are sorted by their name, and read as soon as they arrive. */
export function Library({ lang, r, change, store, folders, modules, current, onCurrent, onFiles, onStudy }: {
  lang: Lang; r: Revision; change: (f: (r: Revision) => Revision) => void; store: ReturnType<typeof useDocs>; folders: Folders;
  modules: StudyModule[]; current: string; onCurrent: (id: string) => void; onFiles: (files: File[]) => void; onStudy: () => void;
}) {
  const open = useAiOpen(), alone = useAlone();
  const mod = modules.find((m) => m.id === current);
  const course = r.courses[current];
  const mine = store.docs.filter((d) => d.moduleId === current);
  const here = new Set(mine.map((d) => d.id)), read = new Set(course?.sources?.map((s) => s.id));
  /** Read on another day, and not on the device any more. */
  const gone = course?.sources?.filter((s) => !here.has(s.id)) ?? [];
  const busy = folders.busy[current], note = folders.notes[current];
  const left = mine.filter((d) => !read.has(d.id)).length;
  const status = (id: string) => (folders.busy[id] ? "waiting" : r.courses[id] ? "ready" : store.docs.some((d) => d.moduleId === id) ? "waiting" : "empty") as keyof typeof B.states;

  const sources = (f: (s: Source[]) => Source[]) => change((r) => { const x = r.courses[current]; return x?.sources ? { ...r, courses: { ...r.courses, [current]: { ...x, sources: f(x.sources) } } } : r; });
  const remove = (id: string) => { store.remove((d) => d.id === id); sources((s) => s.filter((x) => x.id !== id)); };
  const kind = (id: string, k: DocKind) => { store.setKind(id, k); sources((s) => s.map((x) => (x.id === id ? { ...x, kind: k } : x))); };

  return (
    <div className="space-y-5">
      <div role="group" aria-label={B.folders[lang]} className="-mx-1 flex gap-2 overflow-x-auto p-1">
        {modules.map((m) => {
          const s = status(m.id), on = m.id === mod?.id;
          return (
            <button key={m.id} type="button" aria-pressed={on} onClick={() => onCurrent(m.id)}
              className={`min-w-40 shrink-0 rounded-2xl border-2 px-4 py-3 text-start ${on ? "border-brand-500 bg-brand-50" : "border-transparent bg-white shadow-e1 hover:border-brand-200"}`}>
              <span className="block font-semibold"><bdi>{m.name}</bdi></span>
              <span className={`mt-0.5 flex items-center gap-1 text-sm ${s === "ready" ? "text-success-600" : "text-ink-500"}`}>{s === "ready" && <Icon name="check" size={14} />}{B.states[s][lang]}</span>
            </button>
          );
        })}
        <button type="button" aria-pressed={!mod} onClick={() => onCurrent("")} className={`flex min-w-36 shrink-0 items-center gap-2 rounded-2xl border-2 px-4 py-3 font-semibold text-brand-700 ${mod ? "border-dashed border-brand-200" : "border-brand-500 bg-brand-50"}`}><Icon name="plus" size={18} />{K.newModule[lang]}</button>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="font-display text-2xl font-semibold"><bdi>{mod?.name ?? K.newModule[lang]}</bdi></h2>
          {mod?.exam && <p className="text-sm text-ink-500 first-letter:uppercase">{mod.exam}</p>}
        </div>
        <p className="mt-1 mb-4 max-w-prose text-ink-700">{K.allFiles[lang]}</p>
        {open === false ? <Note>{U.closed[lang]}</Note> : <FileButton wide lang={lang} label={K.attach[lang]} onFiles={onFiles} />}

        {(gone.length > 0 || mine.length > 0) && (
          <ul className="mt-4 divide-y divide-ink-100">
            {[...gone.map((s) => ({ ...s, size: 0 })), ...mine].map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 py-2">
                <Icon name="doc" size={20} className="shrink-0 text-brand-700" />
                <span className="min-w-0 flex-1 basis-40"><span className="block truncate font-semibold"><bdi>{d.name}</bdi></span><span className="flex items-center gap-1 text-sm text-ink-500">{read.has(d.id) && <Icon name="check" size={14} className="text-success-600" />}{(d.size === 0 ? B.readGone : read.has(d.id) ? B.readOnce : B.isNew)[lang]}{d.size > 0 && ` · ${ltr(size(d.size))}`}</span></span>
                <select aria-label={`${K.kind[lang]} : ${d.name}`} value={d.kind} disabled={!!busy} onChange={(e) => kind(d.id, e.target.value as DocKind)} className="h-11 rounded-xl border border-ink-300 bg-white px-2 text-sm font-semibold">
                  {KINDS.map((k) => <option key={k} value={k}>{U.kinds[k][lang]}</option>)}
                </select>
                <button type="button" disabled={!!busy} aria-label={`${U.remove[lang]} ${d.name}`} onClick={() => remove(d.id)} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-ink-50"><Icon name="x" size={18} /></button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 space-y-3">
          {busy && <div className="rounded-2xl bg-brand-50 p-4"><Thinking text={busy} /><p className="mt-1 text-sm text-ink-500">{K.mayStay[lang]}</p></div>}
          <p role="status" className={note ? "text-sm font-semibold text-danger-600" : "sr-only"}>{note}</p>
          {!busy && left > 0 && <button type="button" className={btnSecondary} onClick={() => void folders.reread(current)}>{K.tryAgain[lang]}</button>}
          {course && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={btnPrimary} onClick={onStudy}><Icon name="chat" size={20} />{K.toChat[lang]}</button>
              <p className="text-sm text-ink-700">{fill(K.ready[lang], { n: course.notions.length })}</p>
            </div>
          )}
          {course && !busy && mine.length > 0 && !left && (
            <div className="border-t border-ink-100 pt-2"><button type="button" className={`${btnGhost} -ms-3`} onClick={() => void folders.reread(current, true)}>{K.reread[lang]}</button><p className="text-sm text-ink-500">{K.rereadText[lang]}</p></div>
          )}
        </div>
      </section>

      <Note tone="warn">{(alone ? A.sent : U.essai)[lang]}</Note>
      {((!alone && !allows("save")) || store.unkept) && <Note tone="warn">{(store.unkept ? B.noRoom : B.notKept)[lang]}</Note>}
    </div>
  );
}
