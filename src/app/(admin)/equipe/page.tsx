import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { btnGhost } from "@/components/ui";
import { teamSignOut } from "@/features/team/actions";
import { getViewer } from "@/server/auth/session";
import { requireAccess } from "@/server/guard";
import { inbox, INBOX_ROLES } from "@/server/support/store";
import { CATEGORY, KIND, STATUS, when } from "./labels";

export const metadata = { title: "Boîte de l'équipe — My Rafiqi", robots: { index: false, follow: false } };

export default function InboxPage({ searchParams }: PageProps<"/equipe">) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">Boîte de l&apos;équipe</h1>
        <form action={teamSignOut}><button type="submit" className={btnGhost}>Se déconnecter</button></form>
      </header>
      <Suspense fallback={<p>Chargement…</p>}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Inbox({ searchParams }: { searchParams: PageProps<"/equipe">["searchParams"] }) {
  // Team members sign in on their own page, not the students' one.
  await connection(); // the session check compares with the current time: request time only
  if (!(await getViewer())) redirect("/equipe/connexion");
  const viewer = await requireAccess({ admin: INBOX_ROLES });
  const closed = (await searchParams).closed === "1";
  const list = await inbox(viewer, closed);

  return (
    <>
      <nav className="flex flex-wrap gap-2">
        <Link href="/equipe" aria-current={closed ? undefined : "page"} className={`${btnGhost} ${closed ? "" : "underline"}`}>À traiter</Link>
        <Link href="/equipe?closed=1" aria-current={closed ? "page" : undefined} className={`${btnGhost} ${closed ? "underline" : ""}`}>Clos</Link>
        {/* A full page load reads the list from the database again. */}
        <a href={closed ? "/equipe?closed=1" : "/equipe"} className={btnGhost}>Actualiser</a>
      </nav>
      {list.length === 0 ? <p className="rounded-2xl bg-white p-6 shadow-e2">Aucune demande.</p> : (
        <ul className="divide-y divide-ink-100 rounded-2xl bg-white shadow-e2">
          {list.map((t) => (
            <li key={t.id}>
              <Link href={`/equipe/${t.id}`} prefetch={false} className="flex min-h-16 flex-wrap items-center gap-3 px-5 py-3 hover:bg-ink-50">
                {t.urgent && <span className="rounded-full bg-danger-100 px-2.5 py-0.5 text-xs font-bold text-danger-600">Urgent</span>}
                <span className="font-semibold">{KIND[t.kind]} · {CATEGORY[t.category]}</span>
                <span className="flex-1 text-ink-700" dir="auto">{t.senderName ?? "Anonyme"}</span>
                <span className="text-sm text-ink-500">{when(t.createdAt)}</span>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">{STATUS[t.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
