"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { loadAccount, normalizeMatricule, saveAccount, type Account } from "@/lib/account";
import { LANGS } from "@/i18n/copy";
import { tc, type CKey } from "@/i18n/copyCare";
import { useDemo } from "@/lib/store3";
import { L } from "@/features/hub/kit";
import { SavedAccounts } from "@/features/session/components/Session";
import { endStudentServerSession } from "@/features/session/studentServer";
import { logout, resume, savedAccounts } from "@/lib/session";

const NO_SERVER = L("Impossible de vérifier : connexion ou serveur indisponible. Réessaie.", "Could not check: no connection or the server is unavailable. Try again.", "تعذّر التحقق: لا اتصال أو الخادم غير متاح. حاول مجدداً.");
const CHECKING = L("Vérification…", "Checking…", "جارٍ التحقق…");
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

/**
 * Login by student number + date of birth (like at the university).
 * IMPORTANT: a date of birth is not a strong secret. Login opens an account saved on this device, or one the
 * administration added (which only gives back the name); a second factor must be added before accounts hold more.
 */
export function Login() {
  const hydrated = useHydrated();
  const [lang, setLang] = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  return (
    <div className="min-h-dvh bg-linear-to-b from-[#eef8fa] to-[#fefefe]">
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
          <Link href="/" aria-label="My Rafiqi" className="rounded-lg py-2"><Wordmark width={104} /></Link>
          <div className="relative">
            <label htmlFor="lg-lang" className="sr-only">{LANGS.find((l) => l.id === lang)?.label}</label>
            <select id="lg-lang" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-11 appearance-none rounded-xl border border-ink-100 bg-white ps-3.5 pe-9 text-sm font-semibold">
              {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <Icon name="chev" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-6 lg:py-16">{hydrated ? <Form lang={lang} /> : <div aria-busy="true" className="h-64" />}</main>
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

  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);

  /** A student added by the administration. Whoever is logged in on this device is put aside first. */
  const loginAsMember = async (): Promise<"ok" | "no" | "limit" | "network"> => {
    try {
      const res = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ matricule: mat, birthDate: birth }) });
      if (res.status === 429) return "limit";
      if (res.status >= 500) return "network";
      if (!res.ok) return "no";
      const { member } = (await res.json()) as { member: Pick<Account, "matricule" | "birthDate" | "firstName" | "lastName"> };
      if (!logout()) return "no";
      saveAccount({ ...member, status: "unverified", createdAt: new Date().toISOString() });
      return loadAccount()?.matricule === member.matricule ? "ok" : "no";
    } catch (err) {
      console.error("login: member check failed", err);
      return "network";
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setOffline(false);
    setMsg(null);
    const lockedMs = demo.login.until ? demo.login.until - Date.now() : 0;
    if (lockedMs > 0) { setMsg({ key: "lg.locked", vars: { m: Math.ceil(lockedMs / 60_000) } }); return; }
    const stored = savedAccounts();
    const mine = stored.find((a) => a.matricule && a.birthDate === birth && normalizeMatricule(a.matricule) === normalizeMatricule(mat));
    if (mine && resume(mine.id)) { endStudentServerSession(); window.location.replace("/accueil"); return; }
    const ok = !!account?.birthDate && normalizeMatricule(account.matricule ?? "") === normalizeMatricule(mat) && account.birthDate === birth;
    if (ok) {
      update((d) => ({ ...d, login: { fails: 0 } }));
      router.push("/accueil");
      return;
    }
    setBusy(true);
    const member = await loginAsMember();
    if (member === "ok") { window.location.replace("/accueil"); return; }
    setBusy(false);
    // The server's refusal to answer is not a wrong password: say so, and don't count it as a try.
    if (member === "network") { setOffline(true); return; }
    if (member === "limit") { setMsg({ key: "lg.locked", vars: { m: 15 } }); return; }
    if (account && account.status !== "visitor" && !account.birthDate) { setMsg({ key: "lg.noBirth" }); return; }
    const fails = demo.login.fails + 1;
    const until = fails >= MAX_FAILS ? Date.now() + LOCK_MS : undefined;
    update((d) => ({ ...d, login: { fails: until ? 0 : fails, until } }));
    // Same message whether the student number exists or not.
    setMsg(until ? { key: "lg.locked", vars: { m: 15 } } : { key: "lg.fail" });
  };

  return (
    <section className="mx-auto grid max-w-xl items-start gap-6 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
      <div>
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">{tc(lang, "lg.title")}</h1>
        <p className="mt-3 max-w-md text-lg text-ink-700">{tc(lang, "lg.sub")}</p>
        <p className="mt-6 hidden max-w-md items-start gap-3 rounded-2xl border border-brand-200 bg-white p-4 text-sm font-semibold text-brand-700 lg:flex">
          <Icon name="shield" size={22} className="shrink-0" />{tc(lang, "lg.note")}
        </p>
      </div>
      <div>
        <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-e2 sm:p-8">
          <SavedAccounts lang={lang} />
          {!account && savedAccounts().length === 0 && (
            <p role="note" className="mb-5 rounded-2xl bg-sun-50 px-4 py-3 text-sm font-semibold">{tc(lang, "lg.none")}</p>
          )}
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <label htmlFor={`${uid}-m`} className="mb-1 block font-semibold">{tc(lang, "lg.mat")}</label>
              <input id={`${uid}-m`} value={mat} onChange={(e) => setMat(e.target.value)} dir="ltr" autoComplete="username" autoCapitalize="characters" required className={inputBase} />
            </div>
            <div>
              <label htmlFor={`${uid}-b`} className="mb-1 block font-semibold">{tc(lang, "lg.birth")}</label>
              <input id={`${uid}-b`} type="date" value={birth} onChange={(e) => setBirth(e.target.value)} autoComplete="bday" required className={inputBase} />
            </div>
            {offline && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{NO_SERVER[lang]}</p>}
            {msg && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{tc(lang, msg.key, msg.vars)}</p>}
            <button type="submit" className={`${btnPrimary} w-full !rounded-xl`} disabled={busy || !mat.trim() || !birth}>{busy ? CHECKING[lang] : tc(lang, "lg.go")}</button>
          </form>
          <div className="mt-5 flex flex-col gap-2 border-t border-ink-100 pt-5">
            <Link href="/inscription" className={`${btnSecondary} w-full !rounded-xl`}>{tc(lang, "lg.create")}</Link>
            <Link href="/accueil#aide" className={`${btnGhost} w-full`}>{tc(lang, "lg.help")}</Link>
          </div>
        </div>
        <p className="mt-4 px-1 text-sm text-ink-500 lg:hidden">{tc(lang, "lg.note")}</p>
      </div>
    </section>
  );
}
