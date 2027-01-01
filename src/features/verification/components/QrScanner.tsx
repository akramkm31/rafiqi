"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { ts, type SKey } from "@/i18n/copySignup";
import { hasIdentity, parseCard, type CardFields } from "@/features/verification/cardParse";
import { findCard, straighten, turned } from "@/features/verification/ocr/imagePrep";
import type { Quad } from "@/features/verification/ocr/warp";
import { CardCropper } from "@/features/verification/components/CardCropper";
import { readCardText } from "@/features/verification/ocr/readCard";
import { decodeStill } from "@/features/verification/qrDecode";
import { useCamera } from "@/features/verification/useCamera";
import { CardReadError, cardAiAvailable, mergeReadings, readCardWithAi } from "@/features/verification/cardAi";
import { useCardWatch } from "@/features/verification/useCardWatch";
import { useQrLoop } from "@/features/verification/useQrLoop";
import type { Lang } from "@/lib/types";
import { L } from "@/features/hub/kit";

const UI = {
  aiDown: L("La lecture ne répond pas. Réessaie, ou utilise le formulaire.", "Reading is not answering. Try again, or use the form.", "القراءة لا تستجيب. أعد المحاولة أو استعمل الاستمارة."),
  aiLimit: L("Trop de lectures depuis ce réseau. Réessaie dans quelques minutes.", "Too many readings from this network. Try again in a few minutes.", "قراءات كثيرة من هذه الشبكة. حاول بعد بضع دقائق."),
  place: L("Présente le recto de ta carte", "Show the front of your card", "اعرض الوجه الأمامي لبطاقتك"),
  auto: L("La photo se prend toute seule.", "The photo takes itself.", "تُلتقط الصورة تلقائياً."),
  drop: L("ou glisse une photo ici", "or drop a photo here", "أو اسحب صورة إلى هنا"),
  native: L("Prendre avec l'appareil photo", "Use the phone's camera app", "التقاط بكاميرا الهاتف"),
  askTitle: L("Envoyer la photo pour la lire ?", "Send the photo to be read?", "هل نرسل الصورة لقراءتها؟"),
  askText: L("La lecture est plus précise si la photo entière de ta carte est envoyée à My Rafiqi, puis lue par une IA (Claude, d'Anthropic, hors d'Algérie). My Rafiqi ne garde pas la photo ; Anthropic peut la conserver jusqu'à 30 jours, plus longtemps en cas d'abus ou d'obligation légale. Tu peux refuser : la carte sera lue sur cet appareil, avec plus d'erreurs possibles.", "Reading is more accurate if the whole photo of your card is sent to My Rafiqi and read by an AI (Claude, by Anthropic, outside Algeria). My Rafiqi does not keep the photo; Anthropic may keep it for up to 30 days, longer in case of abuse or a legal duty. You can say no: the card is then read on this device, with more possible mistakes.", "تكون القراءة أدق إذا أُرسلت صورة بطاقتك كاملة إلى رفيقي ثم قرأها ذكاء اصطناعي (Claude من Anthropic، خارج الجزائر). لا يحتفظ رفيقي بالصورة، وقد تحتفظ بها Anthropic مدة تصل إلى 30 يوماً، وأكثر عند إساءة الاستعمال أو بموجب القانون. يمكنك الرفض: تُقرأ البطاقة على هذا الجهاز مع احتمال أخطاء أكثر."),
  askYes: L("Oui, envoyer la photo", "Yes, send the photo", "نعم، أرسل الصورة"),
  askNo: L("Non, lire sur mon appareil", "No, read it on my device", "لا، اقرأها على جهازي"),
  close: L("Fermer la caméra", "Close the camera", "إغلاق الكاميرا"),
  tips: [
    L("Carte entière", "Whole card", "البطاقة كاملة"),
    L("Posée à plat", "Lying flat", "موضوعة بشكل مسطّح"),
    L("Sans reflet", "No glare", "بلا انعكاس"),
  ],
};

