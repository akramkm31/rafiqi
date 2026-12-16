"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { displayName, loadAccount, saveAccount, type Account } from "@/lib/account";
import { hasIdentity, parseCard, type CardFields, type ParsedCard } from "@/features/verification/cardParse";
import { verifyCard } from "@/features/verification/cardVerify";
import { LANGS } from "@/i18n/copy";
import { ts, type SKey } from "@/i18n/copySignup";
import { detectLang, loadFlow } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { QrScanner } from "@/features/verification/components/QrScanner";
import { StatusBadge } from "@/features/verification/components/StatusBadge";

type Step = "choose" | "scan" | "review" | "checking" | "form" | "done";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MATRICULE = /^[A-Za-z0-9/-]{4,20}$/;

export function Signup() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  return hydrated ? <Flow /> : <div aria-busy="true" className="min-h-dvh" />;
}

function Flow() {
  const router = useRouter();
  const [existing] = useState<Account | undefined>(() => loadAccount());
  const [upgrading] = useState(() => window.location.hash === "#scan" && !!existing && existing.status !== "visitor");
  const [lang, setLang] = useState<Lang>(() => loadFlow()?.profile.language ?? detectLang());
  const [step, setStep] = useState<Step>(upgrading ? "scan" : "choose");
  const [card, setCard] = useState<ParsedCard | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [notice, setNotice] = useState<SKey | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  // Move focus to the step title whenever the step changes.
  useEffect(() => {
    const h = document.getElementById("su-main")?.querySelector<HTMLElement>("h1");
    h?.setAttribute("tabindex", "-1");
    h?.focus({ preventScroll: true });
  }, [step]);

  const finish = (a: Account) => {
    saveAccount(a);
    setAccount(a);
    setStep("done");
  };

  const onScan = (raw: string) => {
    setCard(parseCard(raw));
    setStep("review");
  };

  /** Confirmed card → ask the university. Never claim "verified" unless the university said so. */
  const confirmCard = async () => {
    if (!card) return;
    setStep("checking");
    setNotice(null);
    const base: Account = { ...(existing ?? { createdAt: new Date().toISOString() }), status: "pending", createdAt: existing?.createdAt ?? new Date().toISOString(), cardHost: card.host };
    const f: CardFields = card.fields;
    const merged: Account = { ...base, lastName: f.lastName ?? base.lastName, firstName: f.firstName ?? base.firstName, matricule: f.matricule ?? base.matricule, university: f.university ?? base.university, field: f.field ?? base.field, level: f.level ?? base.level };
    const res = await verifyCard(card);
    if (res.state === "verified") {
      const s = res.student ?? {};
      finish({ ...merged, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)), status: "verified", verifiedAt: new Date().toISOString() });
    } else if (res.state === "rejected") {
      setNotice("vf.rejected");
      setStep("scan");
    } else {
      setNotice(res.reason === "unreachable" ? "vf.unreachable" : "vf.pendingText");
      finish({ ...merged, status: "pending" });
    }
  };

  const visitor = () => {
    saveAccount({ status: "visitor", createdAt: new Date().toISOString() });
    router.push("/accueil");
  };

  return (
    <div className="min-h-dvh">
      <header className="flex h-16 items-center justify-between border-b border-ink-100 bg-white px-4 sm:px-8">
        <Link href="/" aria-label="rafiqi" className="rounded-lg py-2"><Wordmark width={104} /></Link>
        <div className="relative">
          <label htmlFor="su-lang" className="sr-only">{LANGS.find((l) => l.id === lang)?.label}</label>
          <select id="su-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-11 appearance-none rounded-xl border border-ink-300 bg-white ps-3.5 pe-9 text-sm font-semibold">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Icon name="chev" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
        </div>
      </header>

      <main id="su-main" className="mx-auto w-full max-w-3xl p-4 sm:p-8">
        {step === "choose" && <Choose lang={lang} onCard={() => setStep("scan")} onForm={() => { setCard(null); setStep("form"); }} onVisitor={visitor} />}

        {step === "scan" && (
          <Panel lang={lang} title={ts(lang, "sc.title")} onBack={() => setStep(upgrading ? "choose" : "choose")}>
            {notice && <p role="alert" className="mb-4 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{ts(lang, notice)}</p>}
            <QrScanner lang={lang} onResult={onScan} onUseForm={() => { setCard(null); setStep("form"); }} />
          </Panel>
        )}

        {step === "review" && card && (
          <Review lang={lang} card={card} onConfirm={() => void confirmCard()} onRetry={() => setStep("scan")} onForm={() => setStep("form")} />
        )}

        {step === "checking" && (
          <Panel lang={lang} title={ts(lang, "vf.checking")}>
            <p role="status" className="text-ink-700">{ts(lang, "vf.checking")}</p>
          </Panel>
        )}

        {step === "form" && (
          <FormStep lang={lang} fromCard={card} existing={existing} onBack={() => setStep("choose")} onDone={finish} />
        )}

        {step === "done" && account && <Done lang={lang} account={account} notice={notice} />}
      </main>
    </div>
  );
}

