"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { btnGhost, btnPrimary, btnSecondary, inputBase } from "@/components/ui";
import { areaBase, Field, L, Note, Page, Section, type L3 } from "@/features/hub/kit";
import type { Acceptance, Kind, PublicRequest } from "@/server/friends/store";
import { createSendKeys } from "@/lib/sendKey";
import type { Lang, Profile } from "@/lib/types";
import { PICKUP_ENABLED } from "../pickup";
import { loadMine, saveMine, type Mine } from "../mine";
import { StudentSignIn } from "./StudentSignIn";

const T = {
  paused: L("L'accueil à l'aéroport est en pause : nous ne vérifions pas encore l'identité des personnes qui proposent de venir. Demande plutôt à ton université ou à ta résidence.", "Airport pickup is paused: we don't yet check the identity of people who offer to come. Ask your university or residence instead.", "الاستقبال في المطار متوقف مؤقتاً: لا نتحقق بعد من هوية من يعرضون المجيء. اطلب ذلك من جامعتك أو إقامتك."),
  date: L("Le jour où j'arrive", "The day I arrive", "يوم وصولي"),
  all: L("Les demandes", "Requests", "الطلبات"),
  publish: L("Publier ma demande", "Publish my request", "انشر طلبي"),
  mine: L("Mes demandes", "My requests", "طلباتي"),
  none: L("Aucune demande pour le moment. Sois le premier à en publier une.", "No requests yet. Be the first to publish one.", "لا توجد طلبات بعد. كن أول من ينشر."),
  loading: L("Chargement…", "Loading…", "جارٍ التحميل…"),
  loadError: L("Impossible de charger les demandes.", "Couldn't load the requests.", "تعذر تحميل الطلبات."),
  retry: L("Réessayer", "Try again", "أعد المحاولة"),
  name: L("Ton prénom", "Your first name", "اسمك"),
  city: L("Ta ville en Algérie (facultatif)", "Your city in Algeria (optional)", "مدينتك في الجزائر (اختياري)"),
  student: L("Étudiant·e {code}", "Student {code}", "طالب {code}"),
  consent: L("J'accepte que les étudiants connectés voient ma ville, mes choix, mes langues et mon texte, sous un pseudonyme. Je peux supprimer ma demande à tout moment.", "I agree that signed-in students see my city, choices, languages and text, under a pseudonym. I can delete my request at any time.", "أوافق على أن يرى الطلبة المسجلون مدينتي واختياراتي ولغاتي ونصي، تحت اسم مستعار. يمكنني حذف طلبي في أي وقت."),
  notShown: L("Cette demande n'est plus visible : nous demandons maintenant ton accord avant de l'afficher.", "This request is no longer shown: we now ask for your agreement before showing it.", "لم يعد هذا الطلب ظاهراً: نطلب الآن موافقتك قبل عرضه."),
  show: L("Accepter et afficher ma demande", "Agree and show my request", "أوافق، اعرض طلبي"),
  count: L("{n} demande(s) en ligne. Connecte-toi pour les voir.", "{n} request(s) online. Sign in to see them.", "عدد الطلبات المنشورة: {n}. سجّل الدخول لرؤيتها."),
  add: L("Ajouter", "Add", "أضف"),
  langs: L("Les langues que je parle", "Languages I speak", "اللغات التي أتكلمها"),
  public: L("Ton nom et ton université ne sont pas publiés. N'écris ni nom, ni numéro, ni e-mail, ni adresse, ni date ou vol : ceux qui acceptent te laissent leur WhatsApp, et c'est toi qui choisis à qui écrire.", "Your name and university are not published. Don't write a name, number, e-mail, address, date or flight: students who accept leave you their WhatsApp, and you choose who to write to.", "لا يُنشر اسمك ولا جامعتك. لا تكتب اسماً ولا رقماً ولا بريداً ولا عنواناً ولا تاريخاً ولا رحلة: من يقبل يترك لك رقم واتساب وأنت تختار من تراسل."),
  sending: L("Envoi…", "Sending…", "جارٍ الإرسال…"),
  accept: L("Accepter", "Accept", "أقبل"),
  cancel: L("Annuler", "Cancel", "إلغاء"),
  myWa: L("Ton WhatsApp", "Your WhatsApp", "رقم واتساب الخاص بك"),
  waHint: L("Visible seulement par l'étudiant qui a publié la demande.", "Only the student who published the request will see it.", "لا يراه إلا الطالب الذي نشر الطلب."),
  send: L("Envoyer mon acceptation", "Send my acceptance", "أرسل قبولي"),
  sent: L("C'est envoyé. L'étudiant verra ton message et pourra t'écrire sur WhatsApp.", "Sent. The student will see your message and can write to you on WhatsApp.", "أُرسل. سيرى الطالب رسالتك ويمكنه مراسلتك على واتساب."),
  accepted: L("{n} ont accepté", "{n} accepted", "قبل {n}"),
  report: L("Signaler", "Report", "إبلاغ"),
  reported: L("Signalé, l'équipe va vérifier", "Reported, the team will check", "تم الإبلاغ، سيتحقق الفريق"),
  unverified: L("Numéro WhatsApp non vérifié", "WhatsApp number not verified", "رقم واتساب غير موثّق"),
  noAccount: L("Réponse envoyée sans connexion", "Sent without signing in", "أُرسل دون تسجيل الدخول"),
  isMine: L("Ma demande", "My request", "طلبي"),
  whoAccepted: L("Ils ont accepté", "They accepted", "قبلوا"),
  nobody: L("Personne pour le moment. Reviens un peu plus tard.", "Nobody yet. Check back later.", "لا أحد بعد. عد لاحقاً."),
  write: L("Écrire sur WhatsApp", "Write on WhatsApp", "راسل على واتساب"),
  remove: L("Supprimer ma demande", "Delete my request", "احذف طلبي"),
  confirmRemove: L("Appuie encore pour supprimer", "Tap again to delete", "اضغط مجدداً للحذف"),
  device: L("Tes demandes et leurs réponses s'ouvrent depuis ce téléphone et ce navigateur.", "Your requests and their replies open from this phone and browser.", "تُفتح طلباتك وردودها من هذا الهاتف وهذا المتصفح."),
};

