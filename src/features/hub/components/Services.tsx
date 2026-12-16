"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, inputBase } from "@/components/ui";
import type { Lang } from "@/lib/types";
import { c, card, Check, L, Note, Page, Pill, Section, useStored } from "../kit";
import { CATS, PAGE, PAGES, searchPages, type PageDef } from "../registry";
import { GUIDES } from "../guides";
import { LiveTool } from "./LiveTools";

const T = {
  title: L("Tous les services", "All services", "كل الخدمات"),
  sub: L("Tout au même endroit. Cherche un mot : bourse, taxi, note…", "Everything in one place. Search a word: grant, taxi, marks…", "كل شيء في مكان واحد. ابحث: منحة، طاكسي، علامة…"),
  search: L("Rechercher un service", "Search a service", "ابحث عن خدمة"),
  none: L("Aucun service ne correspond.", "No service matches.", "لا توجد خدمة مطابقة."),
  clear: L("Effacer la recherche", "Clear search", "مسح البحث"),
  results: L("{n} résultats", "{n} results", "{n} نتيجة"),
  pending: L("Pas encore publié : en attente d'une source vérifiée", "Not published yet: waiting for a verified source", "لم يُنشر بعد: بانتظار مصدر موثوق"),
  soonNote: L("Ce service n'est pas encore ouvert. Voici ce qu'il fera.", "This service isn't open yet. Here is what it will do.", "هذه الخدمة غير متاحة بعد. إليك ما ستقدمه."),
  progress: L("{a} sur {b} cochés", "{a} of {b} ticked", "{a} من {b}"),
};

export function ServicesView({ lang, pages = PAGES }: { lang: Lang; pages?: PageDef[] }) {
  const [q, setQ] = useState("");
  const found = searchPages(q, pages);
  return (
    <Page lang={lang} title={T.title[lang]} sub={T.sub[lang]} back={null}>
      <div>
        <label htmlFor="svc-q" className="sr-only">{T.search[lang]}</label>
        <input id="svc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search[lang]} className={`${inputBase} shadow-e1`} />
        <p role="status" className="sr-only">{T.results[lang].replace("{n}", String(found.length))}</p>
      </div>

      {found.length === 0 && (
        <div className={`${card} text-center`}>
          <p className="font-semibold">{T.none[lang]}</p>
          <button type="button" className={btnGhost} onClick={() => setQ("")}>{T.clear[lang]}</button>
          <a href="#aide" className={btnGhost}>{c(lang, "help")}</a>
        </div>
      )}

      {CATS.map((cat) => {
        const items = found.filter((p) => p.cat === cat.id);
        if (!items.length) return null;
        return (
          <section key={cat.id} aria-labelledby={`cat-${cat.id}`}>
            <h2 id={`cat-${cat.id}`} className="mb-2 px-1 font-display text-xl font-semibold">{cat.label[lang]}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <li key={p.id}>
                  <a href={`#${p.id}`} className="flex h-full min-h-16 items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-e1 transition-colors hover:border-brand-500">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name={p.icon} size={22} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{p.title[lang]}</span>
                      <span className="block text-sm text-ink-500">{p.sub[lang]}</span>
                    </span>
                    {p.soon && <Pill tone="sun">{c(lang, "soon")}</Pill>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Page>
  );
}

const SEE_ALSO = L("À voir aussi", "See also", "اطّلع أيضاً");

/** Three neighbours from the same category, so no page is a dead end. */
export function RelatedPages({ lang, id, allowed }: { lang: Lang; id: string; allowed: string[] }) {
  const page = PAGE[id];
  if (!page) return null;
  const pool = PAGES.filter((p) => p.cat === page.cat && allowed.includes(p.id));
  const at = pool.findIndex((p) => p.id === id);
  const items = [...pool.slice(at + 1), ...pool.slice(0, Math.max(at, 0))].filter((p) => !p.soon).slice(0, 3);
  if (!items.length) return null;
  return (
    <nav aria-labelledby="see-also" className="mt-8">
      <h2 id="see-also" className="mb-2 px-1 font-display text-xl font-semibold">{SEE_ALSO[lang]}</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {items.map((p) => (
          <li key={p.id}>
            <a href={`#${p.id}`} className="flex h-full min-h-14 items-center gap-3 rounded-2xl border border-ink-100 bg-white p-3 shadow-e1 transition-colors hover:border-brand-500">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name={p.icon} size={20} /></span>
              <span className="min-w-0 text-sm font-semibold leading-snug">{p.title[lang]}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function GuideView({ lang, id, consent }: { lang: Lang; id: string; consent: boolean }) {
  const page = PAGE[id];
  const g = GUIDES[id];
  const [ticked, setTicked] = useStored<Record<string, boolean>>(`guide.${id}`, {}, consent);

  return (
    <Page lang={lang} title={page.title[lang]} sub={g.intro[lang]}>
      {page.soon && <Note tone="warn"><strong>{c(lang, "soon")}.</strong> {T.soonNote[lang]}</Note>}
      {g.warn && <Note tone="warn">{g.warn[lang]}</Note>}
      <LiveTool id={id} lang={lang} />

      {g.blocks.map((b, bi) => {
        const done = b.items.filter((_, i) => ticked[`${bi}.${i}`]).length;
        return (
          <Section key={bi} title={b.title[lang]}>
            {b.check ? (
              <>
                <p className="text-sm font-semibold text-brand-700" role="status">{T.progress[lang].replace("{a}", String(done)).replace("{b}", String(b.items.length))}</p>
                <div className="mt-1">
                  {b.items.map((it, i) => (
                    <Check key={i} label={it[lang]} checked={!!ticked[`${bi}.${i}`]} onChange={(v) => setTicked({ ...ticked, [`${bi}.${i}`]: v })} />
                  ))}
                </div>
              </>
            ) : (
              <ul className="space-y-2.5">
                {b.items.map((it, i) => (
                  <li key={i} className="flex gap-3">
                    <Icon name="check" size={18} className="mt-1 shrink-0 text-brand-500" />
                    <span>{it[lang]}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        );
      })}

      {g.pending && (
        <Section title={c(lang, "toConfirm")} className="border border-dashed border-ink-300">
          <p className="text-sm text-ink-500">{T.pending[lang]}</p>
          <ul className="mt-2 space-y-1.5">
            {g.pending.map((p, i) => <li key={i} className="flex gap-3 text-ink-700"><Icon name="clock" size={18} className="mt-1 shrink-0 text-ink-500" />{p[lang]}</li>)}
          </ul>
        </Section>
      )}

      {g.links && (
        <div className="flex flex-wrap gap-3">
          {g.links.map((l) => (
            <a key={l.href} href={l.href} className="inline-flex min-h-12 items-center rounded-full border-2 border-brand-500 bg-white px-5 font-semibold text-brand-700 hover:bg-brand-50">{l.label[lang]}</a>
          ))}
        </div>
      )}
    </Page>
  );
}
