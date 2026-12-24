import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { isPartnerRequest, MESSAGE_MAX, OFFER_CATEGORIES } from "@/features/support/schema";
import { OfferPublisher } from "@/features/offers/components/OfferPublisher";
import { answerTicket, closeTicket } from "@/features/team/actions";
import { audit } from "@/server/audit";
import { decide } from "@/server/auth/access";
import { getViewer } from "@/server/auth/session";
import { requireAccess } from "@/server/guard";
import { OFFER_ROLES, offerForTicket } from "@/server/offers/store";
import { INBOX_ROLES, markRead, ticketForTeam } from "@/server/support/store";
import { CATEGORY, KIND, STATUS, when } from "../labels";

export const metadata = { title: "Demande — My Rafiqi", robots: { index: false, follow: false } };

export default function TicketPage({ params }: PageProps<"/equipe/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-8">
      <Link href="/equipe" className={btnGhost}>← Retour à la boîte</Link>
      <Suspense fallback={<p>Chargement…</p>}>
        <Ticket params={params} />
      </Suspense>
    </main>
  );
}

async function Ticket({ params }: { params: PageProps<"/equipe/[id]">["params"] }) {
  await connection(); // the session check compares with the current time: request time only
  if (!(await getViewer())) redirect("/equipe/connexion");
  const viewer = await requireAccess({ admin: INBOX_ROLES });
  const id = z.uuid().safeParse((await params).id);
  const ticket = id.success ? await ticketForTeam(viewer, id.data) : undefined;
  if (!ticket) {
    if (id.success) await audit({ actorId: viewer.id, action: "ticket.denied", targetType: "ticket", targetId: id.data });
    notFound();
  }

  // Every read of a student's message is recorded, and the student sees "read".
  await audit({ actorId: viewer.id, action: "ticket.read", targetType: "ticket", targetId: ticket.id });
  if (ticket.status === "sent") await markRead(ticket.id);
  const status = ticket.status === "sent" ? "read" : ticket.status;
  // Recruitment requests are not offers: only the offer types can be published.
  const offerType = decide(viewer, { admin: OFFER_ROLES }) !== "ok" ? undefined : OFFER_CATEGORIES.find((c) => c === ticket.category);
  const offer = offerType ? await offerForTicket(ticket.id) : undefined;

  return (
    <article className="space-y-4 rounded-2xl bg-white p-5 shadow-e2 sm:p-6">
      <header>
        <h1 className="font-display text-2xl font-semibold">{KIND[ticket.kind]} · {CATEGORY[ticket.category]}</h1>
        <p className="text-sm text-ink-700">{STATUS[status]} · {when(ticket.createdAt)} · langue : {ticket.lang}</p>
        <p dir="auto">De : <strong>{ticket.senderName ?? "Anonyme"}</strong>{ticket.contact && <> · Contact : <strong>{ticket.contact}</strong></>}</p>
      </header>
      <ul className="space-y-3">
        {ticket.thread.map((m, i) => (
          <li key={i} className={`max-w-[88%] rounded-3xl px-4 py-3 ${m.fromTeam ? "ms-auto bg-brand-100" : "border border-sun-300 bg-sun-100"}`}>
            <p className="text-xs font-bold text-ink-500">{m.fromTeam ? "Équipe" : isPartnerRequest(ticket.category) ? "Demandeur" : "Étudiant"} · {when(m.at)}</p>
            <p className="whitespace-pre-wrap" dir="auto">{m.body}</p>
          </li>
        ))}
      </ul>
      {offerType && (
        <OfferPublisher ticketId={ticket.id} category={offerType} offer={offer}
          defaults={{ title: ticket.senderName ?? "", description: ticket.thread[0]?.body ?? "", contact: ticket.contact ?? "" }} />
      )}
      {ticket.status !== "closed" && (
        <>
          {isPartnerRequest(ticket.category) ? (
            <p className="rounded-2xl bg-sun-100 p-4 text-sm font-semibold">Cette personne ne voit pas les réponses dans l&apos;app : contacte-la directement ({ticket.contact}), puis clos la demande.</p>
          ) : (
          <form action={answerTicket} className="space-y-2">
            <input type="hidden" name="id" value={ticket.id} />
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Ta réponse</span>
              <textarea name="message" required rows={4} maxLength={MESSAGE_MAX} dir="auto" className="w-full rounded-2xl border border-ink-300 p-4" />
            </label>
            <button type="submit" className={btnPrimary}>Répondre</button>
          </form>
          )}
          <form action={closeTicket}>
            <input type="hidden" name="id" value={ticket.id} />
            <button type="submit" className={btnSecondary}>Clore la demande</button>
          </form>
        </>
      )}
    </article>
  );
}
