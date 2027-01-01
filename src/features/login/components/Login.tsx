"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { useHydrated } from "@/hooks/useHydrated";
import { useLang } from "@/hooks/useLang";
import { loadAccount, normalizeMatricule, saveAccount } from "@/lib/account";
import { tc } from "@/i18n/copyCare";
import { FilmDoor, FilmWait } from "@/features/film/FilmDoor";
import { L } from "@/features/hub/kit";
import { choices, syncConsents } from "@/lib/consents";
import { wipeDevice } from "@/lib/keep";
import { currentMember, endServerSession, signedInAgain, signOutPending, type ServerMember } from "@/lib/session";

const NO_SERVER = L("Impossible de vérifier : connexion ou serveur indisponible. Réessaie.", "Could not check: no connection or the server is unavailable. Try again.", "تعذّر التحقق: لا اتصال أو الخادم غير متاح. حاول مجدداً.");
const CHECKING = L("Vérification…", "Checking…", "جارٍ التحقق…");
const T = {
  password: L("Mot de passe", "Password", "كلمة المرور"),
  newPassword: L("Choisis un mot de passe", "Choose a password", "اختر كلمة مرور"),
  rule: L("10 caractères au moins, différent de ton matricule.", "At least 10 characters, not your student number.", "10 أحرف على الأقل، ومختلفة عن رقم تسجيلك."),
  code: L("Code d'activation", "Activation code", "رمز التفعيل"),
  codeHelp: L("L'administration te le remet en main propre après avoir vérifié ta carte.", "The administration hands it to you in person after checking your card.", "تسلّمه لك الإدارة شخصياً بعد التحقق من بطاقتك."),
  first: L("Première connexion ou mot de passe oublié ?", "First time here, or forgot your password?", "أول دخول أو نسيت كلمة المرور؟"),
  back: L("J'ai déjà un mot de passe", "I already have a password", "لدي كلمة مرور"),
  activate: L("Activer mon compte", "Activate my account", "تفعيل حسابي"),
  badCode: L("Informations ou code non reconnus. Un code expire après 14 jours et ne sert qu'une fois.", "Details or code not recognised. A code expires after 14 days and works once.", "البيانات أو الرمز غير معروفة. ينتهي الرمز بعد 14 يوماً ويُستعمل مرة واحدة."),
  weak: L("Mot de passe trop court ou trop simple.", "Password too short or too simple.", "كلمة المرور قصيرة جداً أو بسيطة جداً."),
  stillOpen: L("La dernière déconnexion n'a pas été confirmée par le serveur.", "The last log-out was not confirmed by the server.", "لم يؤكد الخادم آخر تسجيل خروج."),
  retry: L("Réessayer", "Try again", "أعد المحاولة"),
  stay: L("Tu restes connecté sur cet appareil jusqu'à ce que tu te déconnectes. Sur un ordinateur partagé, déconnecte-toi avant de partir.", "You stay signed in on this device until you log out. On a shared computer, log out before you leave.", "تبقى متصلاً على هذا الجهاز حتى تسجّل الخروج. على حاسوب مشترك، سجّل الخروج قبل أن تغادر."),
  device: L("Impossible d'enregistrer le compte sur cet appareil.", "Could not save the account on this device.", "تعذّر حفظ الحساب على هذا الجهاز."),
};

/**
 * Login by student number + password, for students the administration added. First time (or forgotten password):
 * date of birth + the one-time code handed over in person. There is no other way in: nothing on this device reopens a profile.
 */
export function Login() {
  const hydrated = useHydrated();
  const [lang, setLang] = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  if (!hydrated) return <FilmWait />;
  return (
    <FilmDoor film="home" title={tc(lang, "lg.title")} lang={lang} setLang={setLang}>
      <Form lang={lang} />
    </FilmDoor>
  );
}

/** The last sign-out never reached the server: say so, and finish it. */
function PendingSignOut({ lang }: { lang: ReturnType<typeof useLang>[0] }) {
  const [pending, setPending] = useState(signOutPending);
  const retry = async () => setPending(!(await endServerSession()));
  useEffect(() => {
    if (!signOutPending()) return;
    let live = true;
    void endServerSession().then((ok) => { if (live) setPending(!ok); });
    return () => { live = false; };
  }, []);
  if (!pending) return null;
  return (
    <div role="alert" className="mb-5 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">
      <p>{T.stillOpen[lang]}</p>
      <button type="button" className={btnGhost} onClick={() => void retry()}>{T.retry[lang]}</button>
    </div>
  );
}

type Failure = "no" | "weak" | "limit" | "network" | "device";

