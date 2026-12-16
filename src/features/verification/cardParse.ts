import { norm } from "@/features/assistant/extract";

/**
 * Reads whatever a university card QR code contains.
 * The real format is NOT known yet (it differs by university): this parser accepts JSON, a URL with
 * query parameters, or "key: value" lines, and otherwise keeps the payload as opaque. It never guesses.
 * The QR content is untrusted input: it is only ever shown as plain text, never opened or rendered as HTML.
 *
 * DATA MINIMISATION: only the fields Rafiqi needs are kept. Place and date of birth are deliberately
 * NOT extracted even if present, and nothing here classifies a person by origin, community or religion.
 */
export interface CardFields {
  lastName?: string;
  firstName?: string;
  matricule?: string;
  university?: string;
  field?: string;
  level?: string;
}

export interface ParsedCard {
  kind: "structured" | "url" | "opaque";
  fields: CardFields;
  /** Host of the URL when the QR is a link (shown to the user, never auto-opened). */
  host?: string;
  raw: string;
}

const ALIASES: Record<keyof CardFields, string[]> = {
  lastName: ["nom", "name", "lastname", "last_name", "last name", "family", "familyname", "surname", "اللقب"],
  firstName: ["prenom", "firstname", "first_name", "first name", "given", "givenname", "الاسم"],
  matricule: ["matricule", "id", "student_id", "studentid", "numero", "num", "no", "n", "رقم", "رقم التسجيل"],
  university: ["universite", "etablissement", "university", "institution", "ecole", "جامعة"],
  field: ["filiere", "specialite", "formation", "field", "program", "programme", "domaine", "مسار", "التخصص"],
  level: ["niveau", "level", "annee", "year", "المستوى"],
};

const clean = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "");

function assign(target: CardFields, key: string, value: unknown) {
  const k = norm(key).replace(/[^a-z0-9_؀-ۿ ]/g, "");
  const v = clean(value);
  if (!v) return;
  for (const field of Object.keys(ALIASES) as (keyof CardFields)[]) {
    if (ALIASES[field].map(norm).includes(k) && !target[field]) { target[field] = v; return; }
  }
}

export function parseCard(rawInput: string): ParsedCard {
  const raw = rawInput.trim().slice(0, 4000);
  const fields: CardFields = {};

  // 1) JSON
  if (raw.startsWith("{")) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) assign(fields, k, v);
      return { kind: "structured", fields, raw };
    } catch { /* not JSON: keep going */ }
  }

  // 2) URL with query parameters
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      u.searchParams.forEach((v, k) => assign(fields, k, v));
      return { kind: "url", fields, host: u.host, raw };
    } catch { /* malformed URL: treat as opaque */ }
  }

  // 3) "key: value" or "key=value" segments
  const segs = raw.split(/[\n;|]+/).map((s) => s.trim()).filter(Boolean);
  let found = 0;
  for (const s of segs) {
    const m = s.match(/^([^:=]{1,30})[:=](.+)$/);
    if (m) { const before = JSON.stringify(fields); assign(fields, m[1], m[2]); if (JSON.stringify(fields) !== before) found++; }
  }
  if (found > 0) return { kind: "structured", fields, raw };

  return { kind: "opaque", fields, raw };
}

export const hasIdentity = (f: CardFields) => !!(f.matricule || f.lastName || f.firstName);
