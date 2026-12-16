"use client";

import { useCallback, useEffect, useState } from "react";
import { L, useStored } from "@/features/hub/kit";
import type { NewTicket, Receipt, TicketKind, TicketView } from "./schema";

/** Talks to /api/desk. Throws when the server can't be reached or fails; known refusals come back as `error`. */
async function desk<T>(op: string, input: unknown): Promise<T | { error: "limit" | "validation" | "unknown" }> {
  const res = await fetch("/api/desk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, input }) });
  const body = (await res.json()) as T & { error?: string };
  if (res.ok) return body;
  if (body.error === "limit" || body.error === "validation" || body.error === "unknown") return { error: body.error };
  throw new Error(`desk ${op} ${res.status}`);
}

export async function replyToTicket(input: Receipt & { message: string }): Promise<SendError | undefined> {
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
  unknown: L("Cette demande n'existe plus.", "This request no longer exists.", "لم يعد هذا الطلب موجوداً."),
};
export type SendError = keyof typeof SEND_ERRORS;

/** Sends and returns the receipt, or the reason it did not leave. Never pretends it did. */
export async function trySend(ticket: NewTicket): Promise<{ receipt: Receipt } | { error: SendError }> {
  try {
    return await desk<{ receipt: Receipt }>("send", ticket);
  } catch (e) {
    console.error("support: send failed", e);
    return { error: "network" };
  }
}

type Stored = Receipt & { kind: TicketKind };

/** The requests sent from this device, with their current status and replies. */
export function useMyTickets(consent: boolean) {
  const [receipts, setReceipts, saveFailed] = useStored<Stored[]>("receipts", [], consent);
  const [tickets, setTickets] = useState<TicketView[]>();
  const [offline, setOffline] = useState(false);
  const [version, setVersion] = useState(0);
  const key = receipts.map((r) => r.id).join();

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = receipts.length ? await desk<{ tickets: TicketView[] }>("mine", receipts.map(({ id, token }) => ({ id, token }))) : { tickets: [] };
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
