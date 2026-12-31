"use client";

import { useEffect, useState } from "react";
import { btnSecondary, inputBase } from "@/components/ui";
import { Icon } from "@/components/ui/Icon";
import { c, Field } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { ACCESS_LOST, useAlone } from "../alone";
import { A, U, X } from "../texts";
import { base64, DOC_TYPES } from "./useDocs";

export const TUTOR_URL = "/api/revision/tuteur";
const MAX_BYTES = 5_000_000;

/** What to tell the student when the tutor gave no answer. */
export function errorText(error: string | undefined, lang: Lang) {
  if (error === "access") window.dispatchEvent(new Event(ACCESS_LOST));
  return (error === "busy" ? U.busy : error === "limit" ? A.limit : error === "budget" ? A.budget : error === "access" ? A.access : U.failed)[lang];
}

/** Whether the AI route answers here: on /revision it does. The rest of a built app has none yet: it does not even ask. Undefined until it is known. */
export function useAiOpen() {
  const alone = useAlone();
  const [open, setOpen] = useState<boolean | undefined>(process.env.NODE_ENV === "development" ? undefined : false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    let live = true;
    fetch(TUTOR_URL).then((res) => live && setOpen(res.ok), () => live && setOpen(false));
    return () => { live = false; };
  }, []);
  return alone || open;
}

/** Sends one timetable to be read. `onRead` gets the answer and returns what to tell the student, if it holds nothing. The file is not kept. */
export function FileRead<T>({ lang, onRead }: { lang: Lang; onRead: (reply: T) => string | undefined }) {
  const alone = useAlone();
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const read = async (file: File | undefined) => {
    setNote("");
    if (!file) return;
    if (!DOC_TYPES.includes(file.type)) return setNote(X.type[lang]);
    if (file.size > MAX_BYTES) return setNote(X.size[lang]);
    setBusy(true);
    try {
      const res = await fetch(TUTOR_URL, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(200_000),
        body: JSON.stringify({ mode: "timetable", teach: lang, file: { type: file.type, data: await base64(file) }, ...(hint.trim() && { hint: hint.trim() }) }),
      });
      const reply = (await res.json()) as T & { error?: string };
      setNote(reply.error ? errorText(reply.error, lang) : onRead(reply) ?? "");
    } catch {
      setNote(U.failed[lang]);
    } finally { setBusy(false); }
  };
  return (
    <>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60"><Field label={X.hint[lang]} hint={c(lang, "optional")}><input value={hint} maxLength={80} dir="auto" placeholder={X.hintExample[lang]} onChange={(e) => setHint(e.target.value)} className={inputBase} /></Field></div>
        <label className={`${btnSecondary} focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2 ${busy ? "opacity-60" : "cursor-pointer"}`}>
          <Icon name="plus" size={18} />{X.choose[lang]}
          <input type="file" accept={DOC_TYPES.join(",")} disabled={busy} className="sr-only" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      <p className="mt-3 text-sm text-ink-500">{(alone ? A.fileSent : X.privacy)[lang]}</p>
      <p role="status" className={busy || note ? "mt-2 text-sm font-semibold text-brand-700" : "sr-only"}>{busy ? X.reading[lang] : note}</p>
    </>
  );
}
