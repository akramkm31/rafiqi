"use client";

import { useEffect, useRef, useState } from "react";
import { newId } from "@/features/hub/kit";
import { allows } from "@/lib/consents";
import { dropFiles, keepFiles, readFiles } from "@/lib/files";
import type { DocKind } from "../tutor";

/** One file of a module. Kept on the device only with the "save" consent (lib/files.ts), else in this page's memory. */
export interface Doc { id: string; moduleId: string; kind: DocKind; name: string; size: number; type: string; file: Blob }
export const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];

export const base64 = (file: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(file);
});

const HEAVY = 1_500_000, SIDE = 2_200;
/** A phone's photo is far bigger than reading needs. Whatever goes wrong, the file stays as it was. */
export async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= HEAVY) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    const pen = canvas.getContext("2d")!;
    // A transparent picture would turn black.
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return small && small.size < file.size ? new File([small], file.name, { type: "image/jpeg" }) : file;
  } catch { return file; }
}

export function useDocs() {
  const [docs, setDocs] = useState<Doc[]>([]);
  /** The device had no room, or refused: the files are only in this page. */
  const [unkept, setUnkept] = useState(false);
  const latest = useRef<Doc[]>([]);
  const put = (next: Doc[]) => { latest.current = next; setDocs(next); };
  useEffect(() => {
    if (!allows("save")) return;
    let live = true;
    readFiles<Doc>().then((kept) => {
      if (!live) return;
      const mine = new Set(latest.current.map((d) => d.id));
      put([...kept.filter((d) => !mine.has(d.id)), ...latest.current]);
    }, () => {});
    return () => { live = false; };
  }, []);
  const add = (moduleId: string, files: { file: File; kind: DocKind }[]) => {
    const fresh = files.map(({ file: f, kind }): Doc => ({ id: newId(), moduleId, kind, name: f.name, size: f.size, type: f.type, file: f }));
    put([...latest.current, ...fresh]);
    // All of them: the consent may have come after the first ones were added.
    if (allows("save")) keepFiles(latest.current).then(() => setUnkept(false), () => setUnkept(true));
  };
  const remove = (gone: (d: Doc) => boolean) => {
    const ids = latest.current.filter(gone).map((d) => d.id);
    put(latest.current.filter((d) => !gone(d)));
    dropFiles(ids).catch(() => {});
  };
  const setKind = (id: string, kind: DocKind) => {
    put(latest.current.map((d) => (d.id === id ? { ...d, kind } : d)));
    if (allows("save")) keepFiles(latest.current.filter((d) => d.id === id)).catch(() => {});
  };
  return { docs, /** The files at this moment, for work that lasts. */ list: () => latest.current, add, remove, setKind, unkept };
}