/* ───────────────────────── Choose ───────────────────────── */

function Choose({ lang, onCard, onForm, onVisitor }: { lang: Lang; onCard: () => void; onForm: () => void; onVisitor: () => void }) {
  const items: { id: string; icon: IconId; title: SKey; desc: SKey; badge: SKey; tone: string; run: () => void }[] = [
    { id: "card", icon: "shield", title: "su.o1", desc: "su.o1d", badge: "su.o1b", tone: "bg-brand-500 text-white", run: onCard },
    { id: "form", icon: "user", title: "su.o2", desc: "su.o2d", badge: "su.o2b", tone: "bg-sun-500 text-ink-900", run: onForm },
    { id: "visit", icon: "eye", title: "su.o3", desc: "su.o3d", badge: "su.o3b", tone: "bg-ink-100 text-ink-700", run: onVisitor },
  ];
  return (
    <section>
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">{ts(lang, "su.title")}</h1>
      <p className="mt-2 text-lg text-ink-700">{ts(lang, "su.sub")}</p>
      <ul className="mt-6 grid gap-4">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" onClick={it.run} data-card className="flex min-h-28 w-full items-center gap-4 rounded-[28px] border border-ink-100 bg-white p-5 text-start shadow-e1 transition hover:border-brand-500 hover:shadow-e2 active:scale-[.99]">
              <span className={`grid size-14 shrink-0 place-items-center rounded-full ${it.tone}`}><Icon name={it.icon} size={28} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl font-semibold leading-tight">{ts(lang, it.title)}</span>
                <span className="mt-0.5 block text-ink-700">{ts(lang, it.desc)}</span>
                <span className="mt-2 inline-block rounded-full bg-ink-50 px-3 py-0.5 text-xs font-bold text-ink-700">{ts(lang, it.badge)}</span>
              </span>
              <Icon name="send" size={22} className="shrink-0 text-ink-300" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-6 rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700">{ts(lang, "su.promise")}</p>
      <p className="mt-3 text-sm text-ink-500">{ts(lang, "su.local")}</p>
    </section>
  );
}

function Panel({ lang, title, onBack, children }: { lang: Lang; title: string; onBack?: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-e2 sm:p-8">
      {onBack && (
        <button type="button" onClick={onBack} className={`${btnGhost} -ms-3 mb-2`}>
          <Icon name="back" size={16} />
          {ts(lang, "su.back")}
        </button>
      )}
      <h1 className="mb-4 font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
      {children}
    </section>
  );
}

/* ───────────────────────── Review what the QR contained ───────────────────────── */

