import { Alone } from "@/features/revision/components/Alone";

/** The revision assistant on its own, for students with an access code. By invitation: not for search engines. */
export const metadata = { title: "Laylat Al Ra'ad — My Rafiqi", description: "Ton assistant de révision pour les examens.", robots: { index: false, follow: false } };

export const viewport = { themeColor: "#071634" };

export default function RevisionPage() {
  return <Alone />;
}