function Form({ lang }: { lang: ReturnType<typeof useLang>[0] }) {
  const uid = useId();
  const [activating, setActivating] = useState(false);
  const [mat, setMat] = useState("");
  const [birth, setBirth] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);

  // Still signed in: nothing to type.
  useEffect(() => {
    let live = true;
    currentMember().then((m) => { if (m && live) window.location.replace("/accueil"); }, (e) => console.error("login: could not read the session", e));
    return () => { live = false; };
  }, []);

  /** The server checks; then this device starts from what the server knows. Another person's data here is erased first. */
  const signIn = async (): Promise<Failure | null> => {
    try {
      const res = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(activating ? { matricule: mat, birthDate: birth, code, password } : { matricule: mat, password }) });
      if (res.status === 429) return "limit";
      if (res.status >= 500) return "network";
      if (!res.ok) return ((await res.json()) as { error?: string }).error === "password" ? "weak" : "no";
      const { member } = (await res.json()) as { member: ServerMember };
      const same = (m?: string) => normalizeMatricule(m ?? "") === member.matricule;
      signedInAgain();
      const here = loadAccount();
      if (here?.matricule && !same(here.matricule)) wipeDevice();
      if (Object.keys(choices()).length) void syncConsents();
      if (same(here?.matricule)) return null;
      saveAccount({ ...member, createdAt: new Date().toISOString() });
      return same(loadAccount()?.matricule) ? null : "device";
    } catch (err) {
      console.error("login: member check failed", err);
      return "network";
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFailure(null);
    setBusy(true);
    const result = await signIn();
    if (!result) { window.location.replace("/accueil"); return; }
    setBusy(false);
    setFailure(result);
  };

  const message = (f: Failure) =>
    f === "network" ? NO_SERVER[lang] : f === "device" ? T.device[lang] : f === "weak" ? T.weak[lang]
      : f === "limit" ? tc(lang, "lg.locked", { m: 15 }) : activating ? T.badCode[lang] : tc(lang, "lg.fail");
  const ready = !!mat.trim() && !!password && (!activating || (!!birth && !!code.trim()));

  return (
    <section>
      <p className="mb-4 text-ink-700">{tc(lang, "lg.sub")}</p>
      <div>
        <div className="rounded-2xl border border-ink-100 bg-white p-5">
          <PendingSignOut lang={lang} />
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <label htmlFor={`${uid}-m`} className="mb-1 block font-semibold">{tc(lang, "lg.mat")}</label>
              <input id={`${uid}-m`} value={mat} onChange={(e) => setMat(e.target.value)} dir="ltr" autoComplete="username" autoCapitalize="characters" required className={inputBase} />
            </div>
            {activating && (
              <>
                <div>
                  <label htmlFor={`${uid}-b`} className="mb-1 block font-semibold">{tc(lang, "lg.birth")}</label>
                  <input id={`${uid}-b`} type="date" value={birth} onChange={(e) => setBirth(e.target.value)} autoComplete="bday" required className={inputBase} />
                </div>
                <div>
                  <label htmlFor={`${uid}-c`} className="mb-1 block font-semibold">{T.code[lang]}</label>
                  <input id={`${uid}-c`} value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" autoComplete="one-time-code" autoCapitalize="characters" maxLength={40} required aria-describedby={`${uid}-ch`} className={inputBase} />
                  <p id={`${uid}-ch`} className="mt-1 text-sm text-ink-500">{T.codeHelp[lang]}</p>
                </div>
              </>
            )}
            <div>
              <label htmlFor={`${uid}-p`} className="mb-1 block font-semibold">{activating ? T.newPassword[lang] : T.password[lang]}</label>
              <input id={`${uid}-p`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" autoComplete={activating ? "new-password" : "current-password"} minLength={activating ? 10 : undefined} maxLength={128} required aria-describedby={activating ? `${uid}-ph` : undefined} className={inputBase} />
              {activating && <p id={`${uid}-ph`} className="mt-1 text-sm text-ink-500">{T.rule[lang]}</p>}
            </div>
            {failure && <p role="alert" className="rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{message(failure)}</p>}
            <button type="submit" className={`${btnPrimary} w-full !rounded-xl`} disabled={busy || !ready}>{busy ? CHECKING[lang] : activating ? T.activate[lang] : tc(lang, "lg.go")}</button>
            <p className="text-sm text-ink-500">{T.stay[lang]}</p>
            <button type="button" className={`${btnGhost} w-full`} onClick={() => { setActivating(!activating); setPassword(""); setFailure(null); }}>{activating ? T.back[lang] : T.first[lang]}</button>
          </form>
          <div className="mt-5 flex flex-col gap-2 border-t border-ink-100 pt-5">
            <Link href="/inscription" className={`${btnSecondary} w-full !rounded-xl`}>{tc(lang, "lg.create")}</Link>
            <Link href="/accueil#aide" className={`${btnGhost} w-full`}>{tc(lang, "lg.help")}</Link>
          </div>
        </div>
        <p className="mt-4 px-1 text-sm text-ink-500">{tc(lang, "lg.note")}</p>
      </div>
    </section>
  );
}
