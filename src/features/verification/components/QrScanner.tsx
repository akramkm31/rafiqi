"use client";

import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { ts, type SKey } from "@/i18n/copySignup";
import type { Lang } from "@/lib/types";

type Phase = "idle" | "starting" | "scanning";

let shared: HTMLCanvasElement | null = null;

/** Decode a QR from an image/video frame, downscaled to keep scanning fast. */
function decodeFrame(src: CanvasImageSource, w: number, h: number): string | null {
  const scale = Math.min(1, 720 / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
  const c = (shared ??= document.createElement("canvas"));
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch);
  return jsQR(data.data, cw, ch, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

/**
 * QR scanner. Everything happens in the browser: camera frames are decoded locally with jsQR and are
 * never uploaded. The camera starts only after an explicit click.
 */
export function QrScanner({ lang, onResult, onUseForm }: { lang: Lang; onResult: (raw: string) => void; onUseForm: () => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [msg, setMsg] = useState<SKey | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const done = useRef(false);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    if (phase !== "scanning") return;
    let id = 0;
    const loop = () => {
      const v = video.current;
      if (!v || done.current) return;
      if (v.readyState >= 2 && v.videoWidth) {
        const text = decodeFrame(v, v.videoWidth, v.videoHeight);
        if (text) {
          done.current = true;
          stop();
          setPhase("idle");
          onResult(text);
          return;
        }
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [phase, onResult, stop]);

  const start = async () => {
    setMsg(null);
    done.current = false;
    if (!window.isSecureContext) { setMsg("sc.insecure"); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setMsg("sc.noCamera"); return; }
    setPhase("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = s;
      const v = video.current;
      if (!v) { stop(); setPhase("idle"); return; }
      v.srcObject = s;
      await v.play();
      setPhase("scanning");
    } catch (e) {
      stop();
      setPhase("idle");
      setMsg((e as DOMException).name === "NotAllowedError" ? "sc.denied" : "sc.noCamera");
    }
  };

  const fromFile = (file: File) => {
    setMsg(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const text = decodeFrame(img, img.naturalWidth, img.naturalHeight);
      URL.revokeObjectURL(url);
      if (text) onResult(text);
      else setMsg("sc.noQr");
    };
    img.onerror = () => { URL.revokeObjectURL(url); setMsg("sc.noQr"); };
    img.src = url;
  };

  const active = phase !== "idle";

  return (
    <div className="space-y-4">
      <p className="text-ink-700">{ts(lang, "sc.help")}</p>

      <div className={`relative overflow-hidden rounded-3xl bg-ink-900 ${active ? "" : "hidden"}`} aria-label={ts(lang, "sc.frame")} role="group">
        <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" />
        {/* Viewfinder */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="size-[62%] rounded-3xl border-4 border-sun-500 shadow-[0_0_0_9999px_rgba(20,39,42,0.45)]" />
        </div>
        <p role="status" className="absolute inset-x-0 bottom-3 text-center text-sm font-semibold text-white">{phase === "scanning" ? ts(lang, "sc.scanning") : ""}</p>
      </div>

      {msg && <p role="alert" className="rounded-2xl bg-sun-50 px-4 py-3 text-sm">{ts(lang, msg)}</p>}

      <div className="flex flex-wrap items-center gap-3">
        {active ? (
          <button type="button" className={btnSecondary} onClick={() => { stop(); setPhase("idle"); }}>{ts(lang, "sc.stop")}</button>
        ) : (
          <button type="button" className={btnPrimary} onClick={() => void start()}>
            <Icon name="eye" size={18} />
            {ts(lang, "sc.start")}
          </button>
        )}
        <label className={`${btnSecondary} cursor-pointer`}>
          {ts(lang, "sc.upload")}
          <input
            type="file" accept="image/*" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ""; }}
          />
        </label>
        <button type="button" className={btnGhost} onClick={onUseForm}>{ts(lang, "sc.form")}</button>
      </div>
      <p className="flex items-start gap-2 text-sm text-ink-500"><Icon name="lock" size={16} className="mt-0.5 shrink-0" />{ts(lang, "sc.privacy")}</p>
    </div>
  );
}
