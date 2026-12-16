"use client";

import { useEffect, useRef, useState } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { ts } from "@/i18n/copySignup";
import { centredCard, type Point, type Quad } from "@/features/verification/ocr/warp";
import type { Lang } from "@/lib/types";

const ARROWS: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };

/** A quarter turn to the right. */
function rotated(src: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = src.height;
  c.height = src.width;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src, 0, 0);
  }
  return c;
}

interface Props {
  lang: Lang;
  picture: HTMLCanvasElement;
  /** Where the corners start, in picture pixels. */
  start?: Quad;
  busy: boolean;
  /** The corners were found in the picture, not just guessed. */
  found: boolean;
  onRead: (picture: HTMLCanvasElement, corners: Quad) => void;
  onRetake: () => void;
}

/** The photo, frozen, with four handles to put on the corners of the card. */
export function CardCropper({ lang, picture, start, busy, found, onRead, onRetake }: Props) {
  const [image, setImage] = useState(picture);
  const [quad, setQuad] = useState<Quad>(() => start ?? centredCard(picture.width, picture.height));
  const preview = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);

  useEffect(() => {
    const c = preview.current;
    if (!c) return;
    c.width = image.width;
    c.height = image.height;
    c.getContext("2d")?.drawImage(image, 0, 0);
  }, [image]);

  const move = (i: number, p: Point) =>
    setQuad((q) => q.map((old, j) => (j === i ? { x: Math.min(image.width, Math.max(0, p.x)), y: Math.min(image.height, Math.max(0, p.y)) } : old)) as Quad);

  const toPicture = (e: React.PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * image.width, y: ((e.clientY - r.top) / r.height) * image.height };
  };

  const turn = () => {
    const next = rotated(image);
    setImage(next);
    setQuad(centredCard(next.width, next.height));
  };

  const size = Math.max(image.width, image.height);

  return (
    <div className="space-y-4">
      <p className="text-ink-700">{ts(lang, found ? "cr.found" : "cr.help")}</p>
      {/* Always left to right: the handles are placed in picture coordinates. */}
      <div dir="ltr" className="relative mx-auto w-fit rounded-2xl bg-ink-900 p-4">
        <div className="relative">
          <canvas ref={preview} className="block max-h-[60dvh] max-w-full" />
          <svg ref={svg} viewBox={`0 0 ${image.width} ${image.height}`} preserveAspectRatio="none" className="absolute inset-0 size-full touch-none overflow-visible">
            <polygon points={quad.map((p) => `${p.x},${p.y}`).join(" ")} className="fill-none stroke-sun-500" strokeWidth={3} vectorEffect="non-scaling-stroke" />
            {quad.map((p, i) => (
              <g
                key={i} tabIndex={busy ? -1 : 0} role="button" aria-label={ts(lang, "cr.corner", { n: i + 1 })} className="cursor-grab outline-none [&:focus-visible>circle:last-child]:fill-white"
                onPointerDown={(e) => { if (busy) return; dragging.current = i; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={(e) => { if (dragging.current === i) move(i, toPicture(e)); }}
                onPointerUp={() => { dragging.current = null; }}
                onPointerCancel={() => { dragging.current = null; }}
                onKeyDown={(e) => {
                  const d = ARROWS[e.key];
                  if (!d || busy) return;
                  e.preventDefault();
                  const step = size * (e.shiftKey ? 0.02 : 0.004);
                  move(i, { x: p.x + d.x * step, y: p.y + d.y * step });
                }}
              >
                {/* A wide invisible target for fingers, a small visible dot so the corner stays in view. */}
                <circle cx={p.x} cy={p.y} r={size * 0.045} fill="transparent" />
                <circle cx={p.x} cy={p.y} r={size * 0.014} className="fill-sun-500 stroke-white" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btnPrimary} disabled={busy} onClick={() => onRead(image, quad)}>{ts(lang, "cr.read")}</button>
        <button type="button" className={btnSecondary} disabled={busy} onClick={turn}>{ts(lang, "cr.rotate")}</button>
        <button type="button" className={btnSecondary} disabled={busy} onClick={onRetake}>{ts(lang, "cr.retake")}</button>
      </div>
    </div>
  );
}
