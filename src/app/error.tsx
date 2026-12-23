"use client";

import Link from "next/link";
import { useEffect } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 p-6 text-center">
      <h1 className="font-display text-3xl font-semibold">Quelque chose n&apos;a pas marché</h1>
      <p className="text-ink-700">
        <span lang="en">Something went wrong.</span> <span lang="ar" dir="rtl">حدث خطأ ما.</span>
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className={btnPrimary}>Réessayer</button>
        <Link href="/urgence" className={btnSecondary}>Urgence</Link>
      </div>
    </main>
  );
}
