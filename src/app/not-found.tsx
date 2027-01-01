import "@/app/film-fonts.css";
import Link from "next/link";
import { btnPrimary, btnSecondary } from "@/components/ui";

export const metadata = { title: "Page introuvable — My Rafiqi" };

export default function NotFound() {
  return (
    <div className="film-app film-body" data-look="dark">
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 p-6 text-center">
      <h1 className="font-display text-3xl font-semibold">Cette page n&apos;existe pas</h1>
      <p className="text-ink-700">
        <span lang="en">This page doesn&apos;t exist.</span> <span lang="ar" dir="rtl">هذه الصفحة غير موجودة.</span>
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className={btnPrimary}>Retour à l&apos;accueil</Link>
        <Link href="/urgence" className={btnSecondary}>Urgence</Link>
      </div>
    </main>
    </div>
  );
}