const namesSomeone = (code: string) => hasIdentity(parseCard(code).fields);

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  return new Promise<HTMLImageElement>((resolve, reject) => {
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

/**
 * Card scanner: QR code, and the printed text when the QR does not say who the student is.
 * The on-device OCR always reads the photo. It is also sent to Claude through /api/card, but only if the student
 * agrees, asked again for every new photo. Without a Claude API key on the server, nothing is asked or sent.
 * The camera starts only after an explicit click.
 */
export function QrScanner({ lang, onResult, onUseForm }: { lang: Lang; onResult: (raw: string, printed?: CardFields, review?: { check?: (keyof CardFields)[]; ocrOnly?: boolean }) => void; onUseForm: () => void }) {
  const [msg, setMsg] = useState<SKey | null>(null);
  const [slow, setSlow] = useState(false);
  const [reading, setReading] = useState<number | null>(null); // progress of a picture being read, 0 to 1
  /** A QR that was read but names nobody: kept while the printed text is photographed. */
  const [qr, setQr] = useState("");
  const [aiError, setAiError] = useState<"aiDown" | "aiLimit" | null>(null);
  /** The frozen photo waiting to be cropped. */
  const [shot, setShot] = useState<{ id: number; picture: HTMLCanvasElement; guide?: Quad; fromCamera: boolean; found: boolean } | null>(null);
  /** The answer to "send this photo?" for the photo on screen; undefined until the student chooses. */
  const [sendOk, setSendOk] = useState<boolean>();
  /** Whether the server can read cards with Claude. Until it says yes, photos stay on the device. */
  const [aiOn, setAiOn] = useState(false);
  /** What to read once they have chosen. */
  const [ask, setAsk] = useState<{ picture: HTMLCanvasElement; corners: Quad; known: string } | null>(null);
  const job = useRef<AbortController | null>(null);
  const [over, setOver] = useState(false); // a file is being dragged over the drop area
  const { video, phase, torch, start: startCamera, stop, toggleTorch, snapshot } = useCamera(setMsg);

  const cancelReading = useCallback(() => {
    job.current?.abort();
    job.current = null;
    setReading(null);
  }, []);

  useEffect(() => {
    const check = new AbortController();
    void cardAiAvailable(check.signal).then(setAiOn);
    return () => check.abort();
  }, []);

  // Leaving the screen stops the OCR engines too.
  useEffect(() => cancelReading, [cancelReading]);

  useEffect(() => {
    if (phase !== "live") return;
    const hint = window.setTimeout(() => setSlow(true), 8000);
    return () => { clearTimeout(hint); setSlow(false); };
  }, [phase]);

  const onCode = useCallback((text: string) => {
    navigator.vibrate?.(80);
    if (!namesSomeone(text)) return setQr(text);
    stop();
    onResult(text);
  }, [onResult, stop]);

  useQrLoop(video, phase === "live" && !qr, onCode);

  /** Runs one reading job; a cancelled one ends silently. */
  const run = async (work: (signal: AbortSignal) => Promise<void>, failure: SKey) => {
    cancelReading();
    const mine = (job.current = new AbortController());
    setMsg(null);
    setReading(0);
    try {
      await work(mine.signal);
    } catch {
      if (!mine.signal.aborted) setMsg(failure);
    } finally {
      if (job.current === mine) setReading(null);
    }
  };

  const start = () => {
    cancelReading();
    setShot(null);
    setAsk(null);
    setMsg(null);
    setQr("");
    void startCamera();
  };

  /** Reads on this device only. Alone, so it gets more time than as a second opinion. */
  const readHere = (picture: HTMLCanvasElement, corners: Quad, known: string) =>
    void run(async (signal) => {
      setAiError(null);
      const fields = await readCardText(straighten(picture, corners), { signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]), onProgress: setReading });
      signal.throwIfAborted();
      if (hasIdentity(fields) || known) return onResult(known, fields, { ocrOnly: true });
      setMsg("sc.noCard");
    }, "sc.ocrFailed");

  const read = (picture: HTMLCanvasElement, corners: Quad, known: string, choice: boolean | undefined) => {
    if (choice === undefined && aiOn) return setAsk({ picture, corners, known });
    setAsk(null);
    if (choice) readBoth(picture, corners, known);
    else readHere(picture, corners, known);
  };

  /**
   * Only after the student agreed. Claude reads the whole photo while the on-device OCR reads the straightened card; the two are compared.
   * The OCR is only a second opinion, so it gets a time limit.
   */
  const readBoth = (picture: HTMLCanvasElement, corners: Quad, known: string) =>
    void run(async (signal) => {
      setAiError(null);
      const ocrJob = readCardText(straighten(picture, corners), { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]), onProgress: setReading })
        .catch((e) => { if (!signal.aborted) console.warn("card: on-device OCR gave no second reading", e); return {} as CardFields; });
      const aiJob = readCardWithAi(picture, signal).catch((e: unknown) => {
        if (!signal.aborted) console.error("card: AI reading failed", e);
        return e instanceof CardReadError && e.code === "limit" ? ("aiLimit" as const) : ("aiDown" as const);
      });
      const [fromAi, fromOcr] = await Promise.all([aiJob, ocrJob]);
      signal.throwIfAborted();
      if (typeof fromAi === "string") {
        // Say so on the review screen rather than passing the OCR off as the full reading.
        if (hasIdentity(fromOcr)) return onResult(known, fromOcr, { ocrOnly: true });
        return setAiError(fromAi);
      }
      const { fields, check } = mergeReadings(fromAi, fromOcr);
      if (hasIdentity(fields) || known) return onResult(known, fields, { check });
      setMsg("sc.noCard");
    }, "sc.ocrFailed");

  /** Freeze the picture and ask how to read it; the corners stay adjustable. */
  const freeze = (picture: HTMLCanvasElement, corners: Quad | null, fallback: Quad | undefined, fromCamera: boolean, known: string) => {
    setShot({ id: Date.now(), picture, guide: corners ?? fallback, fromCamera, found: !!corners });
    // An imported picture with no outline to find is usually the card itself, edge to edge.
    const whole: Quad = [{ x: 0, y: 0 }, { x: picture.width, y: 0 }, { x: picture.width, y: picture.height }, { x: 0, y: picture.height }];
    setSendOk(undefined);
    read(picture, corners ?? fallback ?? whole, known, undefined);
  };

  const capture = (seen?: Quad) => {
    const frame = snapshot();
    if (!frame) return;
    stop();
    setMsg(null);
    freeze(frame.picture, seen ?? findCard(frame.picture), frame.guide, true, qr);
  };

  const seen = useCardWatch(video, phase === "live", (corners) => {
    navigator.vibrate?.(80);
    capture(corners);
  });

  const fromFile = (file: File) => {
    stop();
    setShot(null);
    setAsk(null);
    setQr("");
    void run(async (signal) => {
      const img = await loadImage(file).catch(() => null);
      signal.throwIfAborted();
      if (!img) return setMsg("sc.badFile");
      const code = await decodeStill(img, img.naturalWidth, img.naturalHeight).catch(() => null);
      signal.throwIfAborted();
      if (code && namesSomeone(code)) return onResult(code);
      setQr(code ?? "");
      const picture = turned(img, 0, 2000);
      freeze(picture, findCard(picture), undefined, false, code ?? "");
    }, "sc.ocrFailed");
  };

  const retake = () => {
    if (shot?.fromCamera) return start();
    setShot(null);
    setAsk(null);
    setMsg(null);
    setQr("");
  };

  const active = phase !== "idle";
  const busy = reading !== null;
  const idle = !active && !shot && !busy;

  const picker = (className: string) => (
    <label className={`${className} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand-500`}>
      {ts(lang, "sc.upload")}
      <input
        type="file" accept="image/*" className="sr-only" disabled={busy}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ""; }}
      />
    </label>
  );
  const status: SKey | null = phase !== "live" ? null : seen ? "sc.hold" : qr ? "sc.qrRead" : slow ? "sc.tips" : "sc.scanning";

  return (
    <div className="space-y-4">
      {idle && (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) fromFile(f); }}
            className={`flex flex-col items-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors ${over ? "border-brand-500 bg-brand-50" : "border-brand-200 bg-ink-50"}`}
          >
            <CardArt />
            <p className="mt-5 font-display text-xl font-semibold">{UI.place[lang]}</p>
            <p className="mt-1 text-ink-700">{UI.auto[lang]}</p>
            <div className="mt-5 flex w-full max-w-sm flex-col gap-3">
              <button type="button" className={`${btnPrimary} min-h-14 !rounded-xl`} onClick={start}>
                <Icon name="eye" size={20} />
                {ts(lang, "sc.start")}
              </button>
              <label className={`${btnSecondary} cursor-pointer !rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-brand-500 sm:!hidden`}>
                {UI.native[lang]}
                <input
                  type="file" accept="image/*" capture="environment" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ""; }}
                />
              </label>
              {picker(`${btnSecondary} !rounded-xl`)}
            </div>
            <p className="mt-3 hidden text-sm text-ink-500 sm:block">{UI.drop[lang]}</p>
          </div>
          <ul className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
            {UI.tips.map((tip, i) => (
              <li key={i} className="flex flex-col items-center gap-1.5 rounded-xl bg-brand-50 px-2 py-3 text-brand-700">
                <Icon name="check" size={18} />
                {tip[lang]}
              </li>
            ))}
          </ul>
        </>
      )}

      {/* On a phone the camera takes the whole screen; the frame itself stays 3:4, which the card detection is tuned for. */}
      <div data-camera className={active ? "max-sm:fixed max-sm:inset-0 max-sm:z-50 max-sm:flex max-sm:flex-col max-sm:justify-center max-sm:bg-black" : "hidden"}>
      <div className="relative overflow-hidden bg-ink-900 sm:rounded-3xl" aria-label={ts(lang, "sc.frame")} role="group">
        <video ref={video} playsInline muted autoPlay className="aspect-[3/4] w-full object-cover sm:aspect-[4/3]" />
        {/* Viewfinder, in the shape of a card */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className={`aspect-[1.586] w-[92%] rounded-3xl border-4 shadow-[0_0_0_9999px_rgba(20,39,42,0.45)] transition-colors ${seen ? "border-success-600" : "border-sun-500"}`} />
        </div>
        {torch !== null && (
          <button type="button" aria-pressed={torch} onClick={() => void toggleTorch()} className="absolute end-3 top-3 min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-ink-900">{ts(lang, "sc.torch")}</button>
        )}
        <p role="status" className="absolute inset-x-0 bottom-3 px-4 text-center text-sm font-semibold text-white">{status ? ts(lang, status) : ""}</p>
      </div>
      <div className="relative flex items-center justify-center py-6 sm:hidden">
        <button type="button" onClick={stop} aria-label={UI.close[lang]} className="absolute start-6 grid size-12 place-items-center rounded-full bg-white/15 text-white"><Icon name="x" size={24} /></button>
        <button type="button" disabled={phase !== "live"} onClick={() => capture()} aria-label={ts(lang, "sc.capture")} className="grid size-20 place-items-center rounded-full border-4 border-white transition active:scale-95 disabled:opacity-40"><span className="size-16 rounded-full bg-white" /></button>
      </div>
      </div>

      {ask && !busy && (
        <section aria-labelledby="card-ask" className="rounded-2xl border-2 border-brand-200 bg-brand-50 p-4">
          <h3 id="card-ask" className="font-display text-lg font-semibold">{UI.askTitle[lang]}</h3>
          <p className="mt-1 text-sm">{UI.askText[lang]}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {[true, false].map((choice) => (
              <button key={String(choice)} type="button" className={`${btnSecondary} !rounded-xl`} onClick={() => { setSendOk(choice); read(ask.picture, ask.corners, ask.known, choice); }}>
                {UI[choice ? "askYes" : "askNo"][lang]}
              </button>
            ))}
            <button type="button" className={btnGhost} onClick={retake}>{ts(lang, "cr.retake")}</button>
          </div>
        </section>
      )}

      {shot && !ask && (
        <CardCropper
          key={shot.id}
          lang={lang} picture={shot.picture} start={shot.guide} found={shot.found} busy={busy} onRead={(picture, corners) => read(picture, corners, qr, sendOk)}
          onRetake={retake}
        />
      )}

      {busy && (
        <div className="space-y-2 text-sm font-semibold">
          <p role="status">{ts(lang, "sc.reading")}</p>
          <progress className="w-full" max={1} value={reading} />
          <button type="button" className={btnSecondary} onClick={cancelReading}>{ts(lang, "su.cancel")}</button>
        </div>
      )}
      {aiError && <p role="alert" className="rounded-2xl bg-sun-50 px-4 py-3 text-sm">{UI[aiError][lang]}</p>}
      {msg && <p role="alert" className="rounded-2xl bg-sun-50 px-4 py-3 text-sm">{ts(lang, msg)}</p>}

      {active && (
        <div className="hidden flex-wrap items-center gap-3 sm:flex">
          <button type="button" className={`${btnPrimary} !rounded-xl`} disabled={phase !== "live"} onClick={() => capture()}>{ts(lang, "sc.capture")}</button>
          <button type="button" className={`${btnSecondary} !rounded-xl`} onClick={stop}>{ts(lang, "sc.stop")}</button>
        </div>
      )}
      <div className={`flex flex-wrap items-center gap-3 ${idle ? "justify-center" : ""}`}>
        {!idle && picker(`${btnSecondary} !rounded-xl`)}
        <button type="button" className={btnGhost} onClick={onUseForm}>{ts(lang, "sc.form")}</button>
      </div>
    </div>
  );
}