function Review({ lang, card, onConfirm, onRetry, onForm }: { lang: Lang; card: ParsedCard; onConfirm: () => void; onRetry: () => void; onForm: () => void }) {
  const f = card.fields;
  const rows = (["lastName", "firstName", "matricule", "university", "field", "level"] as const).filter((k) => f[k]);
  const ok = hasIdentity(f);
  return (
    <Panel lang={lang} title={ts(lang, "rv.title")}>
      {card.host && <p className="mb-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm" dir="auto">{ts(lang, "rv.link", { host: card.host })}</p>}
      {ok ? (
        <>
          <dl className="divide-y divide-ink-100">
            {rows.map((k) => (
              <div key={k} className="py-2.5">
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-500">{ts(lang, `rv.${k}` as SKey)}</dt>
                <dd className="font-semibold" dir="auto">{f[k]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-ink-500">{ts(lang, "rv.kept")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} onClick={onConfirm}>{ts(lang, "rv.confirm")}</button>
            <button type="button" className={btnSecondary} onClick={onRetry}>{ts(lang, "rv.retry")}</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-ink-700">{ts(lang, card.kind === "opaque" || card.kind === "url" ? "rv.opaque" : "rv.empty")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} onClick={onForm}>{ts(lang, "rv.useForm")}</button>
            <button type="button" className={btnSecondary} onClick={onRetry}>{ts(lang, "rv.retry")}</button>
          </div>
        </>
      )}
    </Panel>
  );
}

/* ───────────────────────── Form (no card) ───────────────────────── */

function FormStep({ lang, fromCard, existing, onBack, onDone }: { lang: Lang; fromCard: ParsedCard | null; existing?: Account; onBack: () => void; onDone: (a: Account) => void }) {
  const uid = useId();
  const [v, setV] = useState({ lastName: existing?.lastName ?? fromCard?.fields.lastName ?? "", firstName: existing?.firstName ?? fromCard?.fields.firstName ?? "", matricule: existing?.matricule ?? fromCard?.fields.matricule ?? "", email: existing?.email ?? "", birthDate: existing?.birthDate ?? "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof v, SKey>>>({});

  const validate = () => {
    const e: typeof err = {};
    if (!v.lastName.trim()) e.lastName = "fm.errReq";
    if (!v.firstName.trim()) e.firstName = "fm.errReq";
    if (!MATRICULE.test(v.matricule.trim())) e.matricule = "fm.errMat";
    if (!EMAIL.test(v.email.trim())) e.email = "fm.errEmail";
    const d = new Date(v.birthDate);
    if (!v.birthDate) e.birthDate = "fm.errReq";
    else if (Number.isNaN(d.getTime()) || d > new Date() || d.getFullYear() < 1930) e.birthDate = "fm.errBirth";
    setErr(e);
    return Object.keys(e).length === 0;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${CSS.escape(uid)}-form [aria-invalid="true"]`)?.focus());
      return;
    }
    onDone({
      ...(existing ?? {}),
      status: fromCard ? "pending" : existing?.status === "pending" || existing?.status === "verified" ? existing.status : "unverified",
      lastName: v.lastName.trim(), firstName: v.firstName.trim(), matricule: v.matricule.trim().toUpperCase(),
      email: v.email.trim(), birthDate: v.birthDate,
      university: existing?.university ?? fromCard?.fields.university, field: existing?.field ?? fromCard?.fields.field,
      cardHost: fromCard?.host ?? existing?.cardHost,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  const field = (k: keyof typeof v, label: SKey, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`${uid}-${k}`} className="mb-1 block text-sm font-semibold">{ts(lang, label)}</label>
      <input
        id={`${uid}-${k}`} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })}
        aria-invalid={!!err[k]} aria-describedby={err[k] ? `${uid}-${k}-e` : undefined} className={inputBase} {...props}
      />
      {err[k] && <p id={`${uid}-${k}-e`} role="alert" className="mt-1 text-sm font-semibold text-danger-600">{ts(lang, err[k]!)}</p>}
    </div>
  );

  return (
    <Panel lang={lang} title={ts(lang, "fm.title")} onBack={onBack}>
      <p className="mb-4 text-ink-700">{ts(lang, "fm.sub")}</p>
      <form id={`${uid}-form`} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {field("lastName", "fm.lastName", { autoComplete: "family-name" })}
        {field("firstName", "fm.firstName", { autoComplete: "given-name" })}
        {field("matricule", "fm.matricule", { dir: "ltr", autoCapitalize: "characters" })}
        {field("email", "fm.email", { type: "email", dir: "ltr", autoComplete: "email" })}
        {field("birthDate", "fm.birth", { type: "date", autoComplete: "bday" })}
        <details className="sm:col-span-2">
          <summary className="min-h-11 cursor-pointer font-semibold text-brand-700">{ts(lang, "fm.why")}</summary>
          <p className="text-sm text-ink-700">{ts(lang, "fm.whyText")}</p>
        </details>
        <div className="sm:col-span-2"><button type="submit" className={btnPrimary}>{ts(lang, "fm.submit")}</button></div>
      </form>
    </Panel>
  );
}

/* ───────────────────────── Done ───────────────────────── */

function Done({ lang, account, notice }: { lang: Lang; account: Account; notice: SKey | null }) {
  return (
    <Panel lang={lang} title={ts(lang, "dn.title")}>
      <p className="text-sm font-bold uppercase tracking-wide text-ink-500">{ts(lang, "dn.status")}</p>
      <div className="mt-1"><StatusBadge lang={lang} status={account.status} /></div>
      {displayName(account) && <p className="mt-3 font-display text-xl font-semibold" dir="auto">{displayName(account)}</p>}
      {notice && <p role="status" className="mt-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm">{ts(lang, notice)}</p>}
      {account.status === "unverified" && <p className="mt-3 text-sm text-ink-700">{ts(lang, "up.text")}</p>}
      <p className="mt-3 text-sm text-ink-500">{ts(lang, "su.local")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/bienvenue" className={btnPrimary}>{ts(lang, "dn.assistant")}</Link>
        <Link href="/accueil" className={btnSecondary}>{ts(lang, "dn.space")}</Link>
      </div>
    </Panel>
  );
}
