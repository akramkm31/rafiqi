"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { th } from "@/i18n/copyHub";
import { DEMO_PROFS, pick, type Prof } from "@/lib/demo";
import { norm } from "@/features/assistant/extract";
import { fieldName } from "@/features/assistant/flow";
import type { HubState } from "@/lib/storage";
import type { FlowState, Lang } from "@/lib/types";
import { card, DemoBadge, DemoBanner, PageTitle } from "@/components/shared";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ProfsView({ lang, flow, hub, setHub }: { lang: Lang; flow: FlowState; hub: HubState; setHub: (p: Partial<HubState>) => void }) {
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", dept: "", email: "", role: "" });
  const [bad, setBad] = useState(false);

  const all: Prof[] = useMemo(() => [...hub.profs, ...(hub.showDemo ? DEMO_PROFS : [])], [hub.profs, hub.showDemo]);
  const depts = [...new Set(all.map((p) => pick(p.dept, lang)))].sort();
  const list = all.filter((p) => {
    const hay = norm(`${p.name} ${pick(p.dept, lang)} ${p.role ? pick(p.role, lang) : ""}`);
    return (!q || hay.includes(norm(q))) && (!dept || pick(p.dept, lang) === dept);
  });

  const student = flow.profile.name ?? "";
  const field = fieldName(flow.profile.field, lang) ?? "…";
  const mailto = (p: Prof) => {
    const subject = th(lang, "pf.subject", { dept: pick(p.dept, lang) });
    const body = th(lang, "pf.body", { name: p.name, student: student || "…", field });
    return `mailto:${p.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const copy = async (p: Prof) => {
    try { await navigator.clipboard.writeText(p.email); setCopied(p.id); setTimeout(() => setCopied(null), 2000); } catch { /* clipboard blocked: the address stays visible to select */ }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(form.email.trim())) { setBad(true); return; }
    setBad(false);
    setHub({ profs: [...hub.profs, { id: `u${Date.now()}`, name: form.name.trim(), dept: form.dept.trim(), role: form.role.trim() || undefined, email: form.email.trim() }] });
    setForm({ name: "", dept: "", email: "", role: "" });
    setAdding(false);
  };

  return (
    <div className="space-y-5">
      <PageTitle title={th(lang, "pf.title")} sub={th(lang, "pf.sub")} />
      <DemoBanner lang={lang} show={hub.showDemo} onToggle={() => setHub({ showDemo: !hub.showDemo })} />

      <section className={`${card} space-y-4`}>
        <div className="grid gap-3 sm:grid-cols-[1fr_16rem]">
          <div>
            <label htmlFor="pf-q" className="mb-1 block text-sm font-semibold">{th(lang, "pf.search")}</label>
            <input id="pf-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} className={inputBase} />
          </div>
          <div>
            <label htmlFor="pf-d" className="mb-1 block text-sm font-semibold">{th(lang, "pf.fDept")}</label>
            <select id="pf-d" value={dept} onChange={(e) => setDept(e.target.value)} className={`${inputBase} appearance-none`}>
              <option value="">{th(lang, "pf.allDepts")}</option>
              {depts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm">{th(lang, "pf.tip")}</p>
      </section>

      {list.length === 0 ? (
        <p className={`${card} text-ink-500`}>{th(lang, "pf.empty")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const mine = !p.demo;
            return (
              <li key={p.id} className="rounded-[28px] bg-white p-5 shadow-e2" data-card>
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 font-display text-lg font-semibold text-brand-700">
                    {p.name.replace(/^(Pr\.|Dr\.)\s*/, "").charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-semibold leading-tight">{p.name}</h2>
                    <p className="text-sm text-ink-700">{pick(p.dept, lang)}{p.role ? ` · ${pick(p.role, lang)}` : ""}</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {p.demo && <DemoBadge lang={lang} />}
                      {mine && <span className="text-xs font-semibold text-brand-700">{th(lang, "pf.mine")}</span>}
                    </div>
                  </div>
                </div>
                <p dir="ltr" className="mt-3 break-all rounded-xl bg-ink-50 px-3 py-2 text-sm font-semibold">{p.email}</p>
                {p.demo && <p className="mt-1 text-xs text-ink-500">{th(lang, "pf.fake")}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!p.demo && (
                    <a href={mailto(p)} className={btnPrimary}><Icon name="chat" size={18} />{th(lang, "pf.email")}</a>
                  )}
                  <button type="button" className={btnSecondary} onClick={() => void copy(p)}>
                    {copied === p.id ? th(lang, "pf.copied") : th(lang, "pf.copy")}
                  </button>
                  {mine && (
                    <button type="button" className={btnGhost} onClick={() => setHub({ profs: hub.profs.filter((x) => x.id !== p.id) })}>{th(lang, "pf.remove")}</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className={card}>
        <button type="button" className={btnSecondary} onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
          <Icon name="plus" size={18} />{th(lang, "pf.add")}
        </button>
        {adding && (
          <form onSubmit={save} className="mt-4 grid max-w-2xl gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pn" className="mb-1 block text-sm font-semibold">{th(lang, "pf.fName")}</label>
              <input id="pn" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputBase} autoFocus />
            </div>
            <div>
              <label htmlFor="pd" className="mb-1 block text-sm font-semibold">{th(lang, "pf.fDept")}</label>
              <input id="pd" required value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })} className={inputBase} />
            </div>
            <div>
              <label htmlFor="pe" className="mb-1 block text-sm font-semibold">{th(lang, "pf.fEmail")}</label>
              <input id="pe" required type="email" dir="ltr" value={form.email} aria-invalid={bad} aria-describedby={bad ? "pe-err" : undefined} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputBase} />
              {bad && <p id="pe-err" role="alert" className="mt-1 text-sm font-semibold text-danger-600">{th(lang, "pf.bad")}</p>}
            </div>
            <div>
              <label htmlFor="pr" className="mb-1 block text-sm font-semibold">{th(lang, "pf.fRole")}</label>
              <input id="pr" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputBase} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={btnPrimary}>{th(lang, "pf.save")}</button>
              <button type="button" className={btnGhost} onClick={() => setAdding(false)}>{th(lang, "common.cancel")}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
