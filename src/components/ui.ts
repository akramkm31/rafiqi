/** Shared class recipes. One primary action per screen; secondary actions are never visually hidden. */
export const btnPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-500 px-6 text-base font-semibold text-white transition-colors hover:bg-brand-600 active:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500";

export const btnSecondary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-brand-500 bg-white px-6 text-base font-semibold text-brand-700 transition-colors hover:bg-brand-50 active:bg-brand-100 disabled:cursor-not-allowed disabled:border-ink-100 disabled:text-ink-500";

export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-ink-500 disabled:no-underline";

export const inputBase =
  "h-12 w-full rounded-2xl border border-ink-300 bg-white px-4 text-base text-ink-900 placeholder:text-ink-500 focus:border-brand-500";
