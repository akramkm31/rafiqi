import { isGranted, POLICY_VERSION, PURPOSES, type Choices, type Purpose } from "@/lib/consents";
import { setConsents, type Member } from "@/server/desk/members";
import { cookieAttributes, cookieValue, sameMac, signText } from "@/server/members/session";

/**
 * The server's side of lib/consents.ts. A visitor's answers travel in a cookie the server signed: the page cannot
 * forge it, and it is their own dated proof. A signed-in student's answers are also written on their record, and that
 * record decides whatever the device says. No answer is a no.
 */
const COOKIE = "rafiqi_consent";
const DAYS = 180;

interface Told { granted: Purpose[]; refused: Purpose[] }
const known = (v: unknown): Purpose[] => (Array.isArray(v) ? PURPOSES.filter((p) => v.includes(p)) : []);

export function parseTold(body: unknown): Told | undefined {
  const b = body as { v?: unknown; granted?: unknown; refused?: unknown } | null;
  if (b?.v !== POLICY_VERSION || !Array.isArray(b.granted) || !Array.isArray(b.refused)) return undefined;
  const refused = known(b.refused);
  return { granted: known(b.granted).filter((p) => !refused.includes(p)), refused };
}

export async function consentCookie({ granted, refused }: Told, now = Date.now()) {
  const value = `${POLICY_VERSION}.${granted.join("-")}.${refused.join("-")}.${now}`;
  // Without the consent to keep things on this device it goes with the browser session.
  const age = granted.includes("save") ? `; Max-Age=${DAYS * 86_400}` : "";
  return `${COOKIE}=${value}.${await signText(`consent.${value}`)}${age}; ${cookieAttributes()}`;
}

export const clearConsentCookie = () => `${COOKIE}=; Max-Age=0; ${cookieAttributes()}`;

async function fromCookie(request: Request): Promise<Choices> {
  const [v, granted, refused, at, mac] = cookieValue(request, COOKIE)?.split(".") ?? [];
  if (v !== POLICY_VERSION || !mac || !sameMac(mac, await signText(`consent.${v}.${granted}.${refused}.${at}`))) return {};
  if (!(Date.now() - Number(at) < DAYS * 86_400_000)) return {};
  const date = new Date(Number(at)).toISOString();
  return Object.fromEntries([
    ...known(granted.split("-")).map((p) => [p, { granted: true, at: date, v }]),
    ...known(refused.split("-")).map((p) => [p, { granted: false, at: date, v }]),
  ]) as Choices;
}

export async function hasConsent(request: Request, purpose: Purpose, student: Member | undefined): Promise<boolean> {
  const onRecord = student?.consents?.[purpose];
  return isGranted(onRecord ? student!.consents : await fromCookie(request), purpose);
}

/** "save" is about one device, so it never goes on the student's record. Unchanged answers keep their first date. */
export function recordConsents(student: Member, { granted, refused }: Told, at = new Date().toISOString()) {
  const next: Choices = { ...student.consents };
  for (const p of PURPOSES) {
    if (p === "save") continue;
    const answer = granted.includes(p) ? true : refused.includes(p) ? false : undefined;
    if (answer === undefined || (next[p]?.granted === answer && next[p]?.v === POLICY_VERSION)) continue;
    next[p] = { granted: answer, at, v: POLICY_VERSION };
  }
  return setConsents(student.id, next);
}
