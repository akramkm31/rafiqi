import type { CardFields, ParsedCard } from "@/features/verification/cardParse";

/**
 * Card verification adapter.
 *
 * A QR code on its own proves nothing: anyone can print one. "Étudiant vérifié" is only legitimate when the
 * UNIVERSITY confirms the card, either through an endpoint or through a cryptographic signature inside the QR.
 * None of those exist yet, so by default this returns "pending" and the app says so honestly.
 *
 * To connect a university, set NEXT_PUBLIC_CARD_VERIFY_URL to an endpoint that accepts
 *   POST { "raw": "<QR content>" }
 * and answers
 *   { "verified": true | false, "student"?: { lastName, firstName, matricule, university, field, level } }
 */
export type VerifyResult =
  | { state: "verified"; student?: CardFields }
  | { state: "pending"; reason: "no_verifier" | "unreachable" }
  | { state: "rejected" };

export async function verifyCard(card: ParsedCard): Promise<VerifyResult> {
  const url = process.env.NEXT_PUBLIC_CARD_VERIFY_URL;
  if (!url || !card.raw) return { state: "pending", reason: "no_verifier" };

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw: card.raw }),
      signal: ctl.signal,
    });
    if (!res.ok) return { state: "pending", reason: "unreachable" };
    const json = (await res.json()) as { verified?: boolean; student?: CardFields };
    return json.verified ? { state: "verified", student: json.student } : { state: "rejected" };
  } catch {
    return { state: "pending", reason: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
