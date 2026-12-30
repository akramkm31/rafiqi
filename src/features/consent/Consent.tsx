"use client";

import { useState } from "react";
import { btnGhost, btnPrimary, btnSecondary } from "@/components/ui";
import { Switch } from "@/components/ui/Switch";
import { L, Note, Page, Section } from "@/features/hub/kit";
import { useConsents } from "@/hooks/useConsents";
import { useRafiqiOpen } from "@/hooks/useRafiqiOpen";
import { isGranted, PURPOSES, syncConsents, type Purpose } from "@/lib/consents";
import { setConsent } from "@/lib/keep";
import type { Lang } from "@/lib/types";
import { CONSENTS } from "./texts";

const T = {
  title: L("Mes accords", "My consents", "موافقاتي"),
  sub: L("Rien n'est activé sans toi. Tu peux changer d'avis à tout moment : l'effet est immédiat.", "Nothing is on without you. Change your mind at any time: it takes effect at once.", "لا شيء مفعّل دون إذنك. يمكنك تغيير رأيك متى شئت والأثر فوري."),
  yes: L("J'accepte", "I agree", "أوافق"),
  no: L("Non merci", "No thanks", "لا شكراً"),
  since: L("Accepté le", "Accepted on", "قُبل في"),
  refused: L("Refusé le", "Refused on", "رُفض في"),
  offline: L("Appliqué sur cet appareil. Le serveur n'a pas pu être informé.", "Applied on this device. The server could not be told.", "طُبّق على هذا الجهاز ولم يتسنَّ إبلاغ الخادم."),
  retry: L("Réessayer", "Try again", "أعد المحاولة"),
  proof: L("Nous gardons seulement ta réponse, sa date et la version du texte.", "We only keep your answer, its date and the version of the text.", "نحتفظ فقط بإجابتك وتاريخها ونسخة النص."),
  manage: L("Gérer mes accords", "Manage my consents", "إدارة موافقاتي"),
};

const day = (lang: Lang, iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** One page for every consent, each on its own switch. */
export function ConsentView({ lang }: { lang: Lang }) {
  const answers = useConsents();
  const [offline, setOffline] = useState(false);
  const rafiqi = useRafiqiOpen();
  // Not asked before it can be used: the voice and the position come later. An answer already given can always be changed.
  // "revision_ai" is asked once the explanations have a screen: until then there is nothing to agree to.
  const shown = PURPOSES.filter((p) => p !== "revision_ai").filter((p) => !p.startsWith("rafiqi_") || answers[p] || (rafiqi && p === "rafiqi_personnalisation"));
  const set = async (p: Purpose, v: boolean) => setOffline(!(await setConsent(p, v)));
  return (
    <Page lang={lang} title={T.title[lang]} sub={T.sub[lang]} back="moi">
      {offline && <div role="alert"><Note tone="warn">{T.offline[lang]} <button type="button" className={btnGhost} onClick={async () => setOffline(!(await syncConsents()))}>{T.retry[lang]}</button></Note></div>}
      <Section>
        <div className="divide-y divide-ink-100">
          {shown.map((p) => {
            const on = isGranted(answers, p), a = answers[p];
            return (
              <div key={p} className="py-2">
                <Switch checked={on} onChange={(v) => void set(p, v)} label={CONSENTS[p].title[lang]} note={(on ? CONSENTS[p].yes : CONSENTS[p].no)[lang]} />
                {a && <p className="text-xs text-ink-500">{(a.granted ? T.since : T.refused)[lang]} {day(lang, a.at)}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-ink-500">{T.proof[lang]}</p>
      </Section>
    </Page>
  );
}

/** The question, asked where it is needed. Draws nothing once agreed. Saying no is as easy as saying yes. */
export function AskConsent({ lang, purpose, onAnswer, className = "" }: { lang: Lang; purpose: Purpose; onAnswer?: (granted: boolean) => void; className?: string }) {
  const granted = isGranted(useConsents(), purpose);
  if (granted) return null;
  const answer = (v: boolean) => { void setConsent(purpose, v); onAnswer?.(v); };
  return (
    <div role="group" aria-label={CONSENTS[purpose].title[lang]} className={`rounded-2xl border border-brand-200 bg-brand-50 p-4 text-start text-ink-900 ${className}`}>
      <p className="font-semibold">{CONSENTS[purpose].title[lang]}</p>
      <p className="mt-1 text-sm text-ink-700">{CONSENTS[purpose].yes[lang]} {CONSENTS[purpose].no[lang]}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} onClick={() => answer(true)}>{T.yes[lang]}</button>
        <button type="button" className={btnSecondary} onClick={() => answer(false)}>{T.no[lang]}</button>
      </div>
    </div>
  );
}

/** Asked once per tab until there is an answer, then only from the consents page. */
export function AskOnce(props: { lang: Lang; purpose: Purpose; className?: string }) {
  const answers = useConsents();
  return answers[props.purpose] ? null : <AskConsent {...props} />;
}

export const ConsentLink = ({ lang }: { lang: Lang }) => <a href="/accueil#confidentialite" className={btnGhost}>{T.manage[lang]}</a>;
