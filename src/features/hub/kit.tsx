"use client";

import { allows } from "@/lib/consents";
import { prepareStorage, readKept, writeKept } from "@/lib/keep";
import { useCallback, useState } from "react";
import { Icon, type IconId } from "@/components/ui/Icon";
import type { Lang } from "@/lib/types";

/** Trilingual string, kept next to the screen that uses it. */
export type L3 = Record<Lang, string>;
export const L = (fr: string, en: string, ar: string): L3 => ({ fr, en, ar });

export const card = "rounded-[28px] bg-white p-5 shadow-e2 sm:p-6";

export const COMMON = {
  back: L("Retour", "Back", "رجوع"),
  save: L("Enregistrer", "Save", "حفظ"),
  saved: L("Enregistré sur cet appareil.", "Saved on this device.", "تم الحفظ على هذا الجهاز."),
  soon: L("Bientôt", "Soon", "قريباً"),
  toConfirm: L("En cours de vérification", "Being verified", "قيد التحقق"),
  remove: L("Supprimer", "Remove", "حذف"),
  add: L("Ajouter", "Add", "إضافة"),
  send: L("Envoyer", "Send", "إرسال"),
  cancel: L("Annuler", "Cancel", "إلغاء"),
  optional: L("facultatif", "optional", "اختياري"),
  local: L("Reste sur cet appareil.", "Stays on this device.", "يبقى على هذا الجهاز."),
  help: L("Demander de l'aide", "Ask for help", "اطلب المساعدة"),
  helpTitle: L("Tu ne trouves pas ta réponse ?", "Can't find your answer?", "لم تجد إجابتك؟"),
};

export type CK = keyof typeof COMMON;
export const c = (lang: Lang, k: CK) => COMMON[k][lang];

/* ───────── Storage: the rules are in lib/keep.ts ───────── */

/** Answers about disability live apart, so refusing or withdrawing that consent erases them and nothing else. */
type Drawer = "disability" | "health";
const keyOf = (drawer?: Drawer) => (drawer ? `rafiqi.tools.${drawer}.v1` : "rafiqi.tools.v1");

function readAll(key: string): Record<string, unknown> {
  prepareStorage();
  try { return JSON.parse(readKept(key) ?? "{}") as Record<string, unknown>; } catch { return {}; }
}

export const readStored = <T,>(name: string, initial: T): T => (readAll(keyOf())[name] as T | undefined) ?? initial;

/**
 * One value of the tools pages. `failed` is true when the browser refused to write, so the screen can say so instead
 * of claiming "saved".
 */
export function useStored<T>(name: string, initial: T, drawer?: Drawer): [T, (v: T) => void, boolean] {
  const key = keyOf(drawer);
  const [value, setValue] = useState<T>(() => {
    const v = readAll(key)[name];
    return v === undefined ? initial : (v as T);
  });
  const [failed, setFailed] = useState(false);
  const set = useCallback((v: T) => {
    setValue(v);
    setFailed(!writeKept(key, JSON.stringify({ ...readAll(key), [name]: v })));
  }, [key, name]);
  return [value, set, failed];
}

export const newId = () => Math.random().toString(36).slice(2, 9);

/* ───────── Building blocks ───────── */

/** `bare` hides the heading from view, for a screen that takes the whole place, without unmounting what is in the page. */
export function Page({ lang, title, sub, back = "services", bare = false, children }: { lang: Lang; title: string; sub?: string; back?: string | null; bare?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <header className={bare ? "sr-only" : "px-1"}>
        {back && !bare && (
          <a href={`#${back}`} className="-ms-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            <Icon name="back" size={18} />
            {c(lang, "back")}
          </a>
        )}
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-ink-700">{sub}</p>}
      </header>
      {children}
    </div>
  );
}

export function Section({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`${card} ${className}`}>
      {title && <h2 className="mb-3 font-display text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Note({ tone = "info", children }: { tone?: "info" | "warn" | "ok"; children: React.ReactNode }) {
  const cls = tone === "warn" ? "border-sun-300 bg-sun-50" : tone === "ok" ? "border-success-600/30 bg-success-100" : "border-brand-200 bg-brand-50";
  return <div role="note" className={`rounded-2xl border px-4 py-3 text-sm text-ink-900 ${cls}`}>{children}</div>;
}

export function Pill({ children, tone = "ink" }: { children: React.ReactNode; tone?: "ink" | "sun" | "ok" }) {
  const cls = tone === "sun" ? "bg-sun-100" : tone === "ok" ? "bg-success-100" : "bg-ink-50";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold text-ink-900 ${cls}`}>{children}</span>;
}

/** An empty screen says why it is empty and offers one next step. */
export function Empty({ icon, title, text, children }: { icon: IconId; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className={`${card} text-center`}>
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-100 text-brand-700"><Icon name={icon} size={28} /></span>
      <p className="mt-3 font-display text-xl font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-ink-700">{text}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">
        {label} {hint && <span className="font-normal text-ink-500">({hint})</span>}
      </span>
      {children}
    </label>
  );
}

export function Check({ checked, onChange, label, note }: { checked: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl px-2 py-2 hover:bg-ink-50">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-brand-500" />
      <span>
        <span className="font-semibold">{label}</span>
        {note && <span className="block text-sm text-ink-500">{note}</span>}
      </span>
    </label>
  );
}

/** Feedback after a write: success, or the honest failure. */
export function Saved({ lang, show, failed }: { lang: Lang; show: boolean; failed?: boolean }) {
  return (
    <p role="status" className={`text-sm font-semibold ${failed ? "text-danger-600" : "text-success-600"}`}>
      {failed
        ? L("Le navigateur a refusé l'enregistrement. Libère de l'espace ou quitte la navigation privée.", "The browser refused to save. Free some space or leave private browsing.", "رفض المتصفح الحفظ. أفرغ مساحة أو اخرج من التصفح الخاص.")[lang]
        : show ? (allows("save") ? c(lang, "saved") : L("Gardé dans cet onglet seulement.", "Kept in this tab only.", "محفوظ في هذا التبويب فقط.")[lang]) : ""}
    </p>
  );
}

export const areaBase = "w-full rounded-2xl border border-ink-300 bg-white p-4 text-base text-ink-900 placeholder:text-ink-500 focus:border-brand-500";
