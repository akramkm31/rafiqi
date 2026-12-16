import { Icon, type IconId } from "@/components/ui/Icon";
import type { AccountStatus } from "@/lib/account";
import { ts, type SKey } from "@/i18n/copySignup";
import type { Lang } from "@/lib/types";

const META: Record<AccountStatus, { icon: IconId; cls: string; label: SKey }> = {
  verified: { icon: "shield", cls: "bg-success-100 text-success-600", label: "st.verified" },
  // The card was read and accepted here. The university has not confirmed it: features that need that stay locked.
  pending: { icon: "shield", cls: "bg-success-100 text-success-600", label: "st.pending" },
  unverified: { icon: "user", cls: "bg-ink-100 text-ink-700", label: "st.unverified" },
  visitor: { icon: "eye", cls: "bg-ink-100 text-ink-700", label: "st.visitor" },
};

/** Status is always icon + text (never colour alone). */
export function StatusBadge({ lang, status }: { lang: Lang; status: AccountStatus }) {
  const m = META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${m.cls}`}>
      <Icon name={m.icon} size={16} />
      {ts(lang, m.label)}
    </span>
  );
}
