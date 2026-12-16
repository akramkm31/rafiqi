"use client";

import { useActionState } from "react";
import { btnPrimary, inputBase } from "@/components/ui";
import { teamSignIn } from "@/features/team/actions";

export function SignInForm() {
  const [error, action, pending] = useActionState(teamSignIn, null);
  return (
    <form action={action} className="space-y-4 rounded-2xl bg-white p-6 shadow-e2">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">Identifiant</span>
        <input name="identifier" required autoComplete="username" className={inputBase} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">Code personnel</span>
        <input name="code" type="password" required autoComplete="current-password" className={inputBase} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">Code de l&apos;application d&apos;authentification</span>
        <input name="otp" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} className={inputBase} />
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-danger-600">{error}</p>}
      <button type="submit" className={`${btnPrimary} w-full`} disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
    </form>
  );
}
