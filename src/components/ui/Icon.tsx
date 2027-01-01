import type { IconName } from "@/features/assistant/data";

export type IconId = IconName | "phone" | "send" | "mic" | "back" | "chev" | "access" | "undo" | "menu";

const P: Record<IconId, React.ReactNode> = {
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  people: <><circle cx="12" cy="8" r="3" /><path d="M6.5 20v-1.5A3.5 3.5 0 0 1 10 15h4a3.5 3.5 0 0 1 3.5 3.5V20" /><circle cx="5" cy="10" r="2" /><circle cx="19" cy="10" r="2" /><path d="M1.5 19v-1A2.5 2.5 0 0 1 4 15.5M22.5 19v-1a2.5 2.5 0 0 0-2.5-2.5" /></>,
  doc: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M9.5 12h6M9.5 16h6" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" /></>,
  home: <><path d="M4 11l8-7 8 7v9H5v-9z" /><path d="M10 20v-5h4v5" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  cap: <><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" /></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  ear: <><path d="M7 9a5 5 0 0 1 10 0c0 3-2 3.5-2.5 5.5S13 19 11 19s-3-1.5-3-3" /><path d="M10 9a2 2 0 0 1 4 0" /></>,
  wheel: <><circle cx="10" cy="5" r="1.8" /><path d="M10 8v6h5l3 5M7.5 11H13" /><path d="M8 15.5a4.5 4.5 0 1 0 6 5" /></>,
  brain: <><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 3 3 3 0 0 0 1.5 2.6A3 3 0 0 0 7 17a3 3 0 0 0 5 1V5a2 2 0 0 0-3-1z" /><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 3 3 3 0 0 1-1.5 2.6A3 3 0 0 1 17 17a3 3 0 0 1-5 1V5a2 2 0 0 1 3-1z" /></>,
  shield: <><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z" /><path d="M9 12l2 2 4-4" /></>,
  path: <><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" /></>,
  dots: <path d="M6 12h.01M12 12h.01M18 12h.01" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  hand: <path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V13c0 4-2 7-6 7s-5-2-6-5l-1.5-3a1.5 1.5 0 0 1 2.5-1.5L8 13" />,
  flag: <path d="M6 21V4M6 5h11l-2 4 2 4H6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  map: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  phone: <path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z" />,
  send: <path d="M5 12h14M13 6l6 6-6 6" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chev: <path d="M6 9l6 6 6-6" />,
  access: <><circle cx="12" cy="4.5" r="1.8" /><path d="M5 8.5l7 1.5 7-1.5M12 10v5M9 21l3-6 3 6" /></>,
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
};

/** Line icons: 24px grid, 2px stroke, round caps (same family as the brand's app-icon set). */
export function Icon({ name, size = 24, className }: { name: IconId; size?: number; className?: string }) {
  const flip = name === "send" || name === "back" || name === "undo";
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
      className={`${flip ? "rtl:-scale-x-100 " : ""}${className ?? ""}`}
    >
      {P[name]}
    </svg>
  );
}
