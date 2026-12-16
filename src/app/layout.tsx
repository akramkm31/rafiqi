import type { Metadata, Viewport } from "next";
import {
  Fredoka,
  Nunito_Sans,
  Cairo,
  IBM_Plex_Sans_Arabic,
  Atkinson_Hyperlegible,
} from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin", "latin-ext"], weight: ["500", "600"] });
const nunito = Nunito_Sans({ variable: "--font-nunito", subsets: ["latin", "latin-ext"], weight: ["400", "600", "700"] });
const cairo = Cairo({ variable: "--font-cairo", subsets: ["arabic", "latin"], weight: ["600", "700"] });
const plexAr = IBM_Plex_Sans_Arabic({ variable: "--font-plex-ar", subsets: ["arabic", "latin"], weight: ["400", "600"] });
const atkinson = Atkinson_Hyperlegible({ variable: "--font-atkinson", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Rafiqi — Bien démarrer à l'université",
  description:
    "Rafiqi accompagne les nouveaux étudiants des universités algériennes : un rafiq, des démarches guidées, un espace confidentiel.",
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
      <body className="min-h-dvh">{children}<PwaRegister /></body>
    </html>
  );
}