/** What differs between the two kinds of request. */
const COPY: Record<Kind, { title: L3; sub: L3; skills: L3; other: L3; want: L3; wantPh: L3; about: L3; offer: L3; safe: L3; options: L3[] }> = {
  rapide: {
   
    title: L("Demande rapide", "Quick request", "طلب سريع"),
    sub: L("Tu arrives en Algérie ? Un étudiant algérien vient te chercher à l'aéroport et t'accompagne : ta résidence, tes achats, ton université.", "Arriving in Algeria? An Algerian student meets you at the airport and goes with you: your residence, your shopping, your university.", "قادم إلى الجزائر؟ طالب جزائري يستقبلك في المطار ويرافقك: الإقامة، مشترياتك، الجامعة."),
    skills: L("J'ai besoin qu'on m'accompagne pour", "I need someone with me for", "أحتاج من يرافقني في"),
    other: L("Autre chose…", "Something else…", "شيء آخر…"),
    want: L("Où j'arrive et où je vais", "Where I land and where I'm going", "أين أصل وإلى أين أذهب"),
    wantPh: L("Ex. : aéroport d'Oran, puis une résidence universitaire", "E.g. Oran airport, then a university residence", "مثلاً: مطار وهران، ثم إقامة جامعية"),
    about: L("Autre précision (bagages, personnes…)", "Anything else (luggage, people…)", "تفاصيل أخرى (الأمتعة، الأشخاص…)"),
    offer: L("Comment je peux venir t'aider", "How I can come and help", "كيف أستطيع أن آتي وأساعدك"),
    safe: L("Avant de partir avec quelqu'un, demande à voir sa carte d'étudiant, retrouvez-vous dans le hall de l'aéroport et préviens un proche. Ne donne ni ton passeport, ni ton argent. En danger : appelle le 17 (police) ou le 14 (protection civile).", "Before leaving with anyone, ask to see their student card, meet inside the airport hall and tell someone close. Never hand over your passport or money. In danger: call 17 (police) or 14 (civil protection).", "قبل الذهاب مع أي أحد، اطلب بطاقته الطلابية، التقيا داخل المطار وأخبر قريباً. لا تعطِ جواز سفرك ولا مالك. عند الخطر: اتصل بـ 17 (الشرطة) أو 14 (الحماية المدنية)."),
    options: [
      L("Venir me chercher à l'aéroport", "Picking me up at the airport", "استقبالي في المطار"),
      L("Poser mes affaires à la résidence", "Dropping my bags at the residence", "وضع أمتعتي في الإقامة"),
      L("Acheter ce qu'il me faut", "Buying what I need", "شراء ما أحتاجه"),
      L("Une puce téléphone et internet", "A SIM card and internet", "شريحة هاتف وإنترنت"),
      L("Changer de l'argent", "Changing money", "صرف العملة"),
      L("Monter à l'université et me la montrer", "Going to the university and showing me around", "الذهاب إلى الجامعة وتعريفي بها"),
    ],
  },
  amitie: {
   
    title: L("Demande d'amitié", "Friendship request", "طلب صداقة"),
    sub: L("Publie ton profil et ce que tu sais faire. Un étudiant accepte : tu lui apprends ce que tu sais, il te fait découvrir la ville et t'apprend ce qu'il sait.", "Publish your profile and what you know. A student accepts: you teach them what you know, they show you the city and teach you what they know.", "انشر ملفك وما تعرفه. يقبل طالب: تعلمه ما تعرف، ويعرّفك بالمدينة ويعلمك ما يعرف."),
    skills: L("Mes compétences (ce que je peux t'apprendre)", "My skills (what I can teach you)", "مهاراتي (ما أستطيع أن أعلمك)"),
    other: L("Autre compétence…", "Another skill…", "مهارة أخرى…"),
    want: L("Ce que je veux découvrir ou apprendre", "What I want to discover or learn", "ما أريد أن أكتشفه أو أتعلمه"),
    wantPh: L("Ex. : la ville d'Oran, le tramway, la darija, les démarches…", "E.g. Oran, the tram, darija, the paperwork…", "مثلاً: مدينة وهران، الترامواي، الدارجة، الإجراءات…"),
    about: L("Quelques mots sur moi", "A few words about me", "كلمات عني"),
    offer: L("Ce que je peux te montrer ou t'apprendre", "What I can show or teach you", "ما أستطيع أن أريك أو أعلمك"),
    safe: L("Première rencontre dans un lieu public. Ne donne ni argent, ni papiers. En danger : appelle le 17 (police) ou le 14 (protection civile).", "Meet in a public place the first time. Never hand over money or documents. In danger: call 17 (police) or 14 (civil protection).", "اللقاء الأول في مكان عام. لا تعطِ مالاً ولا وثائق. عند الخطر: اتصل بـ 17 (الشرطة) أو 14 (الحماية المدنية)."),
    options: SKILLS_LIST(),
  },
};

