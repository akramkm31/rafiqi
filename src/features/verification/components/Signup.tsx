"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Wordmark } from "@/components/ui/Brand";
import { Icon, type IconId } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { displayName, loadAccount, normalizeMatricule, saveAccount, type Account } from "@/lib/account";
import { hasIdentity, parseCard, type CardFields, type ParsedCard } from "@/features/verification/cardParse";
import { verifyCard } from "@/features/verification/cardVerify";
import { LANGS } from "@/i18n/copy";
import { ts, type SKey } from "@/i18n/copySignup";
import { detectLang, loadFlow } from "@/lib/storage";
import { L } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";
import { QrScanner } from "@/features/verification/components/QrScanner";
import { StatusBadge } from "@/features/verification/components/StatusBadge";

type Step = "choose" | "scan" | "review" | "checking" | "form" | "done";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MATRICULE = /^[A-Za-z0-9/-]{4,20}$/;

const UI = {
  more: {
    branch: L("Branche", "Branch", "الفرع"),
    birthDate: L("Date de naissance", "Date of birth", "تاريخ الميلاد"),
  },
  ocrOnly: L("Carte lue sur cet appareil seulement, moins précis. Vérifie chaque case.", "Card read on this device only, less accurate. Check every box.", "قُرئت البطاقة على هذا الجهاز فقط، وهذا أقل دقة. تحقق من كل خانة."),
  names: {
    lastName: L("Nom (en français)", "Last name (in French)", "اللقب (بالفرنسية)"),
    firstName: L("Prénom (en français)", "First name (in French)", "الاسم (بالفرنسية)"),
    lastNameAr: L("Nom (en arabe)", "Last name (in Arabic)", "اللقب (بالعربية)"),
    firstNameAr: L("Prénom (en arabe)", "First name (in Arabic)", "الاسم (بالعربية)"),
  },
  keptAll: L("My Rafiqi garde ces champs sur cet appareil. La photo n'est pas conservée.", "My Rafiqi keeps these fields on this device. The photo is not kept.", "يحتفظ رفيقي بهذه الحقول على هذا الجهاز ولا يحتفظ بالصورة."),
  recommended: L("Recommandé", "Recommended", "موصى به"),
  steps: [L("Choisir", "Choose", "الاختيار"), L("Mes informations", "My details", "معلوماتي"), L("Terminé", "Done", "تم")],
  unread: L("Les cases en orange n'ont pas pu être lues. Remplis-les, ou reprends la photo avec la caméra, plus près. Une photo envoyée par WhatsApp est souvent trop réduite : utilise l'originale.", "The orange boxes could not be read. Fill them in, or take the photo again with the camera, closer. A photo sent over WhatsApp is often too small: use the original.", "تعذّرت قراءة الخانات البرتقالية. املأها أو أعد التقاط الصورة بالكاميرا من مسافة أقرب. الصورة المرسلة عبر واتساب غالباً صغيرة جداً: استعمل الأصلية."),
  progress: L("Étapes de l'inscription", "Sign-up steps", "خطوات التسجيل"),
  university: L("Ton numéro universitaire", "Your university number", "رقمك الجامعي"),
  identity: L("Ton identité", "Your identity", "هويتك"),
  contact: L("Pour te contacter", "To contact you", "للتواصل معك"),
  matHint: L("Recopie-le depuis ta carte ou ton certificat de scolarité.", "Copy it from your card or enrolment certificate.", "انقله من بطاقتك أو من شهادتك المدرسية."),
  matCheck: L("Vérifie :", "Check:", "تحقّق:"),
  loginHint: L("Ton compte reste sur cet appareil : après déconnexion, rouvre-le depuis « Se connecter ».", "Your account stays on this device: after logging out, reopen it from “Log in”.", "يبقى حسابك على هذا الجهاز: بعد تسجيل الخروج افتحه من «تسجيل الدخول»."),
};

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

  const onScan = (raw: string, printed?: CardFields, review?: Pick<ParsedCard, "check" | "ocrOnly">) => {
    const parsed = parseCard(raw);
    setCard(printed ? { ...parsed, fields: { ...printed, ...parsed.fields }, printed: true, ...review } : parsed);
    setStep("review");
  };

  /** Confirmed card → ask the university. Never claim "verified" unless the university said so. */
  const confirmCard = async (edited: CardFields) => {
    if (!card) return;
    const read = parseCard(card.raw).fields;
    setCard({ ...card, fields: edited });
    setStep("checking");
    setNotice(null);
    const base: Account = { ...(existing ?? { createdAt: new Date().toISOString() }), status: "pending", createdAt: existing?.createdAt ?? new Date().toISOString(), cardHost: card.host };
    const f: CardFields = edited;
    const merged: Account = { ...base, lastName: f.lastName ?? base.lastName, firstName: f.firstName ?? base.firstName, matricule: f.matricule ?? base.matricule, university: f.university ?? base.university, field: f.field ?? base.field, level: f.level ?? base.level, lastNameAr: f.lastNameAr ?? base.lastNameAr, firstNameAr: f.firstNameAr ?? base.firstNameAr, branch: f.branch ?? base.branch, birthDate: f.birthDate ?? base.birthDate };
    const res = await verifyCard(card);
    if (res.state === "verified") {
      const s = res.student ?? {};
      // Hand corrections are not covered by the university's answer: a verified account keeps what the card said.
      finish({ ...merged, ...Object.fromEntries(Object.entries(read).filter(([, v]) => v)), ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)), status: "verified", verifiedAt: new Date().toISOString() });
    } else if (res.state === "rejected") {
      setNotice("vf.rejected");
      setStep("scan");
    } else {
      setNotice(res.reason === "unreachable" ? "vf.unreachable" : null);
      finish({ ...merged, status: "pending" });
    }
  };

  const visitor = () => {
    saveAccount({ status: "visitor", createdAt: new Date().toISOString() });
    router.push(new URLSearchParams(window.location.search).get("next") === "chat" ? "/bienvenue?chat=1" : "/accueil");
  };

  return (
    <div className="min-h-dvh bg-linear-to-b from-[#eef8fa] to-[#fefefe]">
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
        <Link href="/" aria-label="My Rafiqi" className="rounded-lg py-2"><Wordmark width={104} /></Link>
        <div className="relative">
          <label htmlFor="su-lang" className="sr-only">{LANGS.find((l) => l.id === lang)?.label}</label>
          <select id="su-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-11 appearance-none rounded-xl border border-ink-100 bg-white ps-3.5 pe-9 text-sm font-semibold">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Icon name="chev" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
        </div>
        </div>
      </header>

      <main id="su-main" className={`mx-auto w-full px-4 py-6 sm:px-6 lg:py-12 ${step === "choose" ? "max-w-[1160px]" : "max-w-2xl"}`}>
        <Steps lang={lang} current={step === "choose" ? 0 : step === "done" ? 2 : 1} />
        {step === "choose" && <Choose lang={lang} onCard={() => setStep("scan")} onForm={() => { setCard(null); setStep("form"); }} onVisitor={visitor} />}

        {step === "scan" && (
          <Panel lang={lang} title={ts(lang, "sc.title")} onBack={() => setStep(upgrading ? "choose" : "choose")}>
            {notice && <p role="alert" className="mb-4 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{ts(lang, notice)}</p>}
            <QrScanner lang={lang} onResult={onScan} onUseForm={() => { setCard(null); setStep("form"); }} />
          </Panel>
        )}

        {step === "review" && card && (
          <Review lang={lang} card={card} onConfirm={(f) => void confirmCard(f)} onRetry={() => setStep("scan")} onForm={() => setStep("form")} />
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
    <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:gap-16">
      <div>
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">{ts(lang, "su.title")}</h1>
        <p className="mt-3 max-w-md text-lg text-ink-700">{ts(lang, "su.sub")}</p>
        <p className="mt-6 flex max-w-md items-start gap-3 rounded-2xl border border-brand-200 bg-white p-4 text-sm font-semibold text-brand-700">
          <Icon name="shield" size={22} className="shrink-0" />{ts(lang, "su.promise")}
        </p>
        <p className="mt-4 max-w-md text-sm text-ink-500">{ts(lang, "su.local")}</p>
      </div>
      <ul className="grid gap-4">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" onClick={it.run} data-card className={`flex w-full items-center gap-4 rounded-2xl bg-white p-5 text-start transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-e3 ${it.id === "card" ? "border-2 border-brand-500 shadow-e2" : "border border-ink-100 shadow-e1"}`}>
              <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${it.tone}`}><Icon name={it.icon} size={24} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-xl font-semibold leading-tight">{ts(lang, it.title)}</span>
                  {it.id === "card" && <span className="rounded-full bg-sun-500 px-2.5 py-0.5 text-xs font-bold text-ink-900">{UI.recommended[lang]}</span>}
                </span>
                <span className="mt-1 block text-[.9375rem] leading-snug text-ink-700">{ts(lang, it.desc)}</span>
                <span className="mt-2 inline-block rounded-full bg-ink-50 px-3 py-0.5 text-xs font-bold text-ink-700">{ts(lang, it.badge)}</span>
              </span>
              <Icon name="send" size={20} className="shrink-0 text-brand-500" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where the person is in the sign-up: choose, give details, done. */
function Steps({ lang, current }: { lang: Lang; current: number }) {
  return (
    <ol aria-label={UI.progress[lang]} className="mb-8 flex items-center gap-2 text-sm font-semibold sm:gap-3">
      {UI.steps.map((label, i) => (
        <li key={i} aria-current={i === current ? "step" : undefined} className={`flex items-center gap-2 sm:gap-3 ${i <= current ? "text-ink-900" : "text-ink-500"}`}>
          {i > 0 && <span aria-hidden="true" className={`h-px w-4 sm:w-10 ${i <= current ? "bg-sun-500" : "bg-ink-300"}`} />}
          <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i <= current ? "bg-sun-500 text-ink-900" : "border border-ink-300 bg-white"}`}>{i + 1}</span>
          <span className={i === current ? "" : "hidden sm:inline"}>{label[lang]}</span>
        </li>
      ))}
    </ol>
  );
}

