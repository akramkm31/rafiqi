import { t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";

export function Progress({ lang, n, total, ratio, done }: { lang: Lang; n: number; total: number; ratio: number; done: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-3 pt-4 sm:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-display text-lg font-semibold sm:text-xl">{t(lang, "p.title")}</h1>
        {!done && <p className="text-sm text-ink-500">{t(lang, "p.step", { n, total })}</p>}
      </div>
      <div
        role="progressbar"
        aria-label={t(lang, "p.title")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuetext={t(lang, "p.step", { n, total })}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-brand-100"
      >
        <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300 ease-out" style={{ width: `${Math.max(6, ratio * 100)}%` }} />
      </div>
    </div>
  );
}
