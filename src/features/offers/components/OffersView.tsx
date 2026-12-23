"use client";

import { useCallback, useEffect, useState } from "react";
import { btnSecondary } from "@/components/ui";
import { card, L } from "@/features/hub/kit";
import { OFFER_CATEGORIES } from "@/features/support/schema";
import type { Lang } from "@/lib/types";
import { listOffers } from "../actions";
import { contactHref, type OfferCategory, type OfferView } from "../schema";

const T = {
  title: L("Offres des partenaires", "Partner offers", "عروض الشركاء"),
  sub: L("Vérifiées par l'équipe My Rafiqi avant publication. Confirme le prix et les conditions avec le prestataire.", "Checked by the My Rafiqi team before publishing. Confirm price and terms with the provider.", "يتحقق منها فريق رفيقي قبل نشرها. تأكد من السعر والشروط مع صاحب العرض."),
  all: L("Tout", "All", "الكل"),
  cats: { offer_restaurant: L("Restaurant / café", "Restaurant / café", "مطعم / مقهى"), offer_transport: L("Transport", "Transport", "النقل"), offer_housing: L("Logement", "Housing", "السكن"), offer: L("Autre", "Other", "أخرى") },
  empty: L("Aucune offre publiée pour l'instant.", "No offer published yet.", "لا توجد عروض منشورة بعد."),
  propose: L("Tu proposes un service ? Envoie ton offre", "Offering a service? Send your offer", "تقدم خدمة؟ أرسل عرضك"),
  loading: L("Chargement des offres…", "Loading offers…", "جارٍ تحميل العروض…"),
  failed: L("Impossible de charger les offres pour le moment.", "Can't load offers right now.", "تعذر تحميل العروض حالياً."),
  retry: L("Réessayer", "Try again", "إعادة المحاولة"),
  checked: L("Vérifié le", "Checked on", "تم التحقق في"),
};

export function OffersView({ lang }: { lang: Lang }) {
  const [offers, setOffers] = useState<OfferView[]>();
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<OfferCategory>();

  const load = useCallback(async (live: () => boolean = () => true) => {
    try {
      const list = await listOffers();
      if (live()) { setOffers(list); setFailed(false); }
    } catch (e) {
      console.error("offers: could not load", e);
      if (live()) setFailed(true);
    }
  }, []);

  useEffect(() => {
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after the server answers
    void load(() => live);
    return () => { live = false; };
  }, [load]);

  const day = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "medium" }).format(new Date(iso));
  const shown = offers?.filter((o) => !filter || o.category === filter);

  return (
    <div className="space-y-5">
      <header className="px-1">
        <h1 className="font-display text-3xl font-semibold">{T.title[lang]}</h1>
        <p className="mt-1 text-ink-700">{T.sub[lang]}</p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label={T.title[lang]}>
        {[undefined, ...OFFER_CATEGORIES].map((c) => (
          <button key={c ?? "all"} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${filter === c ? "border-brand-500 bg-brand-500 text-white" : "border-ink-100 bg-white hover:border-brand-500"}`}>
            {c ? T.cats[c][lang] : T.all[lang]}
          </button>
        ))}
      </div>

      {failed && <div role="alert" className={`${card} space-y-3`}><p>{T.failed[lang]}</p><button type="button" className={btnSecondary} onClick={() => void load()}>{T.retry[lang]}</button></div>}
      {!failed && !shown && <p role="status" className="px-1 text-ink-500">{T.loading[lang]}</p>}
      {!failed && shown?.length === 0 && <p className={card}>{T.empty[lang]}</p>}

      <ul className="grid gap-4 md:grid-cols-2">
        {shown?.map((o) => {
          const href = contactHref(o.contact);
          return (
            <li key={o.id} className={`${card} flex flex-col gap-3`}>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="rounded-full bg-brand-100 px-3 py-1 text-brand-700">{T.cats[o.category][lang]}</span>
                <span className="rounded-full bg-ink-50 px-3 py-1 text-ink-700" dir="auto">{o.city}</span>
                {o.price && <span className="rounded-full bg-sun-100 px-3 py-1 text-ink-900" dir="auto">{o.price}</span>}
              </div>
              <h2 className="font-display text-xl font-semibold leading-tight" dir="auto">{o.title}</h2>
              <p className="flex-1 whitespace-pre-wrap text-ink-700" dir="auto">{o.description}</p>
              {href ? <a href={href} className={`${btnSecondary} !rounded-xl`}><bdi dir="ltr">{o.contact}</bdi></a> : <p className="font-semibold" dir="auto">{o.contact}</p>}
              <p className="text-xs text-ink-500">{T.checked[lang]} {day(o.verifiedAt)}</p>
            </li>
          );
        })}
      </ul>

      <a href="/partenaires?besoin=offre" className="inline-flex min-h-11 items-center px-1 font-semibold text-brand-700 underline-offset-4 hover:underline">{T.propose[lang]}</a>
    </div>
  );
}
