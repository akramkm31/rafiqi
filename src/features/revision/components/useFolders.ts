"use client";

import { useRef, useState } from "react";
import { newId } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import type { Revision } from "../state";
import { B, K, U } from "../texts";
import { batches, courseFrom, kindOf, mergeCourse, type AnalysisIn } from "../tutor";
import { errorText, TUTOR_URL } from "./FileRead";
import { fill } from "./TutorParts";
import { base64, DOC_TYPES, shrink, type useDocs } from "./useDocs";

/** What one request to the AI can hold, before base64. More files make more requests, so their number has no limit. */
const MAX_BYTES = 14_000_000;

/**
 * Reads the files of each module and draws its notions. Only files not read yet are sent, so adding a TD is quick and
 * keeps everything. Each request is saved when it is done: after a failure, the rest alone is read again.
 */
export function useFolders({ lang, read, change, store }: { lang: Lang; read: () => Revision; change: (f: (r: Revision) => Revision) => void; store: ReturnType<typeof useDocs> }) {
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const running = useRef(new Set<string>());
  const say = (id: string, text: string) => setNotes((n) => ({ ...n, [id]: text }));

  const unread = (id: string) => {
    const known = new Set(read().courses[id]?.sources?.map((s) => s.id));
    return store.list().filter((d) => d.moduleId === id && !known.has(d.id));
  };

  /** Resolves to the module's title in the documents, or undefined when nothing could be drawn from them. */
  const prepare = async (id: string, again = false): Promise<string | undefined> => {
    if (running.current.has(id)) return;
    running.current.add(id);
    let title: string | undefined, redo = again;
    try {
      // Files added while the others are read come in the next turn.
      for (let files = again ? store.list().filter((d) => d.moduleId === id) : unread(id); files.length; files = unread(id)) {
        const parts = batches(files, MAX_BYTES);
        for (const [i, part] of parts.entries()) {
          setBusy((b) => ({ ...b, [id]: fill(K.reading[lang], { i: i + 1, n: parts.length }) }));
          const docs = await Promise.all(part.map(async (d) => ({ kind: d.kind, type: d.type, data: await base64(d.file) })));
          const before = read().courses[id];
          const res = await fetch(TUTOR_URL, {
            method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(290_000),
            body: JSON.stringify({ mode: "analyse", teach: lang, docs, ...(before && { known: before.notions.map((n) => n.name).slice(0, 300) }) }),
          });
          const reply = (await res.json()) as { analysis?: AnalysisIn; error?: string };
          if (!reply.analysis) { say(id, errorText(reply.error, lang)); return title; }
          const found = courseFrom(reply.analysis, id, newId, new Date());
          if (found.notions.length) title ??= reply.analysis.module?.trim();
          else if (!before) { say(id, B.nothing[lang]); return title; }
          // Read again from the start: the first request replaces what was known, unless files read before are gone.
          const here = new Set(store.list().map((d) => d.id));
          const gone = before?.sources?.filter((s) => !here.has(s.id)) ?? [];
          const anew = redo && !gone.length;
          redo = false;
          change((r) => {
            const old = r.courses[id];
            const sources = [...(anew ? [] : old?.sources ?? []).filter((s) => !part.some((d) => d.id === s.id)), ...part.map(({ id, kind, name }) => ({ id, kind, name }))];
            const made = { ...mergeCourse(found, old, !anew), sources };
            const kept = new Set(made.notions.map((n) => n.id)), had = new Set(old?.notions.map((n) => n.id));
            return {
              ...r, courses: { ...r.courses, [id]: made },
              mastery: Object.fromEntries(Object.entries(r.mastery).filter(([n]) => !had.has(n) || kept.has(n))),
              // The notions also name the sessions of the plan, the essential ones first.
              notions: [...r.notions.filter((n) => n.moduleId !== id), ...made.notions.map((n) => ({ id: n.id, moduleId: id, name: n.name, priority: n.priority }))],
            };
          });
        }
      }
      return title;
    } catch {
      say(id, U.failed[lang]);
      return title;
    } finally {
      running.current.delete(id);
      setBusy((b) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== id)));
    }
  };

  /** Puts the files in the folder. Resolves to how many were taken. */
  const add = async (id: string, files: File[]): Promise<number> => {
    const good = await Promise.all(files.filter((f) => DOC_TYPES.includes(f.type)).map(shrink));
    const heavy = good.filter((f) => f.size > MAX_BYTES), taken = good.filter((f) => f.size <= MAX_BYTES);
    if (taken.length) store.add(id, taken.map((file) => ({ file, kind: kindOf(file.name) })));
    say(id, heavy.length ? fill(K.tooBig[lang], { list: heavy.map((f) => f.name).join(", ") }) : !good.length ? B.type[lang] : good.length < files.length ? B.someLeft[lang] : "");
    return taken.length;
  };

  /** Asked for with a button: what was said before is over. After `add`, a file left out must stay said. */
  const reread = (id: string, again = false) => { say(id, ""); return prepare(id, again); };
  return { busy, notes, add, prepare, reread };
}
export type Folders = ReturnType<typeof useFolders>;
