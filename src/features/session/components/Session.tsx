"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { MINE_KEY, readyToErase } from "@/features/companion/withdraw";
import { endStudentServerSession } from "@/features/session/studentServer";
import { L } from "@/features/hub/kit";
import { forget, logout, resume, savedAccounts } from "@/lib/session";
import { clearAll } from "@/lib/storage";
import type { Lang } from "@/lib/types";

const T = {
  logout: L("Se déconnecter", "Log out", "تسجيل الخروج"),
  confirm: L("Te déconnecter ?", "Log out?", "تسجيل الخروج؟"),
  text: L("Ton compte reste enregistré sur cet appareil. Tu pourras y revenir depuis « Se connecter ». Sur un appareil partagé, choisis plutôt « tout effacer ».", "Your account stays saved on this device. You can come back to it from “Log in”. On a shared device, choose “erase everything” instead.", "يبقى حسابك محفوظاً على هذا الجهاز ويمكنك العودة إليه من «تسجيل الدخول». على جهاز مشترك، اختر «مسح كل شيء»."),
  cancel: L("Annuler", "Cancel", "إلغاء"),
  erase: L("Me déconnecter et tout effacer ici", "Log out and erase everything here", "تسجيل الخروج ومسح كل شيء هنا"),
  eraseAsk: L("Effacer définitivement ton compte de cet appareil et retirer tes demandes d'amitié publiées ?", "Permanently erase your account from this device and take down your published friendship requests?", "مسح حسابك نهائياً من هذا الجهاز وسحب طلبات الصداقة المنشورة؟"),
  failed: L("Ce navigateur n'a pas pu enregistrer ton compte. Tu es toujours connecté.", "This browser could not save your account. You are still logged in.", "تعذّر على المتصفح حفظ حسابك. ما زلت متصلاً."),
  saved: L("Comptes enregistrés", "Saved accounts", "الحسابات المحفوظة"),
  resume: L("Continuer", "Continue", "متابعة"),
  remove: L("Supprimer de cet appareil", "Remove from this device", "حذف من هذا الجهاز"),
  removeAsk: L("Supprimer définitivement ce compte de cet appareil et retirer ses demandes d'amitié publiées ?", "Permanently remove this account from this device and take down its published friendship requests?", "حذف هذا الحساب نهائياً من هذا الجهاز وسحب طلبات الصداقة المنشورة؟"),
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
  const [failed, setFailed] = useState(false);
  const go = () => {
    if (logout()) { endStudentServerSession(); window.location.replace("/connexion"); }
    else setFailed(true);
  };
  const [busy, setBusy] = useState(false);
  const erase = async () => {
    if (!window.confirm(T.eraseAsk[lang])) return;
    setBusy(true);
    if (await readyToErase(lang, localStorage.getItem(MINE_KEY))) { endStudentServerSession(); clearAll(); window.location.replace("/connexion"); }
    else setBusy(false);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink-100 bg-white px-4 text-sm font-semibold text-ink-700 hover:border-danger-600 hover:text-danger-600 ${className}`}>
        <Icon name="send" size={18} />{T.logout[lang]}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={T.confirm[lang]}>
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">{T.confirm[lang]}</h2>
          <p className="mt-2 text-ink-700">{T.text[lang]}</p>
          {failed && <p role="alert" className="mt-3 rounded-2xl bg-danger-100 px-4 py-3 text-sm font-semibold text-danger-600">{T.failed[lang]}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>{T.cancel[lang]}</button>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void erase()}>{T.erase[lang]}</button>
            <button type="button" className={btnPrimary} onClick={go}>{T.logout[lang]}</button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function SavedAccounts({ lang }: { lang: Lang }) {
  const [list, setList] = useState(savedAccounts);
  const [busy, setBusy] = useState(false);
  if (list.length === 0) return null;
  const remove = async (id: string, posts: string | undefined) => {
    if (!window.confirm(T.removeAsk[lang])) return;
    setBusy(true);
    if (await readyToErase(lang, posts)) { forget(id); setList(savedAccounts()); }
    setBusy(false);
  };
  return (
    <div className="mb-5 border-b border-ink-100 pb-5">
      <h2 className="font-display text-lg font-semibold">{T.saved[lang]}</h2>
      <ul className="mt-3 space-y-2">
        {list.map((a) => (
          <li key={a.id} className="flex items-center gap-2">
            <button type="button" onClick={() => { if (resume(a.id)) { endStudentServerSession(); window.location.replace("/accueil"); } }}
              className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl border-2 border-brand-200 bg-brand-50 px-3 text-start transition hover:border-brand-500">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 font-display text-lg font-semibold text-white">{a.name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{a.name}</span>
              <span className="text-sm font-bold text-brand-700">{T.resume[lang]}</span>
            </button>
            <button type="button" aria-label={`${T.remove[lang]} : ${a.name}`} disabled={busy} onClick={() => void remove(a.id, a.data[MINE_KEY])}
              className="grid size-11 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-danger-100 hover:text-danger-600">
              <Icon name="x" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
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
      <button type="button" onClick={() => void install()} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 px-4 text-sm font-semibold text-white hover:brightness-110 ${className}`}>
        <span aria-hidden="true">📲</span>{T.install[lang]}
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
