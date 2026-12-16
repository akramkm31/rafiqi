import { norm } from "@/features/assistant/extract";

/**
 * Reads whatever a university card QR code contains.
 * The real format is NOT known yet (it differs by university): this parser accepts JSON, a URL with
 * query parameters, or "key: value" lines, and otherwise keeps the payload as opaque. It never guesses.
 * The QR content is untrusted input: it is only ever shown as plain text, never opened or rendered as HTML.
 *
 * A QR is read for identity and study fields only. Birth date and place are filled only by the Claude card
 * reader, which the student switches on. Nothing here classifies a person by origin, community or religion.
 */
export interface CardFields {
  lastName?: string;
  firstName?: string;
  matricule?: string;
  university?: string;
  field?: string;
  level?: string;
  lastNameAr?: string;
  firstNameAr?: string;
  branch?: string;
  birthDate?: string;
}

export interface ParsedCard {
  kind: "structured" | "url" | "opaque";
  fields: CardFields;
  /** Host of the URL when the QR is a link (shown to the user, never auto-opened). */
  host?: string;
  raw: string;
  /** Some fields were read from the printed text (OCR), which can be wrong. */
  printed?: boolean;
  /** Fields the two readers did not agree on: the student should look at them. */
  check?: (keyof CardFields)[];
  /** Claude did not answer: only the on-device OCR read the card. */
  ocrOnly?: boolean;
}

const ALIASES: Partial<Record<keyof CardFields, string[]>> = {
  lastName: ["nom", "name", "lastname", "last_name", "last name", "family", "familyname", "family_name", "surname", "nom de famille", "nomfr", "nom_fr", "nomlatin", "nom_latin", "اللقب"],
  firstName: ["prenom", "prenoms", "firstname", "first_name", "first name", "given", "givenname", "given_name", "prenomfr", "prenom_fr", "prenomlatin", "prenom_latin", "الاسم", "الإسم"],
  matricule: ["matricule", "mat", "matricule etudiant", "id", "student_id", "studentid", "student number", "numero", "num", "no", "n", "n etudiant", "numero etudiant", "n inscription", "n dinscription", "numero dinscription", "numero d'inscription", "رقم", "رقم التسجيل", "رقم الطالب"],
  university: ["universite", "univ", "etablissement", "university", "institution", "ecole", "جامعة", "الجامعة", "المؤسسة"],
  field: ["filiere", "specialite", "formation", "field", "program", "programme", "domaine", "speciality", "specialty", "مسار", "التخصص", "الشعبة", "الميدان"],
  level: ["niveau", "level", "annee", "year", "المستوى"],
};

/** Same normalisation on both sides, so "N° d'inscription" or "الإسم" match their alias. */
const key = (s: string) => norm(s).replace(/[^a-z0-9_\u0621-\u064a ]/g, "").replace(/\s+/g, " ").trim();

const clean = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "");

function assign(target: CardFields, name: string, value: unknown) {
  const k = key(name);
  const v = clean(value);
  if (!v || !k) return;
  for (const field of Object.keys(ALIASES) as (keyof CardFields)[]) {
    if (ALIASES[field]?.some((alias) => key(alias) === k) && !target[field]) { target[field] = v; return; }
  }
}

/** JSON objects may be nested, e.g. { "student": { … } }. Shallow keys win. */
function assignObject(target: CardFields, obj: object, depth = 0) {
  const nested: object[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === "object") nested.push(v);
    else assign(target, k, v);
  }
  if (depth < 3) for (const child of nested) assignObject(target, child, depth + 1);
}

export function parseCard(rawInput: string): ParsedCard {
  const raw = rawInput.replace(/^\uFEFF/, "").trim().slice(0, 4000);
  const fields: CardFields = {};

  // 1) JSON
  if (raw.startsWith("{") || raw.startsWith("[")) {
    try {
      const obj: unknown = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        assignObject(fields, obj);
        return { kind: "structured", fields, raw };
      }
    } catch { /* not JSON: keep going */ }
  }

  // 2) URL with query parameters, before or after "#"
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      u.searchParams.forEach((v, k) => assign(fields, k, v));
      new URLSearchParams(u.hash.split("?").pop()?.replace(/^#/, "")).forEach((v, k) => assign(fields, k, v));
      return { kind: "url", fields, host: u.host, raw };
    } catch { /* malformed URL: treat as opaque */ }
  }

  // 3) "key: value" or "key=value" segments
  const segs = raw.split(/[\n;|]+/).map((s) => s.trim()).filter(Boolean);
  let found = 0;
  for (const s of segs) {
    const m = s.match(/^([^:=：]{1,30})[:=：](.+)$/);
    if (m) { const before = JSON.stringify(fields); assign(fields, m[1], m[2]); if (JSON.stringify(fields) !== before) found++; }
  }
  if (found > 0) return { kind: "structured", fields, raw };

  return { kind: "opaque", fields, raw };
}

export const hasIdentity = (f: CardFields) => !!(f.matricule || f.lastName || f.firstName);
