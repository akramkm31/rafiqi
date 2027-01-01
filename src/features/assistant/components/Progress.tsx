import { t } from "@/i18n/copy";
import type { Lang } from "@/lib/types";

export function Progress({ lang, n, total, ratio, done }: { lang: Lang; n: number; total: number; ratio: number; done: boolean }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">{t(lang, "p.title")}</h1>
        {!done && <p className="shrink-0 text-sm font-bold text-ink-700">{t(lang, "p.step", { n, total })}</p>}
      </div>
      <div
        role="progressbar"
        aria-label={t(lang, "p.title")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuetext={t(lang, "p.step", { n, total })}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-100"
      >
        <div className="h-full rounded-full bg-sun-500 transition-[width] duration-300 ease-out" style={{ width: `${Math.max(6, ratio * 100)}%` }} />
      </div>
    </div>
  );
}
