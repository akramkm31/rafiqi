"use client";

import { useCallback, useEffect, useState } from "react";
import { L, readStored, useStored } from "@/features/hub/kit";
import { createSendKeys } from "@/lib/sendKey";
import type { NewTicket, Receipt, TicketKind, TicketView } from "./schema";

/** Talks to /api/desk. Throws when the server can't be reached or fails; known refusals come back as `error`. */
async function desk<T>(op: string, input: unknown, key?: string): Promise<T | { error: Exclude<SendError, "network"> }> {
  const res = await fetch("/api/desk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, input, key }) });
  const body = (await res.json()) as T & { error?: string };
  if (res.ok) return body;
  if (body.error && body.error !== "network" && Object.hasOwn(SEND_ERRORS, body.error)) return { error: body.error as Exclude<SendError, "network"> };
  throw new Error(`desk ${op} ${res.status}`);
}

export async function replyToTicket(input: { id: string; token?: string } & { message: string }): Promise<SendError | undefined> {
  try {
    const res = await desk<{ ok: true }>("reply", input);
    return "error" in res ? res.error : undefined;
  } catch (e) {
    console.error("support: reply failed", e);
    return "network";
  }
}

export const SEND_ERRORS = {
  network: L("Pas envoyé : connexion ou serveur indisponible. Ton texte est toujours là, réessaie.", "Not sent: no connection or the server is unavailable. Your text is still here, try again.", "لم يُرسل: لا اتصال أو الخادم غير متاح. نصك ما زال هنا، حاول مجدداً."),
  limit: L("Trop d'envois depuis ce réseau. Réessaie dans 15 minutes.", "Too many sends from this network. Try again in 15 minutes.", "إرسالات كثيرة من هذه الشبكة. حاول بعد 15 دقيقة."),
  validation: L("Écris au moins quelques mots (5 caractères).", "Write at least a few words (5 characters).", "اكتب بضع كلمات على الأقل (5 أحرف)."),
  quota: L("Tu as atteint la limite d'envois pour ce type de demande. Un signalement urgent reste possible.", "You have reached the sending limit for this kind of request. An urgent report is still possible.", "بلغت حد الإرسال لهذا النوع من الطلبات. يبقى البلاغ العاجل ممكناً."),
  full: L("Pas envoyé : la boîte de l'équipe est pleine pour l'instant. Un signalement urgent reste possible.", "Not sent: the team's inbox is full for now. An urgent report is still possible.", "لم يُرسل: صندوق الفريق ممتلئ حالياً. يبقى البلاغ العاجل ممكناً."),
  wait: L("Tu as déjà ajouté plusieurs messages. Attends la réponse de l'équipe.", "You have already added several messages. Wait for the team's answer.", "أضفت عدة رسائل. انتظر رد الفريق."),
  consent: L("Pas envoyé : cette question touche à ta santé, il faut ton accord.", "Not sent: this question is about your health, your consent is needed.", "لم يُرسل: هذا السؤال يخص صحتك ويلزم موافقتك."),
  unknown: L("Cette demande n'existe plus.", "This request no longer exists.", "لم يعد هذا الطلب موجوداً."),
};
export type SendError = keyof typeof SEND_ERRORS;

const keys = createSendKeys();

/** Sends and returns the receipt, or the reason it did not leave. Never pretends it did. */
export async function trySend(ticket: NewTicket): Promise<{ receipt: Receipt } | { error: SendError }> {
  try {
    const sent = await desk<{ receipt: Receipt }>("send", ticket, keys.of(ticket));
    // Only a clear answer ends it. After a lost one the request may be there already: the next try has the same key.
    keys.done(ticket);
    return sent;
  } catch (e) {
    console.error("support: send failed", e);
    return { error: "network" };
  }
}

type Stored = Receipt & { kind: TicketKind };

/** The proofs of what was sent from here, for the erase request. */
export const loadReceipts = (): Receipt[] => readStored<Stored[]>("receipts", []).map(({ id, token }) => ({ id, token }));

/** The requests sent from this device, with their current status and replies. */
export function useMyTickets() {
  const [receipts, setReceipts, saveFailed] = useStored<Stored[]>("receipts", []);
  const [tickets, setTickets] = useState<TicketView[]>();
  const [offline, setOffline] = useState(false);
  const [version, setVersion] = useState(0);
  const key = receipts.map((r) => r.id).join();

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        // Asked even without a receipt: a signed-in student finds their requests on any device.
        const res = await desk<{ tickets: TicketView[] }>("mine", receipts.map(({ id, token }) => ({ id, token })));
        if ("error" in res) throw new Error(res.error);
        const list = res.tickets;
        if (live) { setTickets(list); setOffline(false); }
      } catch (e) {
        console.error("support: could not load requests", e);
        if (live) setOffline(true);
      }
    };
    void load();
    return () => { live = false; };
    // `key` stands for `receipts`: the array is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  const add = (receipt: Receipt, kind: TicketKind) => setReceipts([{ ...receipt, kind }, ...receipts].slice(0, 50));
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  return { receipts, tickets, offline, add, refresh, saveFailed };
}
