import type { Metadata, Viewport } from "next";
import {
  Fredoka,
  Nunito_Sans,
  Cairo,
  IBM_Plex_Sans_Arabic,
  Atkinson_Hyperlegible,
} from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// No automatic fallback on the Latin fonts: it is Arial, which has Arabic letters and would be used before Cairo and Plex Arabic.
const fredoka = Fredoka({ adjustFontFallback: false, variable: "--font-fredoka", subsets: ["latin", "latin-ext"], weight: ["500", "600"] });
const nunito = Nunito_Sans({ adjustFontFallback: false, variable: "--font-nunito", subsets: ["latin", "latin-ext"], weight: ["400", "600", "700"] });
// Only the two fonts of the first (French) screen are preloaded; the others load when a page uses them.
const cairo = Cairo({ preload: false, variable: "--font-cairo", subsets: ["arabic", "latin"], weight: ["600", "700"] });
const plexAr = IBM_Plex_Sans_Arabic({ preload: false, variable: "--font-plex-ar", subsets: ["arabic", "latin"], weight: ["400", "600"] });
const atkinson = Atkinson_Hyperlegible({ adjustFontFallback: false, preload: false, variable: "--font-atkinson", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });

/** Every page is made at request time: its scripts carry the nonce of this answer (src/proxy.ts), which a stored page cannot. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    siteName: "My Rafiqi",
    locale: "fr_DZ",
    alternateLocale: ["ar_DZ", "en_GB"],
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "My Rafiqi" }],
  },
  twitter: { card: "summary" },
  title: "My Rafiqi — Bien démarrer à l'université",
  description:
    "My Rafiqi accompagne les nouveaux étudiants des universités algériennes : un rafiq, des démarches guidées, un espace confidentiel.",
};

export const viewport: Viewport = {
  themeColor: "#007A78",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      dir="ltr"
      suppressHydrationWarning
      className={`${fredoka.variable} ${nunito.variable} ${cairo.variable} ${plexAr.variable} ${atkinson.variable}`}
    >
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