const ERRORS: Record<string, L3> = {
  invalid: L("Vérifie les champs : prénom, date d'arrivée, au moins un choix, ou un numéro WhatsApp valide.", "Check the fields: first name, arrival date, at least one choice, or a valid WhatsApp number.", "تحقق من الحقول: الاسم، تاريخ الوصول، اختيار واحد على الأقل، أو رقم واتساب صحيح."),
  contact_in_public: L("Enlève le numéro, l'e-mail, le lien, l'adresse, la date ou le vol : d'autres étudiants lisent ce texte.", "Remove the number, e-mail, link, address, date or flight: other students read this text.", "احذف الرقم أو البريد أو الرابط أو العنوان أو التاريخ أو الرحلة: يقرأ طلبة آخرون هذا النص."),
  consent: L("Coche la case d'accord pour publier.", "Tick the agreement box to publish.", "ضع علامة الموافقة للنشر."),
  not_found: L("Cette demande n'existe plus.", "This request no longer exists.", "لم يعد هذا الطلب موجوداً."),
  full: L("Cette demande a déjà reçu beaucoup de réponses.", "This request already has a lot of replies.", "تلقى هذا الطلب ردوداً كثيرة."),
  limit: L("Trop d'envois. Réessaie plus tard.", "Too many sends. Try again later.", "إرسالات كثيرة. حاول لاحقاً."),
  unauthorized: L("Connexion étudiante nécessaire.", "Student sign-in needed.", "يلزم تسجيل دخول الطالب."),
  own: L("C'est ta propre demande : tu ne peux pas l'accepter.", "This is your own request: you can't accept it.", "هذا طلبك أنت: لا يمكنك قبوله."),
  already: L("Tu as déjà accepté cette demande.", "You have already accepted this request.", "لقد قبلت هذا الطلب من قبل."),
  server: L("Pas envoyé : connexion ou serveur indisponible. Réessaie.", "Not sent: no connection or the server is unavailable. Try again.", "لم يُرسل: لا اتصال أو الخادم غير متاح. حاول مجدداً."),
};

