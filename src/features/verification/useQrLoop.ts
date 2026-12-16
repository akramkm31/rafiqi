import { useEffect, type RefObject } from "react";
import { decodePass, detectNative, LIVE_PASSES, nativeDetector } from "@/features/verification/qrDecode";

/** Looks for a QR in the live video, one decoding attempt per tick, until it finds one. */
export function useQrLoop(video: RefObject<HTMLVideoElement | null>, active: boolean, onCode: (text: string) => void) {
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer = 0;
    let turn = 0;
    const detector = nativeDetector();
    const tick = async () => {
      const v = video.current;
      if (cancelled || !v) return;
      try {
        if (v.readyState >= 2 && v.videoWidth) {
          let text = await detectNative(await detector, v);
          if (cancelled) return;
          if (!text) {
            const pass = LIVE_PASSES[turn % LIVE_PASSES.length];
            // Every other round also tries light-on-dark codes.
            text = decodePass(v, v.videoWidth, v.videoHeight, pass, turn % 8 < 4 ? "dontInvert" : "attemptBoth");
            turn++;
          }
          if (text) return onCode(text);
        }
      } catch {
        // One unreadable frame (camera switching, tab waking up) must not end the scan.
      }
      timer = window.setTimeout(() => void tick(), 40);
    };
    void tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [video, active, onCode]);
}
