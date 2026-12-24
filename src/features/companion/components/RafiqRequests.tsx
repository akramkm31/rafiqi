"use client";

import { Icon } from "@/components/ui/Icon";
import { L, type L3 } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { PICKUP_ENABLED } from "../pickup";

/** The two kinds of request, at the top of "Mon Rafiqi". */
const O: { href: string; emoji: string; bg: string; title: L3; text: L3 }[] = [
  { href: "#rafiq/rapide", emoji: "✈️", bg: "from-[#fef3c7] to-[#fde68a]", title: L("Demande rapide", "Quick request", "طلب سريع"), text: L("Un étudiant algérien vient te chercher à l'aéroport, t'accompagne à la résidence, pour tes achats et à l'université.", "An Algerian student meets you at the airport and goes with you to the residence, the shops and the university.", "طالب جزائري يستقبلك في المطار ويرافقك إلى الإقامة والتسوق والجامعة.") },
  { href: "#rafiq/amitie", emoji: "🤝", bg: "from-[#ccfbf1] to-[#99f6e4]", title: L("Demande d'amitié", "Friendship request", "طلب صداقة"), text: L("Publie ton profil et tes compétences. Un étudiant accepte, te fait découvrir la ville, et vous échangez ce que vous savez.", "Publish your profile and skills. A student accepts, shows you the city, and you learn from each other.", "انشر ملفك ومهاراتك. يقبل طالب، يعرّفك بالمدينة وتتبادلان ما تعرفانه.") },
];

export function RafiqOptions({ lang }: { lang: Lang }) {
  const options = O.filter((o) => PICKUP_ENABLED || o.href !== "#rafiq/rapide");
  return (
    <ul className={`grid gap-3 ${options.length > 1 ? "sm:grid-cols-2" : ""}`}>
      {options.map((o) => (
        <li key={o.href}>
          <a href={o.href} className="flex h-full items-center gap-4 rounded-[28px] border border-ink-100 bg-white p-5 shadow-e2 transition hover:-translate-y-0.5 hover:border-brand-500">
            <span aria-hidden="true" className={`grid size-16 shrink-0 place-items-center rounded-3xl bg-linear-to-br text-3xl ${o.bg}`}>{o.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-semibold">{o.title[lang]}</span>
              <span className="mt-1 block text-sm text-ink-700">{o.text[lang]}</span>
            </span>
            <Icon name="chev" size={20} className="shrink-0 -rotate-90 text-brand-700 rtl:rotate-90" />
          </a>
        </li>
      ))}
    </ul>
  );
}
