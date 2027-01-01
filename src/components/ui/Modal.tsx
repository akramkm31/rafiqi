"use client";

import { useEffect, useRef } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  label: string;
  /** "drawer" slides in at the inline-end edge, "center" is a classic modal, "full" fills small screens. */
  variant?: "drawer" | "center" | "full";
  className?: string;
  /** Return true to cancel the native Esc-close (used by the safe space's "Esc twice" quick exit). */
  onEscape?: () => boolean;
  children: React.ReactNode;
}

/** Native <dialog>: focus trap, Esc and inert background for free. */
export function Modal({ open, onClose, label, variant = "center", className = "", onEscape, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Going back or to another page closes the window: it belongs to the page that opened it.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const left = () => close.current();
    window.addEventListener("hashchange", left);
    return () => window.removeEventListener("hashchange", left);
  }, [open]);

  const base =
    variant === "drawer"
      ? "m-0 ms-auto me-0 h-dvh max-h-dvh w-[min(94vw,400px)] rounded-s-[28px]"
      : variant === "full"
        ? "m-0 h-dvh max-h-dvh w-dvw max-w-none sm:m-auto sm:h-auto sm:max-h-[92dvh] sm:w-[min(94vw,760px)] sm:rounded-[28px]"
        : "m-auto max-h-[92dvh] w-[min(94vw,520px)] rounded-[28px]";

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        if (onEscape?.()) e.preventDefault();
      }}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current && variant !== "full") onClose();
      }}
      className={`overflow-y-auto p-0 shadow-e3 backdrop:bg-ink-900/45 ${/\bbg-/.test(className) ? "" : "bg-white"} ${base} ${className}`}
    >
      {open ? children : null}
    </dialog>
  );
}
