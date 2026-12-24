"use client";

import { useEffect, useId, useState } from "react";
import { btnSecondary, inputBase } from "@/components/ui";
import { Modal } from "@/components/ui/Modal";
import { loadMine } from "@/features/companion/mine";
import { L } from "@/features/hub/kit";
import { loadReceipts } from "@/features/support/client";
import { currentMember, eraseEverything, type EraseResult } from "@/lib/session";
import { wipeDevice } from "@/lib/keep";
import type { Lang } from "@/lib/types";

const T = {
  title: L("Supprimer mes données ?", "Delete my data?", "حذف بياناتي؟"),
  data: L("Effacer mes données, garder mon compte", "Erase my data, keep my account", "محو بياناتي مع إبقاء حسابي"),
  dataText: L("Tes messages à l'équipe, tes demandes d'amitié et tes réponses aux autres sont effacés du serveur. Cet appareil est vidé.", "Your messages to the team, your friendship requests and your replies to others are erased from the server. This device is emptied.", "تُمحى من الخادم رسائلك إلى الفريق وطلبات الصداقة وردودك على الآخرين، ويُفرَّغ هذا الجهاز."),
  account: L("Supprimer aussi mon compte", "Delete my account too", "حذف حسابي أيضاً"),
  accountText: L("Ton matricule, ton nom et ta date de naissance sont retirés du serveur. Pour revenir, il faudra repasser par l'administration.", "Your student number, name and date of birth are removed from the server. To come back you will need the administration again.", "يُزال رقم تسجيلك واسمك وتاريخ ميلادك من الخادم. للعودة يلزم المرور بالإدارة من جديد."),
  password: L("Ton mot de passe, pour confirmer", "Your password, to confirm", "كلمة مرورك للتأكيد"),
  report: L("Un signalement effacé ne sera plus suivi par l'équipe. Des sauvegardes de l'hébergeur peuvent garder une copie chiffrée quelque temps.", "An erased report is no longer followed by the team. The host's backups may keep an encrypted copy for a while.", "لن يتابع الفريق بلاغاً تم محوه. قد تحتفظ نسخ المستضيف الاحتياطية بنسخة لبعض الوقت."),
  cancel: L("Annuler", "Cancel", "إلغاء"),
  go: L("Supprimer définitivement", "Delete permanently", "حذف نهائي"),
  busy: L("Suppression…", "Deleting…", "جارٍ الحذف…"),
  signIn: L("Tu as un mot de passe My Rafiqi ? Connecte-toi d'abord : sans session, seules les demandes envoyées depuis cet appareil peuvent être retrouvées.", "Do you have a My Rafiqi password? Sign in first: without a session, only requests sent from this device can be found.", "هل لديك كلمة مرور رفيقي؟ سجّل الدخول أولاً: دون جلسة لا يمكن العثور إلا على الطلبات المرسلة من هذا الجهاز."),
  loading: L("Vérification de ton compte…", "Checking your account…", "جارٍ التحقق من حسابك…"),
};
const ERRORS: Record<Exclude<EraseResult, "done">, ReturnType<typeof L>> = {
  network: L("Rien n'a été confirmé : connexion ou serveur indisponible. Tes accès sont gardés, réessaie.", "Nothing was confirmed: no connection or the server is unavailable. Your access is kept, try again.", "لم يتأكد شيء: لا اتصال أو الخادم غير متاح. احتفظنا بوصولك، حاول مجدداً."),
  password: L("Mot de passe incorrect. Rien n'a été supprimé.", "Wrong password. Nothing was deleted.", "كلمة المرور خاطئة. لم يُحذف شيء."),
  session: L("Ta session est terminée. Reconnecte-toi pour supprimer ton compte.", "Your session has ended. Sign in again to delete your account.", "انتهت جلستك. سجّل الدخول من جديد لحذف حسابك."),
  limit: L("Trop d'essais. Réessaie dans 15 minutes.", "Too many tries. Try again in 15 minutes.", "محاولات كثيرة. حاول بعد 15 دقيقة."),
};

/** Nothing is erased on this device before the server has confirmed: the tokens here are the proof of what is theirs. */
export function EraseModal({ lang, open, onClose }: { lang: Lang; open: boolean; onClose: () => void }) {
  return <Modal open={open} onClose={onClose} label={T.title[lang]}>{open && <Body lang={lang} onClose={onClose} />}</Modal>;
}

function Body({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const uid = useId();
  const [member, setMember] = useState<boolean>();
  const [account, setAccount] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Exclude<EraseResult, "done">>();

  useEffect(() => {
    let live = true;
    currentMember().then((m) => { if (live) setMember(!!m); }, () => { if (live) setError("network"); });
    return () => { live = false; };
  }, []);

  const go = async () => {
    setBusy(true);
    setError(undefined);
    const receipts = loadReceipts(), posts = loadMine().filter((m): m is typeof m & { token: string } => !!m.token).map(({ id, token }) => ({ id, token }));
    let result: EraseResult = "done";
    // Nothing of theirs is on the server: only this device to empty.
    if (member === false && !receipts.length && !posts.length) wipeDevice();
    else result = await eraseEverything({ account, password: account ? password : undefined, receipts, posts });
    if (result === "done") { window.location.replace("/"); return; }
    setBusy(false);
    setError(result);
  };

  const option = (value: boolean, title: string, text: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${account === value ? "border-brand-500 bg-brand-50" : "border-ink-100"}`}>
      <input type="radio" name={`${uid}-scope`} checked={account === value} onChange={() => setAccount(value)} className="mt-1 size-5 shrink-0 accent-brand-500" />
      <span><span className="font-semibold">{title}</span><span className="block text-sm text-ink-700">{text}</span></span>
    </label>
  );

  return (
    <div className="p-6">
      <h2 className="font-display text-xl font-semibold">{T.title[lang]}</h2>
      {member === undefined && !error && <p role="status" className="mt-3 text-ink-500">{T.loading[lang]}</p>}
      {member === true ? (
        <fieldset className="mt-4 space-y-3">
          <legend className="sr-only">{T.title[lang]}</legend>
          {option(false, T.data[lang], T.dataText[lang])}
          {option(true, T.account[lang], T.accountText[lang])}
          {account && (
            <div>
              <label htmlFor={`${uid}-p`} className="mb-1 block text-sm font-semibold">{T.password[lang]}</label>
              <input id={`${uid}-p`} type="password" dir="ltr" autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} className={inputBase} />
            </div>
          )}
        </fieldset>
      ) : <><p className="mt-3 text-ink-700">{T.dataText[lang]}</p>{member === false && <p className="mt-3 text-sm font-semibold">{T.signIn[lang]}</p>}</>}
      <p className="mt-3 text-sm text-ink-500">{T.report[lang]}</p>
      {error && <p role="alert" className="mt-3 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{ERRORS[error][lang]}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" className={btnSecondary} onClick={onClose}>{T.cancel[lang]}</button>
        <button type="button" disabled={busy || (member === undefined && !error) || (account && !password)} onClick={() => void go()} className="inline-flex min-h-12 items-center rounded-full bg-danger-600 px-6 font-semibold text-white hover:opacity-90 disabled:opacity-50">
          {busy ? T.busy[lang] : T.go[lang]}
        </button>
      </div>
    </div>
  );
}
