"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { tc } from "@/i18n/copyCare";
import { AskConsent } from "@/features/consent/Consent";
import { useSafety } from "@/lib/store3";
import type { Lang } from "@/lib/types";

/**
 * "Card to show": the residence address in Arabic + a person to call, full screen, for a driver or a police officer.
 * Works without an account. The information is typed by the student and stays on the device: for this tab, or for
 * six months with the consents to save and to keep an address.
 */
export function ShowCard({ lang }: { lang: Lang }) {
  const [s, update] = useSafety();
  const [editing, setEditing] = useState(!s.addressAr);
  const [form, setForm] = useState({ addressAr: s.addressAr ?? "", contactName: s.contactName ?? "", contactPhone: s.contactPhone ?? "" });
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    update(() => ({ addressAr: form.addressAr.trim() || undefined, contactName: form.contactName.trim() || undefined, contactPhone: form.contactPhone.trim() || undefined, savedAt: new Date().toISOString() }));
    setEditing(false);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(s.addressAr ?? ""); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };

  if (editing) {
    return (
      <form onSubmit={save} className="space-y-3">
        <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm">{tc(lang, "cm.empty")}</p>
        <div>
          <label htmlFor="cm-addr" className="mb-1 block text-sm font-semibold">{tc(lang, "cm.addr")}</label>
          <textarea id="cm-addr" dir="rtl" lang="ar" rows={3} value={form.addressAr} onChange={(e) => setForm({ ...form, addressAr: e.target.value })} placeholder={tc(lang, "cm.addrPh")} className={`${inputBase} h-auto py-3 text-lg`} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="cm-name" className="mb-1 block text-sm font-semibold">{tc(lang, "cm.contact")} · {tc(lang, "cm.name")}</label>
            <input id="cm-name" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className={inputBase} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="cm-phone" className="mb-1 block text-sm font-semibold">{tc(lang, "cm.phone")}</label>
            <input id="cm-phone" type="tel" dir="ltr" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className={inputBase} autoComplete="off" />
          </div>
        </div>
        <p className="flex items-center gap-2 text-sm text-ink-500"><Icon name="lock" size={14} className="shrink-0" />{tc(lang, "cm.private")}</p>
        <button type="submit" className={btnPrimary}>{tc(lang, "cm.save")}</button>
      </form>
    );
  }

  return (
    <div>
      <div className="rounded-3xl border-2 border-ink-900 bg-white p-5">
        <p dir="rtl" lang="ar" className="font-display text-3xl font-semibold leading-snug">{s.addressAr}</p>
        {s.contactPhone && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 text-lg font-semibold">
            <Icon name="chat" size={20} />
            {s.contactName && <span dir="auto">{s.contactName}</span>}
            <a href={`tel:${s.contactPhone}`} dir="ltr" className="underline underline-offset-4">{s.contactPhone}</a>
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className={btnPrimary} onClick={() => setFull(true)}>{tc(lang, "cm.full")}</button>
        <button type="button" className={btnSecondary} onClick={() => void copy()}>{copied ? tc(lang, "cm.copied") : tc(lang, "cm.copy")}</button>
        <button type="button" className={btnGhost} onClick={() => setEditing(true)}>{tc(lang, "cm.edit")}</button>
      </div>

      <AskConsent lang={lang} purpose="location" className="mt-4" />

      <Modal open={full} onClose={() => setFull(false)} label={tc(lang, "cm.title")} variant="full" className="bg-white">
        <div className="flex min-h-full flex-col justify-center gap-8 p-6 text-center sm:p-10">
          <p dir="rtl" lang="ar" className="font-display text-5xl font-semibold leading-snug sm:text-6xl">{s.addressAr}</p>
          {s.contactPhone && (
            <p className="text-3xl font-semibold">
              {s.contactName && <span dir="auto" className="block">{s.contactName}</span>}
              <a href={`tel:${s.contactPhone}`} dir="ltr" className="underline underline-offset-4">{s.contactPhone}</a>
            </p>
          )}
          <button type="button" className={`${btnSecondary} mx-auto`} onClick={() => setFull(false)}>{tc(lang, "cm.close")}</button>
        </div>
      </Modal>
    </div>
  );
}
