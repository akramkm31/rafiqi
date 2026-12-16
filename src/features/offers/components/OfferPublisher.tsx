import { btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { publishOfferAction, unpublishOfferAction } from "@/features/team/actions";
import { OFFER_DAYS, type OfferCategory } from "../schema";

interface Props {
  ticketId: string;
  category: OfferCategory;
  offer?: { status: string; title: string; description: string; city: string; price: string | null; contact: string; recheckAt: Date | null };
  defaults: { title: string; description: string; contact: string };
}

const date = (d: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Algiers" }).format(d);

/** Team side: turns a partner's request into the offer students see. Server rendered. */
export function OfferPublisher({ ticketId, category, offer, defaults }: Props) {
  const live = offer?.status === "published";
  const v = offer ?? { ...defaults, city: "Oran", price: null };
  const field = (name: string, label: string, value: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <input name={name} defaultValue={value} dir="auto" className={inputBase} {...extra} />
    </label>
  );
  return (
    <section aria-labelledby="offer-title" className="space-y-3 rounded-2xl border-2 border-brand-200 bg-brand-50 p-4 sm:p-5">
      <h2 id="offer-title" className="font-display text-xl font-semibold">Publier cette offre aux étudiants</h2>
      {live && offer.recheckAt && <p role="status" className="rounded-xl bg-success-100 px-3 py-2 text-sm font-semibold text-success-600">En ligne jusqu&apos;au {date(offer.recheckAt)}. Republie pour la modifier ou la prolonger.</p>}
      {offer && !live && <p role="status" className="rounded-xl bg-white px-3 py-2 text-sm font-semibold">Retirée : les étudiants ne la voient plus.</p>}
      <form action={publishOfferAction} className="space-y-3">
        <input type="hidden" name="ticketId" value={ticketId} />
        <input type="hidden" name="category" value={category} />
        {field("title", "Titre", v.title, { required: true, minLength: 3, maxLength: 120 })}
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Description vue par les étudiants</span>
          <textarea name="description" defaultValue={v.description} required minLength={10} maxLength={1000} rows={4} dir="auto" className="w-full rounded-2xl border border-ink-300 bg-white p-4" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("city", "Ville", v.city, { required: true, minLength: 2, maxLength: 60 })}
          {field("price", "Prix (facultatif)", v.price ?? "", { maxLength: 60 })}
        </div>
        {field("contact", "Contact public", v.contact, { required: true, minLength: 4, maxLength: 120 })}
        <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" name="checked" required className="mt-0.5 size-5 accent-brand-500" />J&apos;ai vérifié cette offre.</label>
        <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" name="agreed" required className="mt-0.5 size-5 accent-brand-500" />Le prestataire accepte que l&apos;offre et ce contact soient publiés.</label>
        <button type="submit" className={btnPrimary}>{live ? "Mettre à jour" : "Publier"} ({OFFER_DAYS} jours)</button>
      </form>
      {live && (
        <form action={unpublishOfferAction}>
          <input type="hidden" name="id" value={ticketId} />
          <button type="submit" className={btnSecondary}>Retirer l&apos;offre</button>
        </form>
      )}
    </section>
  );
}