async function post<T>(body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/amitie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (e) {
    console.error("amitie: request failed", e);
    throw new Error("server");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error && data.error in ERRORS ? data.error : "server");
  return data;
}
const keys = createSendKeys();
const codeOf = (e: unknown) => (e instanceof Error && e.message in ERRORS ? e.message : "server");

function SKILLS_LIST(): L3[] { return [
  L("Informatique", "Computers", "الإعلام الآلي"), L("Programmation", "Programming", "البرمجة"), L("Design", "Design", "التصميم"),
  L("Anglais", "English", "الإنجليزية"), L("Français", "French", "الفرنسية"), L("Maths", "Maths", "الرياضيات"),
  L("Cuisine", "Cooking", "الطبخ"), L("Musique", "Music", "الموسيقى"), L("Sport", "Sport", "الرياضة"),
  L("Photo et vidéo", "Photo and video", "التصوير"),
]; }
const LANGUAGES: L3[] = [
  L("Arabe", "Arabic", "العربية"), L("Darija", "Darija", "الدارجة"), L("Français", "French", "الفرنسية"), L("Anglais", "English", "الإنجليزية"),
  L("Swahili", "Swahili", "السواحلية"), L("Portugais", "Portuguese", "البرتغالية"), L("Espagnol", "Spanish", "الإسبانية"),
];

const chip = (on: boolean) => `inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 bg-white hover:border-brand-500"}`;

function Chips({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[...new Set([...options, ...value])].map((o) => {
        const on = value.includes(o);
        return <button key={o} type="button" aria-pressed={on} className={chip(on)} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}>{on && <Icon name="check" size={16} />}{o}</button>;
      })}
    </div>
  );
}

const Err = ({ lang, code }: { lang: Lang; code?: string }) => code === "unauthorized" ? <StudentSignIn lang={lang} /> : code ? <p role="alert" className="text-sm font-semibold text-danger-600">{ERRORS[code][lang]}</p> : null;

type Tab = "all" | "publish" | "mine";

