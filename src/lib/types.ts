export type Lang = "fr" | "ar" | "en";

export type Role = "newcomer" | "rafiq" | "explorer";
export type Origin = "algerian" | "foreign" | "undisclosed";
export type Arrival = "here" | "planned";
export type NextChoice = "match" | "guide" | "safe" | "browse";

export type StepId =
  | "name"
  | "role"
  | "origin"
  | "country"
  | "arrival"
  | "place"
  | "studyLang"
  | "living"
  | "seeking"
  | "offering"
  | "access"
  | "accessHelp"
  | "recap"
  | "next";

export interface Profile {
  language: Lang;
  name?: string;
  role?: Role;
  origin?: Origin;
  country?: string; // ISO-like code from data.ts
  arrival?: Arrival;
  city?: string; // wilaya id
  university?: string;
  field?: string; // field id
  /** Foreign students: the language they follow courses in most easily. */
  studyLang?: string;
  /** Algerian newcomers: at home with family, or from another wilaya. */
  living?: string;
  seeking: string[];
  offering: string[];
  /** access need ids. "none" / "private" are explicit non-answers. */
  access: string[];
  accessPrefs: string[]; // chosen help ids, applied to the UI immediately
  consent: boolean;
  next?: NextChoice;
}

/** Assistant text is stored as a key + vars so it re-renders when the language changes. */
export type Message =
  | {
      id: string;
      from: "assistant";
      key: string;
      vars?: Record<string, string>;
      strong?: boolean;
      /** Extra sentences appended to the same bubble (acknowledgements are grouped, not spammed). */
      parts?: { key: string; vars?: Record<string, string> }[];
    }
  | { id: string; from: "user"; kind: "text"; text: string }
  | { id: string; from: "user"; kind: "choice"; step: StepId; values: string[] };

export interface FlowState {
  profile: Profile;
  messages: Message[];
  answered: Partial<Record<StepId, boolean>>;
  started: boolean;
  /** Snapshots for the "Retour" button. */
  past: Omit<FlowState, "past">[];
  /** How many times in a row the assistant failed to understand free text. */
  misses: number;
}

export interface Prefs {
  scale: 100 | 125 | 150;
  contrast: boolean;
  dyslexia: boolean;
  reduceMotion: boolean;
  readAloud: boolean;
}
