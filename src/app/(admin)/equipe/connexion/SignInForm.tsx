"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { btnGhost, btnPrimary, inputBase } from "@/components/ui";
import { FilmDoor, FilmWait } from "@/features/film/FilmDoor";
import { teamSignIn } from "@/features/team/actions";
import { useHydrated } from "@/hooks/useHydrated";

const nothing = () => {};

/** The team works in French: this page has no language button. */
export function SignInForm() {
  if (!useHydrated()) return <FilmWait />;
  return (
    <FilmDoor film="aide" title="Espace équipe" lang="fr" setLang={nothing} oneLang>
      <Form />
    </FilmDoor>
  );
}

function Form() {
  const uid = useId();
  const [error, action, pending] = useActionState(teamSignIn, null);
  // A wrong code empties the form: the identifier stays, so only the codes are typed again.
  const [identifier, setIdentifier] = useState("");
  return (
    <section>
      <p className="mb-4 text-ink-700">Réservé à l&apos;équipe My Rafiqi.</p>
      <form action={action} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5">
        <div>
          <label htmlFor={`${uid}-i`} className="mb-1 block font-semibold">Identifiant</label>
          <input id={`${uid}-i`} name="identifier" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" autoCapitalize="characters" spellCheck={false} className={inputBase} />
        </div>
        <div>
          <label htmlFor={`${uid}-c`} className="mb-1 block font-semibold">Code personnel</label>
          <input id={`${uid}-c`} name="code" type="password" required autoComplete="current-password" className={inputBase} />
        </div>
        <div>
          <label htmlFor={`${uid}-o`} className="mb-1 block font-semibold">Code à 6 chiffres</label>
          <input id={`${uid}-o`} name="otp" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} aria-describedby={`${uid}-oh`} className={`${inputBase} tracking-[.2em]`} />
          <p id={`${uid}-oh`} className="mt-1 text-sm text-ink-500">Dans ton application d&apos;authentification. Il change toutes les 30 secondes.</p>
        </div>
        {error && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{error}</p>}
        <button type="submit" className={`${btnPrimary} w-full !rounded-xl`} disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
        <p className="text-sm text-ink-500">La session se ferme après 8 heures.</p>
      </form>
      <Link href="/connexion" className={`${btnGhost} mt-3 w-full`}>Tu es étudiant ? Connexion étudiant</Link>
    </section>
  );
}