export function Friendship({ lang, profile, kind }: { lang: Lang; profile?: Profile; kind: Kind }) {
  const [tab, setTab] = useState<Tab>("all");
  const [requests, setRequests] = useState<PublicRequest[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  /** Set when the server asks for a sign-in: then only the number of requests is known. */
  const [locked, setLocked] = useState<number>();
  const [mine, setMine] = useState<Mine[]>(loadMine);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    const ctl = new AbortController();
    fetch(`/api/amitie?kind=${kind}`, { signal: ctl.signal, cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) { const d = (await r.json()) as { count: number }; setLocked(d.count); setRequests(undefined); }
        else if (r.ok) { const d = (await r.json()) as { requests: PublicRequest[] }; setLocked(undefined); setRequests(d.requests); }
        else throw new Error(`amitie ${r.status}`);
        setLoadFailed(false);
      })
      .catch((e) => { if (!ctl.signal.aborted) { console.error(e); setLoadFailed(true); } });
    return () => ctl.abort();
  }, [kind, version]);

  // Signed in: the server knows which posts are theirs, on any device.
  const signedIn = requests !== undefined;
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    post<{ mine: Mine[] }>({ op: "mine" }).then(
      (d) => { if (live) setMine((cur) => [...cur, ...d.mine.filter((m) => !cur.some((x) => x.id === m.id))]); },
      (e) => console.error("amitie: could not list own posts", e));
    return () => { live = false; };
  }, [signedIn, version]);

  const keep = (next: Mine[]) => {
    setMine(next);
    if (!saveMine(next)) console.error("amitie: could not save");
  };

  const mineHere = mine.filter((m) => (m.kind ?? "amitie") === kind);
  // Paused: nothing to browse or publish, but a request sent before can still be deleted.
  if (kind === "rapide" && !PICKUP_ENABLED) {
    return (
      <Page lang={lang} title={COPY[kind].title[lang]} back="rafiq">
        <Note tone="warn">{T.paused[lang]}</Note>
        {mineHere.map((m) => <MyRequest key={m.id} lang={lang} m={m} onGone={() => keep(mine.filter((x) => x.id !== m.id))} />)}
      </Page>
    );
  }

  const tabs: { id: Tab; label: L3 }[] = [{ id: "all", label: T.all }, { id: "publish", label: T.publish }, ...(mineHere.length ? [{ id: "mine" as const, label: T.mine }] : [])];

  return (
    <Page lang={lang} title={COPY[kind].title[lang]} sub={COPY[kind].sub[lang]} back="rafiq">
      <div className="flex flex-wrap gap-2">
        {tabs.map((x) => <button key={x.id} type="button" aria-pressed={tab === x.id} className={chip(tab === x.id)} onClick={() => { setTab(x.id); if (x.id === "all") refresh(); }}>{x.label[lang]}</button>)}
      </div>

      {tab === "all" && (
        loadFailed ? <Note tone="warn">{T.loadError[lang]} <button type="button" className={btnGhost} onClick={refresh}>{T.retry[lang]}</button></Note>
        : locked !== undefined ? <Section><p className="mb-3 font-semibold">{T.count[lang].replace("{n}", String(locked))}</p><StudentSignIn lang={lang} onDone={refresh} /></Section>
        : !requests ? <p role="status" className="px-1 text-ink-500">{T.loading[lang]}</p>
        : requests.length === 0 ? <Section><p>{T.none[lang]}</p><button type="button" className={`${btnPrimary} mt-3`} onClick={() => setTab("publish")}><Icon name="plus" size={18} />{T.publish[lang]}</button></Section>
        : <ul className="space-y-4">{requests.map((r) => <li key={r.id}><RequestCard lang={lang} r={r} profile={profile} own={mine.some((m) => m.id === r.id)} onAccepted={refresh} /></li>)}</ul>
      )}

      {tab === "publish" && <PublishForm lang={lang} kind={kind} onDone={(m) => { keep([{ ...m, kind }, ...mine]); setTab("mine"); refresh(); }} />}

      {tab === "mine" && (
        <>
          {mineHere.map((m) => <MyRequest key={m.id} lang={lang} m={m} onGone={() => { const next = mine.filter((x) => x.id !== m.id); keep(next); if (mineHere.length <= 1) setTab("all"); refresh(); }} />)}
          <p className="px-1 text-sm text-ink-500">{T.device[lang]}</p>
        </>
      )}

      <Note tone="warn">{COPY[kind].safe[lang]}</Note>
    </Page>
  );
}

