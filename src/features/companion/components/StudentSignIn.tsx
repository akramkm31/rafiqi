"use client";

import { useState } from "react";
import { btnPrimary, inputBase } from "@/components/ui";
import { Field, L, Note } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";

const T = {
  why: L("Pour publier, accepter ou signaler, connecte-toi avec ton matricule et ta date de naissance. Réservé aux étudiants ajoutés par l'administration.", "To publish, accept or report, sign in with your student number and date of birth. Only for students added by the administration.", "للنشر أو القبول أو الإبلاغ، سجّل الدخول برقم تسجيلك وتاريخ ميلادك. خاص بالطلبة الذين أضافتهم الإدارة."),
  matricule: L("Matricule", "Student number", "رقم التسجيل"),
  birth: L("Date de naissance", "Date of birth", "تاريخ الميلاد"),
  go: L("Me connecter", "Sign in", "تسجيل الدخول"),
  busy: L("Vérification…", "Checking…", "جارٍ التحقق…"),
  done: L("Connecté. Tu peux envoyer.", "Signed in. You can send now.", "تم تسجيل الدخول. يمكنك الإرسال الآن."),
  fail: L("Matricule ou date de naissance non reconnus.", "Student number or date of birth not recognised.", "رقم التسجيل أو تاريخ الميلاد غير معروف."),
  limit: L("Trop d'essais. Réessaie dans 15 minutes.", "Too many tries. Try again in 15 minutes.", "محاولات كثيرة. حاول بعد 15 دقيقة."),
  server: L("Connexion ou serveur indisponible. Réessaie.", "No connection or the server is unavailable. Try again.", "لا اتصال أو الخادم غير متاح. حاول مجدداً."),
};

/** Shown when the server answers 401. Uses the same sign-in as the login page; no form inside, so it can sit in one. */
export function StudentSignIn({ lang }: { lang: Lang }) {
  const [matricule, setMatricule] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "fail" | "limit" | "server">("idle");

  const signIn = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ matricule, birthDate }) });
      setState(res.ok ? "done" : res.status === 429 ? "limit" : res.status >= 500 ? "server" : "fail");
    } catch (e) {
      console.error("amitie: sign-in failed", e);
      setState("server");
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void signIn(); } };

  if (state === "done") return <p role="status" className="w-full rounded-2xl bg-success-100 px-4 py-3 text-sm font-semibold text-success-600">{T.done[lang]}</p>;
  return (
    <div className="w-full space-y-3">
      <Note tone="warn">{T.why[lang]}</Note>
      <Field label={T.matricule[lang]}><input value={matricule} maxLength={40} dir="ltr" autoComplete="username" onChange={(e) => setMatricule(e.target.value)} onKeyDown={onKeyDown} className={inputBase} /></Field>
      <Field label={T.birth[lang]}><input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} onKeyDown={onKeyDown} className={inputBase} /></Field>
      {(state === "fail" || state === "limit" || state === "server") && <p role="alert" className="text-sm font-semibold text-danger-600">{T[state][lang]}</p>}
      <button type="button" className={btnPrimary} disabled={state === "busy" || !matricule.trim() || !birthDate} onClick={() => void signIn()}>{state === "busy" ? T.busy[lang] : T.go[lang]}</button>
    </div>
  );
}
