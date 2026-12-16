"use client";

import { t } from "@/i18n/copy";
import { summarize } from "@/features/assistant/flow";
import type { Profile, StepId } from "@/lib/types";
import { Dots } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { btnGhost } from "@/components/ui";
import { L } from "@/features/hub/kit";

const LATER = L("Tes réponses apparaîtront ici au fur et à mesure.", "Your answers will appear here as you go.", "ستظهر إجاباتك هنا تباعاً.");

/** Live "what I understood" card. Every filled line can be edited; sensitive lines say who can see them. */
export function ProfileCard({ profile, onEdit, onClose }: { profile: Profile; onEdit: (s: StepId) => void; onClose?: () => void }) {
  const lang = profile.language;
  const rows = summarize(profile).filter((r) => r.value);
  return (
    <section aria-labelledby="profile-title" className="flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-5 shadow-e2" data-card>
      <header className="flex items-start justify-between gap-3">
        <div>
          <Dots size={32} />
          <h2 id="profile-title" className="mt-2 font-display text-xl font-semibold">{t(lang, "pr.title")}</h2>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t(lang, "pr.close")} className="grid size-11 place-items-center rounded-full hover:bg-ink-50">
            <Icon name="x" size={22} />
          </button>
        )}
      </header>
      <p className="mt-1 text-sm text-ink-500">{t(lang, "pr.sub")}</p>
      <dl className="mt-3 divide-y divide-ink-100 overflow-y-auto">
        {rows.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t(lang, r.label)}</dt>
              <dd className="mt-0.5 break-words font-semibold text-ink-900">
                {r.locked && r.value && <Icon name="lock" size={14} className="me-1 inline align-[-2px] text-ink-500" />}
                {r.value}
              </dd>
              {r.locked && r.value && <dd className="mt-0.5 text-xs text-ink-500">{t(lang, "ac.lockNote")}</dd>}
            </div>
            {r.editStep && (
              <button type="button" className={btnGhost} onClick={() => onEdit(r.editStep!)} aria-label={`${t(lang, "pr.edit")} : ${t(lang, r.label)}`}>
                {t(lang, "pr.edit")}
              </button>
            )}
          </div>
        ))}
      </dl>
      {rows.length <= 1 && <p className="mt-3 rounded-2xl bg-ink-50 px-4 py-3 text-sm text-ink-700">{LATER[lang]}</p>}
    </section>
  );
}