function PublishForm({ lang, kind, onDone }: { lang: Lang; kind: Kind; onDone: (m: Mine) => void }) {
  const t = COPY[kind];
  const [date, setDate] = useState("");
  const [city, setCity] = useState("");
  const [consent, setConsent] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
  const [want, setWant] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const addOther = () => {
    const s = other.trim();
    if (s && !skills.includes(s)) setSkills([...skills, s]);
    setOther("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const all = other.trim() ? [...new Set([...skills, other.trim()])] : skills;
    if (!all.length || (kind === "rapide" && !date)) return setError("invalid");
    if (!consent) return setError("consent");
    setBusy(true);
    setError(undefined);
    try {
      const request = { op: "create", kind, date, city, skills: all, languages, want, about, consent };
      const made = await post<Mine>({ ...request, key: keys.of(request) });
      keys.done(request);
      onDone(made);
    } catch (err) {
      setError(codeOf(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Section>
        <div className="space-y-5">
          <Field label={T.city[lang]}><input value={city} maxLength={40} onChange={(e) => setCity(e.target.value)} className={inputBase} dir="auto" /></Field>
          {kind === "rapide" && <Field label={T.date[lang]}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputBase} /></Field>}
          <fieldset>
            <legend className="mb-2 font-semibold">{t.skills[lang]}</legend>
            <Chips options={t.options.map((s) => s[lang])} value={skills} onChange={setSkills} />
            <div className="mt-2 flex gap-2">
              <input aria-label={t.other[lang]} value={other} maxLength={50} placeholder={t.other[lang]} onChange={(e) => setOther(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOther(); } }} className={inputBase} dir="auto" />
              <button type="button" className={btnSecondary} onClick={addOther}>{T.add[lang]}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold">{T.langs[lang]}</legend>
            <Chips options={LANGUAGES.map((s) => s[lang])} value={languages} onChange={setLanguages} />
          </fieldset>
          <Field label={t.want[lang]}><textarea rows={2} value={want} maxLength={500} placeholder={t.wantPh[lang]} onChange={(e) => setWant(e.target.value)} className={areaBase} dir="auto" /></Field>
          <Field label={t.about[lang]}><textarea rows={3} value={about} maxLength={800} onChange={(e) => setAbout(e.target.value)} className={areaBase} dir="auto" /></Field>
          <Note>{T.public[lang]}</Note>
          <label className="flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-5 shrink-0" />{T.consent[lang]}</label>
          <Err lang={lang} code={error} />
          <button type="submit" className={btnPrimary} disabled={busy}><Icon name="send" size={18} />{busy ? T.sending[lang] : T.publish[lang]}</button>
        </div>
      </Section>
    </form>
  );
}

function Details({ lang, r }: { lang: Lang; r: PublicRequest }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-500 text-white"><Icon name="hand" size={22} /></span>
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold">{T.student[lang].replace("{code}", r.alias)}</h3>
          {r.city && <p className="text-sm text-ink-500" dir="auto">{r.city}</p>}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {r.skills.map((s) => <li key={s} className="rounded-full bg-sun-100 px-3 py-1 text-sm font-semibold" dir="auto">{s}</li>)}
      </ul>
      {r.languages.length > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-ink-700"><Icon name="globe" size={16} /><span dir="auto">{r.languages.join(", ")}</span></p>}
      {r.want && <p className="mt-3 text-sm" dir="auto"><strong>{COPY[r.kind].want[lang]} : </strong>{r.want}</p>}
      {r.about && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700" dir="auto">{r.about}</p>}
    </>
  );
}

function RequestCard({ lang, r, profile, own, onAccepted }: { lang: Lang; r: PublicRequest; profile?: Profile; own: boolean; onAccepted: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(profile?.name ?? "");
  const [whatsapp, setWhatsapp] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string>();
  const [reported, setReported] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError(undefined);
    try {
      await post({ op: "accept", id: r.id, name, whatsapp, message });
      setState("sent");
      onAccepted();
    } catch (err) {
      setError(codeOf(err));
      setState("idle");
    }
  };
  const report = async () => {
    try { await post({ op: "report", id: r.id }); setReported(true); setError(undefined); } catch (err) { setError(codeOf(err)); }
  };

  return (
    <Section>
      <Details lang={lang} r={r} />
      {r.accepted > 0 && <p className="mt-3 text-sm font-semibold text-success-600">{T.accepted[lang].replace("{n}", String(r.accepted))}</p>}
      {own ? <p className="mt-3 text-sm font-semibold text-brand-700">{T.isMine[lang]}</p>
      : state === "sent" ? <p role="status" className="mt-4 rounded-2xl bg-success-100 px-4 py-3 text-sm font-semibold text-success-600">{T.sent[lang]}</p>
      : open ? (
        <form onSubmit={submit} className="mt-4 space-y-4 rounded-2xl bg-ink-50 p-4" noValidate>
          <Field label={T.name[lang]}><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputBase} dir="auto" /></Field>
          <Field label={T.myWa[lang]} hint={T.waHint[lang]}><input type="tel" inputMode="tel" dir="ltr" value={whatsapp} maxLength={25} placeholder="+213 5 55 …" onChange={(e) => setWhatsapp(e.target.value)} className={inputBase} /></Field>
          <Field label={COPY[r.kind].offer[lang]}><textarea rows={2} value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} className={areaBase} dir="auto" /></Field>
          <Err lang={lang} code={error} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary} disabled={state === "busy"}>{state === "busy" ? T.sending[lang] : T.send[lang]}</button>
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>{T.cancel[lang]}</button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={btnPrimary} onClick={() => setOpen(true)}><Icon name="hand" size={18} />{T.accept[lang]}</button>
          <button type="button" className={btnGhost} disabled={reported} onClick={report}>{reported ? T.reported[lang] : T.report[lang]}</button>
          <Err lang={lang} code={error} />
        </div>
      )}
    </Section>
  );
}

