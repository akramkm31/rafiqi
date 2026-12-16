import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { detectCard, grayscale, sameQuad, sharpness } from "@/features/verification/ocr/detect";
import type { Quad } from "@/features/verification/ocr/warp";

/** Width the frame is shrunk to before looking for the card. */
const WIDTH = 320;
/** Looks in a row (about a second) with the card in the same place before the photo is taken. */
const STEADY = 4;
const SHARP = 50;

/**
 * Watches the live picture for the card. `seen` is true while a card outline is visible; once it has been
 * held still and in focus, `onCard` receives its corners in video pixels.
 */
export function useCardWatch(video: RefObject<HTMLVideoElement | null>, active: boolean, onCard: (corners: Quad) => void) {
  const [seen, setSeen] = useState(false);
  const report = useEffectEvent(onCard);

  useEffect(() => {
    if (!active) return;
    const small = document.createElement("canvas");
    const ctx = small.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    let last: Quad | null = null;
    let steady = 0;
    const timer = window.setInterval(() => {
      const v = video.current;
      if (!v?.videoWidth || !v.clientWidth) return;
      // The <video> crops the frame to fill its box: look only at what is on screen.
      const box = v.clientWidth / v.clientHeight;
      const sw = Math.min(v.videoWidth, v.videoHeight * box), sh = Math.min(v.videoHeight, v.videoWidth / box);
      const sx = (v.videoWidth - sw) / 2, sy = (v.videoHeight - sh) / 2;
      small.width = WIDTH;
      small.height = Math.round((WIDTH * sh) / sw);
      ctx.drawImage(v, sx, sy, sw, sh, 0, 0, small.width, small.height);
      const gray = grayscale(ctx.getImageData(0, 0, small.width, small.height).data);
      const quad = detectCard(gray, small.width, small.height, 0.3);
      setSeen(!!quad);
      const still = !!quad && !!last && sameQuad(quad, last, WIDTH * 0.03);
      steady = still && sharpness(gray, small.width, small.height) >= SHARP ? steady + 1 : 0;
      last = quad;
      if (quad && steady >= STEADY) {
        clearInterval(timer);
        const k = sw / small.width;
        report(quad.map((p) => ({ x: sx + p.x * k, y: sy + p.y * k })) as Quad);
      }
    }, 250);
    return () => { clearInterval(timer); setSeen(false); };
  }, [video, active]);

  return seen;
}