/** A student card inside a viewfinder: shows at a glance what to present. */
function CardArt() {
  return (
    <svg width="220" height="150" viewBox="0 0 220 150" aria-hidden="true">
      <path d="M4 30V12a8 8 0 0 1 8-8h22M186 4h22a8 8 0 0 1 8 8v18M216 120v18a8 8 0 0 1-8 8h-22M34 146H12a8 8 0 0 1-8-8v-18" fill="none" stroke="#007a78" strokeWidth="5" strokeLinecap="round" />
      <rect x="22" y="22" width="176" height="106" rx="12" fill="#fff" stroke="#a9e0dd" strokeWidth="2" />
      <path d="M22 34a12 12 0 0 1 12-12h152a12 12 0 0 1 12 12v12H22z" fill="#007a78" />
      <rect x="66" y="31" width="88" height="6" rx="3" fill="#fff" opacity=".9" />
      <rect x="36" y="58" width="38" height="46" rx="6" fill="#d8f1ef" />
      <circle cx="55" cy="74" r="9" fill="#007a78" />
      <path d="M41 100c2-18 26-18 28 0z" fill="#007a78" />
      <rect x="86" y="60" width="96" height="7" rx="3.5" fill="#2e4549" />
      <rect x="86" y="75" width="74" height="7" rx="3.5" fill="#a9b8ba" />
      <rect x="86" y="90" width="84" height="7" rx="3.5" fill="#a9b8ba" />
      <rect x="36" y="112" width="60" height="7" rx="3.5" fill="#ffb64a" />
    </svg>
  );
}
