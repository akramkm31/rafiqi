import type { Viewport } from "next";
import { Alone } from "@/features/revision/components/Alone";

/** The revision assistant on its own, for students with an access code. By invitation: not for search engines. */
export const metadata = { title: "Laylat Al Ra'ad — My Rafiqi", description: "Ton assistant de révision pour les examens.", robots: { index: false, follow: false } };

/** On Android the keyboard then shrinks the page instead of covering the writing box. */
export const viewport: Viewport = { themeColor: "#071634", interactiveWidget: "resizes-content" };

export default function RevisionPage() {
  return <Alone />;
}
