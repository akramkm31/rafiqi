"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { loadAccount } from "@/lib/account";
import { LANGS } from "@/i18n/copy";
import { tc, type CKey } from "@/i18n/copyCare";
import { useDemo } from "@/lib/store3";

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

/**
 * Login by student number + date of birth (like at the university).
 * IMPORTANT: a date of birth is not a strong secret. In this version login only checks the account saved on this
 * device; a second factor (one-time code) must be added before real accounts exist.
 */
export function Login() {
  const hydrated = useHydrated();
  const [lang, setLang] = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  return (
    <div className="min-h-dvh bg-ink-50">
      <header className="flex h-16 items-center justify-between border-b border-ink-100 bg-white px-4 sm:px-8">
        <Link href="/" aria-label="rafiqi" className="rounded-lg py-2"><Wordmark width={100} /></Link>
        <div className="relative">
          <label htmlFor="lg-lang" className="sr-only">Langue</label>
          <select id="lg-lang" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3 pe-8 text-sm font-semibold">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Icon name="chev" size={14} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2" />
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-10">{hydrated ? <Form lang={lang} /> : <div aria-busy="true" className="h-64" />}</main>
    </div>
  );
}

function Form({ lang }: { lang: ReturnType<typeof useLang>[0] }) {
  const router = useRouter();
  const uid = useId();
  const [demo, update] = useDemo();
  const [mat, setMat] = useState("");
  const [birth, setBirth] = useState("");
  const [msg, setMsg] = useState<{ key: CKey; vars?: Record<string, number> } | null>(null);
  const [account] = useState(() => loadAccount());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const lockedMs = demo.login.until ? demo.login.until - Date.now() : 0;
    if (lockedMs > 0) { setMsg({ key: "lg.locked", vars: { m: Math.ceil(lockedMs / 60_000) } }); return; }
    if (!account || account.status === "visitor") { setMsg({ key: "lg.none" }); return; }
    if (!account.birthDate) { setMsg({ key: "lg.noBirth" }); return; }
    const ok = account.matricule?.toUpperCase() === mat.trim().toUpperCase() && account.birthDate === birth;
    if (ok) {
      update((d) => ({ ...d, login: { fails: 0 } }));
      router.push("/accueil");
      return;
    }
    const fails = demo.login.fails + 1;
    const until = fails >= MAX_FAILS ? Date.now() + LOCK_MS : undefined;
    update((d) => ({ ...d, login: { fails: until ? 0 : fails, until } }));
    // Same message whether the student number exists or not.
    setMsg(until ? { key: "lg.locked", vars: { m: 15 } } : { key: "lg.fail" });
  };

  return (
    <section className="rounded-[28px] bg-white p-6 shadow-e2 sm:p-8">
      <h1 className="font-display text-3xl font-semibold">{tc(lang, "lg.title")}</h1>
      <p className="mt-1 text-ink-700">{tc(lang, "lg.sub")}</p>
      {!account && (
        <p role="note" className="mt-4 rounded-2xl bg-sun-50 px-4 py-3 text-sm font-semibold">
          {tc(lang, "lg.none")} <Link href="/inscription" className="underline">{tc(lang, "lg.create")}</Link>
        </p>
      )}
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor={`${uid}-m`} className="mb-1 block font-semibold">{tc(lang, "lg.mat")}</label>
          <input id={`${uid}-m`} value={mat} onChange={(e) => setMat(e.target.value)} dir="ltr" autoComplete="username" autoCapitalize="characters" required className={inputBase} />
        </div>
        <div>
          <label htmlFor={`${uid}-b`} className="mb-1 block font-semibold">{tc(lang, "lg.birth")}</label>
          <input id={`${uid}-b`} type="date" value={birth} onChange={(e) => setBirth(e.target.value)} autoComplete="bday" required className={inputBase} />
        </div>
        {msg && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{tc(lang, msg.key, msg.vars)}</p>}
        <button type="submit" className={`${btnPrimary} w-full`} disabled={!mat.trim() || !birth}>{tc(lang, "lg.go")}</button>
      </form>
      <p className="mt-4 text-xs text-ink-500">{tc(lang, "lg.note")}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/inscription" className={btnSecondary}>{tc(lang, "lg.create")}</Link>
        <Link href="/accueil#aide" className={btnGhost}>{tc(lang, "lg.help")}</Link>
      </div>
    </section>
  );
}