function Panel({ lang, title, onBack, children }: { lang: Lang; title: string; onBack?: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-e2 sm:p-8">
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

function Review({ lang, card, onConfirm, onRetry, onForm }: { lang: Lang; card: ParsedCard; onConfirm: (fields: CardFields) => void; onRetry: () => void; onForm: () => void }) {
  const uid = useId();
  const [f, setF] = useState<CardFields>(card.fields);
  const ok = hasIdentity(card.fields);
  const extra = (Object.keys(UI.more) as (keyof typeof UI.more)[]).filter((k) => card.fields[k]);
  const unread = !!card.printed && !(card.fields.lastName && card.fields.firstName && card.fields.matricule);
  return (
    <Panel lang={lang} title={ts(lang, "rv.title")}>
      {card.host && <p className="mb-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm" dir="auto">{ts(lang, "rv.link", { host: card.host })}</p>}
      {ok ? (
        <>
          <p className={card.printed ? "mb-3 rounded-2xl bg-sun-50 px-4 py-3 text-sm font-semibold" : "mb-3 text-sm text-ink-700"}>{ts(lang, card.printed ? "rv.printed" : "rv.edit")}</p>
          {unread && <p role="alert" className="mb-3 rounded-2xl border border-sun-600 bg-sun-100 px-4 py-3 text-sm font-semibold">{UI.unread[lang]}</p>}
          {card.ocrOnly && <p role="alert" className="mb-3 rounded-2xl border border-sun-600 bg-sun-100 px-4 py-3 text-sm font-semibold">{UI.ocrOnly[lang]}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {([...(["lastName", "firstName", "lastNameAr", "firstNameAr", "matricule", "university", "field", "level"] as const), ...extra]).map((k) => (
              <div key={k}>
                <label htmlFor={`${uid}-${k}`} className="mb-1 block text-sm font-semibold">{k in UI.names ? UI.names[k as keyof typeof UI.names][lang] : k in UI.more ? UI.more[k as keyof typeof UI.more][lang] : ts(lang, `rv.${k}` as SKey)}</label>
                <input id={`${uid}-${k}`} value={f[k] ?? ""} maxLength={80} dir="auto" className={card.check?.includes(k) || (card.printed && !f[k] && ["lastName", "firstName", "matricule"].includes(k)) ? `${inputBase} !border-2 !border-sun-600 !bg-sun-50` : inputBase} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-500">{extra.length ? UI.keptAll[lang] : ts(lang, "rv.kept")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={`${btnPrimary} !rounded-xl`} disabled={!hasIdentity(f)} onClick={() => onConfirm(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || undefined])))}>{ts(lang, "rv.confirm")}</button>
            <button type="button" className={`${btnSecondary} !rounded-xl`} onClick={onRetry}>{ts(lang, "rv.retry")}</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-ink-700">{ts(lang, card.kind === "opaque" || card.kind === "url" ? "rv.opaque" : "rv.empty")}</p>
          <details className="mt-3">
            <summary className="min-h-11 cursor-pointer font-semibold text-brand-700">{ts(lang, "rv.raw")}</summary>
            <p className="break-all rounded-2xl bg-ink-50 px-4 py-3 font-mono text-sm" dir="auto">{card.raw}</p>
          </details>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className={`${btnPrimary} !rounded-xl`} onClick={onForm}>{ts(lang, "rv.useForm")}</button>
            <button type="button" className={`${btnSecondary} !rounded-xl`} onClick={onRetry}>{ts(lang, "rv.retry")}</button>
          </div>
        </>
      )}
    </Panel>
  );
}

/* ───────────────────────── Form (no card) ───────────────────────── */

function FormStep({ lang, fromCard, existing, onBack, onDone }: { lang: Lang; fromCard: ParsedCard | null; existing?: Account; onBack: () => void; onDone: (a: Account) => void }) {
  const uid = useId();
  const [v, setV] = useState({ lastName: existing?.lastName ?? fromCard?.fields.lastName ?? "", firstName: existing?.firstName ?? fromCard?.fields.firstName ?? "", matricule: existing?.matricule ?? fromCard?.fields.matricule ?? "", email: existing?.email ?? "", birthDate: existing?.birthDate ?? "", lastNameAr: existing?.lastNameAr ?? fromCard?.fields.lastNameAr ?? "", firstNameAr: existing?.firstNameAr ?? fromCard?.fields.firstNameAr ?? "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof v, SKey>>>({});

  const validate = () => {
    const e: typeof err = {};
    if (!v.lastName.trim()) e.lastName = "fm.errReq";
    if (!v.firstName.trim()) e.firstName = "fm.errReq";
    if (!MATRICULE.test(normalizeMatricule(v.matricule))) e.matricule = "fm.errMat";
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
      lastName: v.lastName.trim(), firstName: v.firstName.trim(), matricule: normalizeMatricule(v.matricule),
      email: v.email.trim(), birthDate: v.birthDate,
      lastNameAr: v.lastNameAr.trim() || undefined, firstNameAr: v.firstNameAr.trim() || undefined,
      university: existing?.university ?? fromCard?.fields.university, field: existing?.field ?? fromCard?.fields.field,
      cardHost: fromCard?.host ?? existing?.cardHost,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  const field = (k: keyof typeof v, label: SKey | keyof typeof UI.names, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={`${uid}-${k}`} className="mb-1 block text-sm font-semibold">{label in UI.names ? UI.names[label as keyof typeof UI.names][lang] : ts(lang, label as SKey)}</label>
      <input
        id={`${uid}-${k}`} value={v[k]}
        onChange={(e) => { setV({ ...v, [k]: e.target.value }); setErr((x) => ({ ...x, [k]: undefined })); }}
        aria-invalid={!!err[k]} aria-describedby={[hint && `${uid}-${k}-h`, err[k] && `${uid}-${k}-e`].filter(Boolean).join(" ") || undefined}
        {...props} className={`${inputBase} aria-invalid:border-danger-600 ${props.className ?? ""}`}
      />
      {hint && <p id={`${uid}-${k}-h`} className="mt-1.5 text-sm text-ink-500">{hint}</p>}
      {err[k] && <p id={`${uid}-${k}-e`} role="alert" className="mt-1 text-sm font-semibold text-danger-600">{ts(lang, err[k]!)}</p>}
    </div>
  );

  const group = (title: string, children: React.ReactNode) => (
    <fieldset className="border-t border-ink-100 pt-5">
      <legend className="float-start mb-3 w-full font-display text-lg font-semibold">{title}</legend>
      <div className="clear-both grid items-start gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );

  // Long numbers are easier to check in blocks of four; what is typed stays as typed.
  const mat = normalizeMatricule(v.matricule);
  const grouped = /^\d{5,20}$/.test(mat) ? mat.replace(/(\d{4})(?=\d)/g, "$1 ") : null;

  return (
    <Panel lang={lang} title={ts(lang, "fm.title")} onBack={onBack}>
      <p className="mb-6 text-ink-700">{ts(lang, "fm.sub")}</p>
      <form id={`${uid}-form`} onSubmit={submit} noValidate className="space-y-6">
        {group(UI.university[lang], (
          <div className="sm:col-span-2">
            {field("matricule", "fm.matricule", { dir: "ltr", inputMode: "text", autoCapitalize: "characters", autoComplete: "off", spellCheck: false, className: "!h-14 font-mono !text-xl tracking-wider" }, UI.matHint[lang])}
            {grouped && (
              <p className="mt-2 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">
                <Icon name="check" size={16} className="shrink-0" />{UI.matCheck[lang]} <bdi dir="ltr" className="font-mono text-base">{grouped}</bdi>
              </p>
            )}
          </div>
        ))}
        {group(UI.identity[lang], (
          <>
            {field("lastName", "lastName", { autoComplete: "family-name", dir: "ltr" })}
            {field("firstName", "firstName", { autoComplete: "given-name", dir: "ltr" })}
            {field("lastNameAr", "lastNameAr", { dir: "rtl", lang: "ar", maxLength: 80 })}
            {field("firstNameAr", "firstNameAr", { dir: "rtl", lang: "ar", maxLength: 80 })}
            <div className="sm:col-span-2">{field("birthDate", "fm.birth", { type: "date", autoComplete: "bday" }, UI.loginHint[lang])}</div>
          </>
        ))}
        {group(UI.contact[lang], (
          <div className="sm:col-span-2">{field("email", "fm.email", { type: "email", dir: "ltr", autoComplete: "email", placeholder: lang === "fr" ? "nom@exemple.com" : "name@example.com" })}</div>
        ))}
        <details className="rounded-2xl bg-ink-50 px-4 py-1">
          <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand-700">{ts(lang, "fm.why")}</summary>
          <p className="pb-3 text-sm text-ink-700">{ts(lang, "fm.whyText")}</p>
        </details>
        <button type="submit" className={`${btnPrimary} w-full !rounded-xl`}>{ts(lang, "fm.submit")}</button>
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
        <Link href="/bienvenue?chat=1" className={`${btnPrimary} !rounded-xl`}>{ts(lang, "dn.assistant")}</Link>
        <Link href="/bienvenue?skip=1" className={`${btnSecondary} !rounded-xl`}>{ts(lang, "dn.space")}</Link>
      </div>
    </Panel>
  );
}
