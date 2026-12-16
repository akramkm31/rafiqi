import { useCallback, useEffect, useRef, useState } from "react";
import { centredCard, type Quad } from "@/features/verification/ocr/warp";
import type { SKey } from "@/i18n/copySignup";

export type CameraPhase = "idle" | "starting" | "live";

/** Torch and focus are not yet in TypeScript's DOM types. */
type CameraCaps = MediaTrackCapabilities & { torch?: boolean; focusMode?: string[] };

const ERRORS: Record<string, SKey> = { NotAllowedError: "sc.denied", SecurityError: "sc.denied", NotReadableError: "sc.busy", AbortError: "sc.busy" };

/** The back camera on a <video>: permission, focus, torch, and a clean shutdown in every case. */
export function useCamera(onError: (message: SKey) => void) {
  const [phase, setPhase] = useState<CameraPhase>("idle");
  const [torch, setTorch] = useState<boolean | null>(null); // null = no torch on this camera
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Bumped on every start/stop, so a late permission answer cannot restart a cancelled camera. */
  const session = useRef(0);

  const release = useCallback(() => {
    session.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    release();
    setPhase("idle");
    setTorch(null);
  }, [release]);

  // `stop`, not `release`: a screen kept hidden by React must come back idle.
  useEffect(() => stop, [stop]);

  const start = async () => {
    if (!window.isSecureContext) return onError("sc.insecure");
    if (!navigator.mediaDevices?.getUserMedia) return onError("sc.noCamera");
    release();
    const mine = session.current;
    setPhase("starting");
    try {
      // A high resolution matters: the print on a card is small. "ideal" never makes the request fail.
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      const v = video.current;
      if (mine !== session.current || !v) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      v.srcObject = s;
      await v.play();
      if (mine !== session.current) return;
      const track = s.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as CameraCaps;
      if (caps.focusMode?.includes("continuous")) void track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
      setTorch(caps.torch ? false : null);
      // The system can take the camera away (call, app in background).
      track?.addEventListener("ended", () => { if (mine === session.current) { stop(); onError("sc.busy"); } });
      setPhase("live");
    } catch (e) {
      if (mine !== session.current) return;
      stop();
      onError(ERRORS[(e as DOMException).name] ?? "sc.noCamera");
    }
  };

  const toggleTorch = async () => {
    const track = stream.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  /** The current frame, frozen, with the corners of the viewfinder as a first guess for the card. */
  const snapshot = (): { picture: HTMLCanvasElement; guide: Quad } | null => {
    const v = video.current;
    if (!v?.videoWidth) return null;
    const shot = document.createElement("canvas");
    shot.width = v.videoWidth;
    shot.height = v.videoHeight;
    shot.getContext("2d")?.drawImage(v, 0, 0);
    // The <video> crops the frame to fill its box: only the middle part was on screen.
    const box = v.clientWidth && v.clientHeight ? v.clientWidth / v.clientHeight : shot.width / shot.height;
    const w = Math.min(shot.width, shot.height * box), h = Math.min(shot.height, shot.width / box);
    const guide = centredCard(w, h).map((p) => ({ x: p.x + (shot.width - w) / 2, y: p.y + (shot.height - h) / 2 })) as Quad;
    return { picture: shot, guide };
  };

  return { video, phase, torch, start, stop, toggleTorch, snapshot };
}
