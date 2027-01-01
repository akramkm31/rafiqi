"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { L } from "@/features/hub/kit";
import { EraseModal } from "./Erase";
import { endServerSession, logout } from "@/lib/session";
import type { Lang } from "@/lib/types";

const T = {
  logout: L("Se déconnecter", "Log out", "تسجيل الخروج"),
  confirm: L("Te déconnecter ?", "Log out?", "تسجيل الخروج؟"),
  text: L("Ta session est fermée et cet appareil oublie ton profil. Pour revenir, il faudra ton matricule et ton mot de passe.", "Your session is closed and this device forgets your profile. To come back you will need your student number and password.", "تُغلق جلستك وينسى هذا الجهاز ملفك. للعودة يلزم رقم تسجيلك وكلمة مرورك."),
  local: L("Un compte créé sur cet appareil seulement, sans mot de passe, est effacé. Les demandes envoyées sans être connecté, y compris un signalement, ne pourront plus être suivies ici.", "An account created only on this device, without a password, is erased. Requests sent without signing in, including a report, can no longer be followed here.", "يُمحى الحساب المنشأ على هذا الجهاز فقط دون كلمة مرور. ولن يمكن متابعة الطلبات المرسلة دون تسجيل الدخول، بما فيها البلاغات."),
  erase: L("Supprimer aussi mes données du serveur", "Also delete my data from the server", "حذف بياناتي من الخادم أيضاً"),
  cancel: L("Annuler", "Cancel", "إلغاء"),
  busy: L("Déconnexion…", "Logging out…", "جارٍ الخروج…"),
  failed: L("Ton profil est effacé d'ici, mais le serveur n'a pas confirmé la fermeture de ta session. Vérifie ta connexion et réessaie avant de laisser cet appareil à quelqu'un.", "Your profile is erased here, but the server did not confirm that your session is closed. Check your connection and try again before leaving this device to someone.", "مُحي ملفك من هنا، لكن الخادم لم يؤكد إغلاق جلستك. تحقق من الاتصال وحاول مجدداً قبل ترك هذا الجهاز لغيرك."),
  retry: L("Réessayer", "Try again", "أعد المحاولة"),
  install: L("Installer l'application", "Install the app", "تثبيت التطبيق"),
  how: L("Ajouter My Rafiqi à ton téléphone", "Add My Rafiqi to your phone", "أضف رفيقي إلى هاتفك"),
  ios: [
    L("Ouvre ce site dans Safari.", "Open this site in Safari.", "افتح الموقع في Safari."),
    L("Touche le bouton Partager (le carré avec une flèche).", "Tap the Share button (the square with an arrow).", "اضغط زر المشاركة (المربع ذو السهم)."),
    L("Choisis « Sur l'écran d'accueil », puis « Ajouter ».", "Choose “Add to Home Screen”, then “Add”.", "اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة»."),
  ],
  other: [
    L("Ouvre ce site dans Chrome.", "Open this site in Chrome.", "افتح الموقع في Chrome."),
    L("Touche le menu ⋮ en haut.", "Tap the ⋮ menu at the top.", "اضغط قائمة ⋮ في الأعلى."),
    L("Choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».", "Choose “Install app” or “Add to Home screen”.", "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."),
  ],
  close: L("Fermer", "Close", "إغلاق"),
};

export function LogoutButton({ lang, className = "" }: { lang: Lang; className?: string }) {
  const [open, setOpen] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const go = async () => {
    const retry = state === "failed";
    setState("busy");
    if (await (retry ? endServerSession() : logout())) window.location.replace("/connexion");
    else setState("failed");
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink-100 bg-white px-4 text-sm font-semibold text-ink-700 hover:border-danger-600 hover:text-danger-600 ${className}`}>
        <Icon name="send" size={18} />{T.logout[lang]}
      </button>
      {/* Once the device is emptied there is nothing to go back to: closing leads to the sign-in page. */}
      <Modal open={open} onClose={() => { if (state === "failed") window.location.replace("/connexion"); else setOpen(false); }} label={T.confirm[lang]}>
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">{T.confirm[lang]}</h2>
          {state === "failed" ? <p role="alert" className="mt-3 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{T.failed[lang]}</p> : (
            <>
              <p className="mt-2 text-ink-700">{T.text[lang]}</p>
              <p className="mt-2 text-sm text-ink-500">{T.local[lang]}</p>
            </>
          )}
          <div className="mt-5 flex flex-col-reverse gap-2">
            {state !== "failed" && <button type="button" className={btnGhost} onClick={() => { setOpen(false); setErasing(true); }}>{T.erase[lang]}</button>}
            {state !== "failed" && <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>{T.cancel[lang]}</button>}
            <button type="button" className={btnPrimary} disabled={state === "busy"} onClick={() => void go()}>{state === "busy" ? T.busy[lang] : state === "failed" ? T.retry[lang] : T.logout[lang]}</button>
          </div>
        </div>
      </Modal>
      <EraseModal lang={lang} open={erasing} onClose={() => setErasing(false)} />
    </>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void> };
/* Chrome fires this once, often before any button is on screen: keep it from the moment the module loads. */
let pending: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pending = e as InstallEvent; changed(); });
  window.addEventListener("appinstalled", () => { pending = null; changed(); });
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", f);
  return () => { listeners.delete(f); mq.removeEventListener("change", f); };
};
const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Hidden once the app runs from the home screen. Without a browser prompt (iPhone), it explains the steps. */
export function InstallApp({ lang, className = "" }: { lang: Lang; className?: string }) {
  const installed = useSyncExternalStore(subscribe, isInstalled, () => true);
  const [open, setOpen] = useState(false);
  if (installed) return null;
  const install = async () => {
    const e = pending;
    if (!e) return setOpen(true);
    pending = null;
    await e.prompt().catch(() => setOpen(true));
  };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <>
      <button type="button" onClick={() => void install()} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink-100 bg-white px-4 text-sm font-semibold text-ink-700 hover:border-brand-500 ${className}`}>
        <Icon name="plus" size={18} />{T.install[lang]}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={T.how[lang]}>
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">{T.how[lang]}</h2>
          <ol className="mt-4 space-y-3">
            {(ios ? T.ios : T.other).map((s, i) => (
              <li key={i} className="flex items-start gap-3">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-sun-500 font-bold text-ink-900">{i + 1}</span>
                <span className="pt-1">{s[lang]}</span>
              </li>
            ))}
          </ol>
          <button type="button" className={`${btnSecondary} mt-6 w-full`} onClick={() => setOpen(false)}>{T.close[lang]}</button>
        </div>
      </Modal>
    </>
  );
}