/** A WhatsApp link needs the international form: 0555… is an Algerian number. */
const waNumber = (raw: string) => {
  const d = raw.replace(/\D/g, "");
  return d.startsWith("00") ? d.slice(2) : d.startsWith("0") ? `213${d.slice(1)}` : d;
};

function MyRequest({ lang, m, onGone }: { lang: Lang; m: Mine; onGone: () => void }) {
  const [own, setOwn] = useState<{ responses: Acceptance[]; request: PublicRequest; needsConsent: boolean }>();
  const responses = own?.responses;
  const [error, setError] = useState<string>();
  const [sure, setSure] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    post<NonNullable<typeof own>>({ op: "responses", id: m.id, token: m.token })
      .then((d) => { if (live) { setOwn(d); setError(undefined); } })
      .catch((e) => { if (live) setError(codeOf(e)); });
    return () => { live = false; };
  }, [m.id, m.token, version]);

  const show = async () => {
    try {
      await post({ op: "consent", id: m.id, token: m.token, consent: true });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(codeOf(err));
    }
  };

  const remove = async () => {
    if (!sure) return setSure(true);
    try {
      await post({ op: "delete", id: m.id, token: m.token });
      onGone();
    } catch (err) {
      if (codeOf(err) === "not_found") return onGone();
      setError(codeOf(err));
    }
  };

  return (
    <Section>
      {own && <Details lang={lang} r={own.request} />}
      {own?.needsConsent && (
        <div className="mt-4 space-y-3">
          <Note tone="warn">{T.notShown[lang]} {T.consent[lang]}</Note>
          <button type="button" className={btnPrimary} onClick={show}>{T.show[lang]}</button>
        </div>
      )}
      <h4 className="mt-4 font-semibold">{T.whoAccepted[lang]}</h4>
      {!responses && !error && <p role="status" className="mt-1 text-sm text-ink-500">{T.loading[lang]}</p>}
      {responses?.length === 0 && <p className="mt-1 text-sm text-ink-500">{T.nobody[lang]}</p>}
      <ul className="mt-2 space-y-3">
        {responses?.map((a) => (
          <li key={a.id} className="rounded-2xl bg-brand-50 p-4">
            <p className="font-semibold" dir="auto">{a.name}</p>
            <p className="mt-1 text-xs font-semibold text-ink-500">{[T.unverified[lang], ...(a.student ? [] : [T.noAccount[lang]])].join(" · ")}</p>
            {a.message && <p className="mt-1 text-sm" dir="auto">{a.message}</p>}
            <a className={`${btnSecondary} mt-3`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${waNumber(a.whatsapp)}`}><Icon name="chat" size={18} />{T.write[lang]}</a>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btnGhost} onClick={() => setVersion((v) => v + 1)}>{T.retry[lang]}</button>
        <button type="button" className={btnGhost} onClick={remove}>{sure ? T.confirmRemove[lang] : T.remove[lang]}</button>
      </div>
      <Err lang={lang} code={error} />
    </Section>
  );
}
