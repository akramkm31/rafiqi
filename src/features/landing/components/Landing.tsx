"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { useLang } from "@/hooks/useLang";
import { LANGS } from "@/i18n/copy";
import type { Lang } from "@/lib/types";
import s from "./landing.module.css";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_URL;

/* ───────────────────────── Text ───────────────────────── */
const TEXT = {
  fr: {
    how: "Comment ça marche", all: "Tout au même endroit", faq: "Questions fréquentes", urgence: "Urgence", login: "Connexion", soon: "Bientôt",
    badge: "Premier terrain : l'université d'Oran", h1a: "Du jour où tu es admis", h1b: "jusqu'au diplôme,", h1c: "Rafiqi t'accompagne.",
    lead: "Un compagnon étudiant, tes démarches pas à pas, tout dans ta langue, même sans réseau.",
    start: "Commencer avec l'assistant", create: "Créer mon compte", look: "Je veux juste regarder",
    t2: "L'essentiel marche hors ligne", t3: "Tes données restent sous ton contrôle",
    howSub: "Simple. Rapide. Efficace.",
    s1: "Tu parles à l'assistant", s1d: "Pose tes questions naturellement.",
    s2: "Tu prouves que tu es étudiant", s2d: "Avec tes informations universitaires.",
    s3: "Ton espace est prêt", s3d: "Accède à tous tes services.",
    allSub: "Moins de recherches dispersées. Plus de temps pour ce qui compte.",
    f1: "Mon Rafiqi", f1d: "Ton espace personnel", f2: "Démarches pas à pas", f2d: "Guide et procédures", f3: "Carte et « Où aller ? »", f3d: "Explore ton campus",
    f4: "Alertes", f4d: "Ne rate rien d'important", f5: "Se faire comprendre", f5d: "Dans ta langue", f6: "Espace confidentiel", f6d: "Tes données en sécurité", f7: "Accessible à tous", f7d: "Une expérience inclusive",
    alone: "Tu n'arrives pas seul(e)", aloneSub: "Un étudiant de ta faculté t'accueille et te montre le campus.",
    c1: "Compagnon vérifié et formé", c2: "Première rencontre dans un lieu public", c3: "Tu décides",
    faqSub: "Trouve rapidement des réponses.",
    q1: "Rafiqi remplace-t-il PROGRES ?", a1: "Non, il t'aide à l'utiliser.", q2: "Faut-il une carte d'étudiant ?", a2: "Non. Sans carte, tu crées un compte non vérifié.",
    q3: "Est-ce que ça marche sans internet ?", a3: "L'essentiel, oui : urgence, démarches et carte.",
    m1: "Salam ! 👋 Comment puis-je t'aider aujourd'hui ?", m2: "Je viens d'être admis à l'université. Par quoi commencer ?",
    m3: "Félicitations ! 🎓 On va avancer ensemble.", m3b: "Commençons par identifier les démarches à effectuer.",
    k1: "Comprendre mes démarches", k2: "Préparer mon arrivée", k3: "Découvrir mon campus", write: "Écris ton message…", preview: "Exemple de conversation avec l'assistant",
    ready: "Prêt(e) ? Ça prend deux minutes.", readySub: "Et c'est toi qui décides de la suite.",
    tagline: "Rafiqi, ton compagnon étudiant de l'admission au diplôme.",
    g1: "Découvrir", g1b: "Nos services", g1c: "L'université d'Oran",
    g2: "Accompagnement", g2a: "Assistant étudiant", g2b: "Démarches", g2c: "Vie universitaire", g2d: "Opportunités",
    g3: "Informations", g3a: "À propos", g3b: "Confidentialité", g3c: "Conditions d'utilisation", g3d: "Nous contacter",
    g4: "Langues", rights: "© 2026 Rafiqi. Tous droits réservés.", disclaimer: "Service indépendant, non officiel de l'université ou de l'ONOU.",
  },
  en: {
    how: "How it works", all: "All in one place", faq: "Questions", urgence: "Emergency", login: "Log in", soon: "Soon",
    badge: "First campus: University of Oran", h1a: "From the day you're admitted", h1b: "to your diploma,", h1c: "Rafiqi walks with you.",
    lead: "A student companion, your paperwork step by step, all in your language, even offline.",
    start: "Start with the assistant", create: "Create my account", look: "I just want to look",
    t2: "The essentials work offline", t3: "Your data stays in your control",
    howSub: "Simple. Fast. Effective.",
    s1: "You talk to the assistant", s1d: "Ask your questions naturally.",
    s2: "You show you're a student", s2d: "With your university details.",
    s3: "Your space is ready", s3d: "Reach all your services.",
    allSub: "Less scattered searching. More time for what matters.",
    f1: "My Rafiqi", f1d: "Your personal space", f2: "Step-by-step paperwork", f2d: "Guides and procedures", f3: "Map and “Where to?”", f3d: "Explore your campus",
    f4: "Alerts", f4d: "Miss nothing important", f5: "Being understood", f5d: "In your language", f6: "Confidential space", f6d: "Your data kept safe", f7: "Accessible to all", f7d: "An inclusive experience",
    alone: "You don't arrive alone", aloneSub: "A student from your faculty welcomes you and shows you the campus.",
    c1: "Verified, trained companion", c2: "First meeting in a public place", c3: "You decide",
    faqSub: "Find answers quickly.",
    q1: "Does Rafiqi replace PROGRES?", a1: "No, it helps you use it.", q2: "Do I need a student card?", a2: "No. Without one you get an unverified account.",
    q3: "Does it work without internet?", a3: "The essentials do: emergency, paperwork and map.",
    m1: "Salam! 👋 How can I help you today?", m2: "I've just been admitted. Where do I start?",
    m3: "Congratulations! 🎓 We'll move forward together.", m3b: "Let's start by listing what you need to do.",
    k1: "Understand my paperwork", k2: "Prepare my arrival", k3: "Discover my campus", write: "Write your message…", preview: "Example conversation with the assistant",
    ready: "Ready? It takes two minutes.", readySub: "And you decide what happens next.",
    tagline: "Rafiqi, your student companion from admission to diploma.",
    g1: "Discover", g1b: "Our services", g1c: "University of Oran",
    g2: "Support", g2a: "Student assistant", g2b: "Paperwork", g2c: "Campus life", g2d: "Opportunities",
    g3: "Information", g3a: "About", g3b: "Privacy", g3c: "Terms of use", g3d: "Contact us",
    g4: "Languages", rights: "© 2026 Rafiqi. All rights reserved.", disclaimer: "Independent service, not an official one of the university or ONOU.",
  },
  ar: {
    how: "كيف يعمل", all: "كل شيء في مكان واحد", faq: "أسئلة شائعة", urgence: "طوارئ", login: "تسجيل الدخول", soon: "قريباً",
    badge: "الميدان الأول: جامعة وهران", h1a: "من يوم قبولك", h1b: "حتى تخرّجك،", h1c: "رفيقي يرافقك.",
    lead: "رفيق طالب، وإجراءاتك خطوة بخطوة، وكل شيء بلغتك، حتى دون إنترنت.",
    start: "ابدأ مع المساعد", create: "إنشاء حسابي", look: "أريد فقط أن أتصفّح",
    t2: "الأساسيات تعمل دون إنترنت", t3: "بياناتك تحت سيطرتك",
    howSub: "بسيط. سريع. فعّال.",
    s1: "تتحدث إلى المساعد", s1d: "اطرح أسئلتك بشكل طبيعي.",
    s2: "تُثبت أنك طالب", s2d: "بمعلوماتك الجامعية.",
    s3: "فضاؤك جاهز", s3d: "ادخل إلى كل خدماتك.",
    allSub: "بحث أقل تشتتاً ووقت أكثر لما يهم.",
    f1: "رفيقي", f1d: "فضاؤك الشخصي", f2: "الإجراءات خطوة بخطوة", f2d: "دليل وخطوات", f3: "الخريطة و«أين أذهب؟»", f3d: "استكشف حرمك",
    f4: "التنبيهات", f4d: "لا تفوّت المهم", f5: "التفاهم", f5d: "بلغتك", f6: "فضاء سرّي", f6d: "بياناتك في أمان", f7: "متاح للجميع", f7d: "تجربة شاملة",
    alone: "لن تصل وحدك", aloneSub: "طالب من كليتك يستقبلك ويريك الحرم الجامعي.",
    c1: "رفيق موثَّق ومكوَّن", c2: "أول لقاء في مكان عام", c3: "القرار لك",
    faqSub: "اعثر على الأجوبة بسرعة.",
    q1: "هل يحلّ رفيقي محلّ PROGRES؟", a1: "لا، بل يساعدك على استعماله.", q2: "هل أحتاج إلى بطاقة طالب؟", a2: "لا. بدونها تحصل على حساب غير موثَّق.",
    q3: "هل يعمل دون إنترنت؟", a3: "الأساسيات نعم: الطوارئ والإجراءات والخريطة.",
    m1: "سلام! 👋 كيف أساعدك اليوم؟", m2: "قُبلت للتو في الجامعة. من أين أبدأ؟",
    m3: "مبروك! 🎓 سنتقدّم معاً.", m3b: "لنبدأ بتحديد الإجراءات المطلوبة.",
    k1: "فهم إجراءاتي", k2: "تحضير وصولي", k3: "اكتشاف حرمي", write: "اكتب رسالتك…", preview: "مثال على محادثة مع المساعد",
    ready: "جاهز؟ يستغرق الأمر دقيقتين.", readySub: "وأنت من يقرر ما بعده.",
    tagline: "رفيقي، رفيقك الجامعي من القبول إلى التخرج.",
    g1: "اكتشف", g1b: "خدماتنا", g1c: "جامعة وهران",
    g2: "المرافقة", g2a: "مساعد الطالب", g2b: "الإجراءات", g2c: "الحياة الجامعية", g2d: "الفرص",
    g3: "معلومات", g3a: "من نحن", g3b: "الخصوصية", g3c: "شروط الاستعمال", g3d: "اتصل بنا",
    g4: "اللغات", rights: "© 2026 رفيقي. جميع الحقوق محفوظة.", disclaimer: "خدمة مستقلة وليست رسمية للجامعة أو الديوان.",
  },
} satisfies Record<Lang, Record<string, string>>;

/* ───────────────────────── Icons ───────────────────────── */
const P: Record<string, React.ReactNode> = {
  chevD: <path d="M6 9l6 6 6-6" />,
  chevR: <path d="M9 6l6 6-6 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  warn: <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  wifi: <path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" />,
  shield: <><path d="M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6z" /><path d="M9.500 12l1.8 1.8 3.4-3.6" /></>,
  chat: <><path d="M12 4c5 0 9 3.100 9 7.200s-4 7.200-9 7.200c-1 0-2-.1-2.9-.4L4 20l1.3-3.500C3.900 15.200 3 13.300 3 11.200 3 7.100 7 4 12 4z" /><path d="M8 11.500h.01M12 11.500h.01M16 11.500h.01" /></>,
  idcard: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.500" cy="10.500" r="2" /><path d="M5.500 16c.6-2.400 5.4-2.400 6 0M14 10h4M14 13.500h4" /></>,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  refresh: <path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5" />,
  expand: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />,
  bot: <><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 8V4M9 13h.01M15 13h.01M9.500 16h5M2.500 12v3M21.500 12v3" /></>,
  phone: <><path d="M4 20l1.400-4A8.500 8.500 0 1 1 8.500 19z" /><path d="M9 9c0 3.500 2.500 6 6 6l1-1.500-2-1-1 1c-1-.4-2-1.400-2.500-2.500l1-1-1-2z" /></>,
};
function Ic({ n, size = 12, className, w = 2 }: { n: string; size?: number; className?: string; w?: number }) {
  return (
    <svg className={className} style={{ width: `calc(${size} * var(--u))`, height: `calc(${size} * var(--u))`, flex: "none" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n]}
    </svg>
  );
}

/* Filled two-tone icons of the "all in one place" cards. */
const CARD_ART: Record<string, React.ReactNode> = {
  doc: <><path d="M8 4h18l8 8v24H8z" fill="#0f8f8b" /><path d="M26 4l8 8h-8z" fill="#a9e0dd" /><path d="M14 18h14M14 24h14M14 30h9" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></>,
  folder: <><path d="M5 9h12l4 4h14v22H5z" fill="#f29a1f" /><path d="M9 17h30l-5 18H5z" fill="#ffc15e" /></>,
  map: <><path d="M4 30l10-4 12 4 10-4v10l-10 4-12-4-10 4z" fill="#a9e0dd" /><path d="M20 3c-7 0-11 5-11 11 0 8 11 18 11 18s11-10 11-18c0-6-4-11-11-11z" fill="#007a78" /><circle cx="20" cy="14" r="4.500" fill="#fff" /></>,
  bell: <><path d="M20 5c-7 0-11 5-11 12 0 9-4 12-4 14h30c0-2-4-5-4-14 0-7-4-12-11-12z" fill="#ffab2e" /><path d="M15 34a5 5 0 0 0 10 0z" fill="#e8890c" /></>,
  people: <><circle cx="20" cy="12" r="7" fill="#007a78" /><path d="M9 34c0-14 22-14 22 0z" fill="#007a78" /><circle cx="6.500" cy="17" r="4.500" fill="#3fa9a5" /><circle cx="33.500" cy="17" r="4.500" fill="#3fa9a5" /><path d="M0 33c0-9 9-10 11-7M40 33c0-9-9-10-11-7" stroke="#3fa9a5" strokeWidth="4" fill="none" /></>,
  lock: <><path d="M20 3l15 6v11c0 10-6 15-15 18C11 35 5 30 5 20V9z" fill="#046b6d" /><rect x="13" y="18" width="14" height="11" rx="2" fill="#fff" /><path d="M15.500 18v-3a4.500 4.500 0 0 1 9 0v3" stroke="#fff" strokeWidth="2.500" fill="none" /></>,
  access: <><circle cx="20" cy="22" r="15" fill="#0f8f8b" /><circle cx="20" cy="6" r="4.500" fill="#007a78" /><path d="M10 17l10 3 10-3M20 20v7M15 34l5-8 5 8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></>,
};

const Circles = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 133 74" aria-hidden="true">
    <circle cx="37" cy="37" r="37" fill="#0b8f95" />
    <circle cx="96" cy="37" r="37" fill="#ffb64a" opacity=".95" />
  </svg>
);
const SmallDots = ({ size }: { size: number }) => (
  <svg style={{ width: `calc(${size} * var(--u))`, height: `calc(${size / 2} * var(--u))`, flex: "none" }} viewBox="0 0 44 22" aria-hidden="true">
    <circle cx="11" cy="11" r="11" fill="#007a78" /><circle cx="33" cy="11" r="11" fill="#ffb64a" />
  </svg>
);

/* ───────────────────────── Page ───────────────────────── */
export function Landing() {
  const [lang, setLang] = useLang();
  const x = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const cards = [
    { art: "doc", t: x.f1, d: x.f1d, href: "/accueil#rafiq" },
    { art: "folder", t: x.f2, d: x.f2d, href: "/accueil#journey" },
    { art: "map", t: x.f3, d: x.f3d, href: "/accueil#ou-aller" },
    { art: "bell", t: x.f4, d: x.f4d, href: "/accueil#alerts" },
    { art: "people", t: x.f5, d: x.f5d, href: "/bienvenue" },
    { art: "lock", t: x.f6, d: x.f6d, href: "/accueil#safe" },
    { art: "access", t: x.f7, d: x.f7d, href: "/bienvenue" },
  ];
  const steps = [
    { t: x.s1, d: x.s1d, icon: "chat" },
    { t: x.s2, d: x.s2d, icon: "idcard" },
    { t: x.s3, d: x.s3d, icon: "check" },
  ];
  const soon = (label: string) => <span title={x.soon}>{label}</span>;

  return (
    <div className={s.page}>
      <div className={s.canvas}>
        <header className={s.header}>
          <div className={s.bar}>
            <Link href="/" aria-label="rafiqi"><Image className={s.barLogo} src="/brand/wordmark-dark.png" alt="rafiqi" width={172} height={69} priority /></Link>
            <nav className={s.nav} aria-label="Principal">
              <a href="#how">{x.how}</a><a href="#features">{x.all}</a><a href="#faq">{x.faq}</a>
            </nav>
            <div className={s.barEnd}>
              <div className={s.lang}>
                <select aria-label="Langue" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                  {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </select>
                <Ic n="chevD" size={11} w={2.500} />
              </div>
              <Link href="/urgence" className={s.urgence}><Ic n="warn" size={14} />+ {x.urgence}</Link>
              <Link href="/connexion" className={s.login} aria-label={x.login}><Ic n="user" size={17} w={2.400} /><span>{x.login}</span></Link>
            </div>
          </div>
        </header>

        <main>
          <section className={s.hero}>
            <div className={s.heroText}>
              <p className={s.badge}><SmallDots size={26} />{x.badge}</p>
              <h1 className={s.h1}>
                <span>{x.h1a}</span>
                <span>{x.h1b}</span>
                <span className={s.accent}>
                  {x.h1c}
                  <svg viewBox="0 0 270 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 6C70 1 170 1 268 5" fill="none" stroke="#ffb64a" strokeWidth="4" strokeLinecap="round" /></svg>
                </span>
              </h1>
              <p className={s.lead}>{x.lead}</p>
              <div className={s.ctas}>
                <Link href="/bienvenue" className={s.btnMain}><Ic n="play" size={13} />{x.start}<Ic n="arrow" size={12} w={2.500} /></Link>
                <Link href="/inscription" className={s.btnAlt}><Ic n="user" size={16} />{x.create}</Link>
              </div>
              <Link href="/accueil?as=explorer" className={s.look}>{x.look}<Ic n="down" size={11} /></Link>
              <ul className={s.trust}>
                <li><Ic n="globe" size={19} w={1.600} /><span>العربية · Français · English</span></li>
                <li><Ic n="wifi" size={19} />{x.t2}</li>
                <li><Ic n="shield" size={19} w={1.800} />{x.t3}</li>
              </ul>
            </div>
            <Image className={s.heroArt} src="/home/hero-campus.webp" alt="" width={1280} height={853} priority unoptimized />
          </section>

          <section id="how" className={s.how}>
            <div className={`${s.title} ${s.lines}`}><h2>{x.how}</h2><p>{x.howSub}</p></div>
            <div className={s.steps}>
              {steps.map((st, i) => (
                <div key={st.t} style={{ display: "contents" }}>
                  {i > 0 && <Ic n="arrow" size={17} className={s.arrow} />}
                  <article className={s.step}>
                    <span className={s.num}>{i + 1}</span>
                    <div><h3>{st.t}</h3><p>{st.d}</p></div>
                    {st.icon === "check" ? (
                      <span className={s.stepIcon} style={{ display: "grid", placeItems: "center", width: "calc(30 * var(--u))", height: "calc(30 * var(--u))", borderRadius: "50%", background: "#007a78", color: "#fff" }}><Ic n="check" size={18} w={3.200} /></span>
                    ) : (
                      <Ic n={st.icon} size={36} w={1.700} className={s.stepIcon} />
                    )}
                  </article>
                </div>
              ))}
            </div>
          </section>

          <section id="features" className={s.features}>
            <div className={s.title}><h2>{x.all}</h2><p>{x.allSub}</p></div>
            <div className={s.grid}>
              {cards.map((c) => (
                <Link key={c.art} href={c.href} className={s.card}>
                  <svg style={{ width: "calc(34 * var(--u))", height: "calc(34 * var(--u))", flex: "none" }} viewBox="0 0 40 40" aria-hidden="true">{CARD_ART[c.art]}</svg>
                  <span><h3>{c.t}</h3><p>{c.d}</p></span>
                  <Ic n="chevR" size={12} w={2.600} className={s.chev} />
                </Link>
              ))}
            </div>
          </section>

          <section className={s.band}>
            <div className={s.bandText}>
              <h2>{x.alone}</h2>
              <p>{x.aloneSub}</p>
              <ul className={s.checks}>
                {[x.c1, x.c2, x.c3].map((c) => (
                  <li key={c}>
                    <span style={{ display: "grid", placeItems: "center", width: "calc(17 * var(--u))", height: "calc(17 * var(--u))", borderRadius: "50%", background: "#fff", color: "#015d63", flex: "none" }}><Ic n="check" size={11} w={4} /></span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <Circles className={s.circles} />
            <Image className={s.campus} src="/home/campus.webp" alt="" width={273} height={114} unoptimized />
          </section>

          <section id="faq" className={s.duo}>
            <div className={s.faq}>
              <h2>{x.faq}</h2>
              <p>{x.faqSub}</p>
              {([[x.q1, x.a1], [x.q2, x.a2], [x.q3, x.a3]] as const).map(([q, a], i) => (
                <details key={q} open={i === 0} name="faq">
                  <summary><span className={s.toggle} aria-hidden="true" />{q}<Ic n="chevD" size={12} w={2.400} /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>

            <div className={s.chat} role="group" aria-label={x.preview}>
              <div className={s.chatHead}>
                <SmallDots size={26} /><strong className={s.display}>Rafiqi</strong>
                <span className={s.chatTools} aria-hidden="true">
                  <span className={s.chip}>{LANGS.find((l) => l.id === lang)?.label}</span>
                  <span className={s.chip}><Ic n="refresh" size={11} /></span>
                  <span className={s.chip}><Ic n="expand" size={11} /></span>
                </span>
              </div>
              <div className={s.msg}><span className={s.avatar}><Ic n="bot" size={18} /></span><p>{x.m1}</p></div>
              <div className={`${s.msg} ${s.me}`}><p>{x.m2}</p><span className={s.avatar}><Ic n="user" size={16} /></span></div>
              <div className={s.msg}><span className={s.avatar}><Ic n="bot" size={18} /></span><p>{x.m3}<br />{x.m3b}</p></div>
              <div className={s.quick}>{[x.k1, x.k2, x.k3].map((k) => <Link key={k} href="/bienvenue">{k}</Link>)}</div>
              <Link href="/bienvenue" className={s.input}><span>{x.write}</span><i className={s.send}><Ic n="arrow" size={14} w={2.600} /></i></Link>
            </div>
          </section>

          <section className={s.cta}>
            <div className={s.ctaPanel}>
              <Circles className={s.ctaDots} />
              <div className={s.ctaText}><h2>{x.ready}</h2><p>{x.readySub}</p></div>
              <Link href="/bienvenue" className={s.btnAmber}>{x.start}<Ic n="arrow" size={12} w={2.500} /></Link>
              <Link href="/inscription" className={s.btnGhost}>{x.create}</Link>
            </div>
            <Image className={s.student} src="/home/student.webp" alt="" width={165} height={116} unoptimized />
          </section>
        </main>

        <footer className={s.footer}>
          <Image className={s.skyline} src="/home/skyline.webp" alt="" width={254} height={97} unoptimized />
          <div className={s.cols}>
            <div>
              <Image className={s.brand} src="/brand/wordmark-light.png" alt="rafiqi" width={236} height={95} />
              <p className={s.brandText}>{x.tagline}</p>
            </div>
            <div className={s.col}><h3>{x.g1}</h3><ul>
              <li><a href="#how">{x.how}</a></li><li><a href="#features">{x.g1b}</a></li><li>{soon(x.g1c)}</li><li><a href="#faq">{x.faq}</a></li>
            </ul></div>
            <div className={s.col}><h3>{x.g2}</h3><ul>
              <li><Link href="/bienvenue">{x.g2a}</Link></li><li><Link href="/accueil#journey">{x.g2b}</Link></li><li><Link href="/accueil#activities">{x.g2c}</Link></li><li><Link href="/accueil#news">{x.g2d}</Link></li>
            </ul></div>
            <div className={s.col}><h3>{x.g3}</h3><ul>
              <li>{soon(x.g3a)}</li><li>{soon(x.g3b)}</li><li>{soon(x.g3c)}</li><li><Link href="/accueil#aide">{x.g3d}</Link></li>
            </ul></div>
            <div className={s.col}><h3>{x.g4}</h3><ul>
              {(["ar", "fr", "en"] as const).map((id) => <li key={id}><button type="button" onClick={() => setLang(id)} aria-pressed={lang === id}>{LANGS.find((l) => l.id === id)?.label}</button></li>)}
            </ul></div>
            <div className={s.side}>
              <Link href="/urgence" className={s.urgence}><Ic n="warn" size={13} />+ {x.urgence}</Link>
              {WHATSAPP ? (
                <a className={s.wa} href={WHATSAPP} target="_blank" rel="noopener noreferrer"><Ic n="phone" size={18} />WhatsApp</a>
              ) : (
                <span className={s.wa} title={x.soon}><Ic n="phone" size={18} />WhatsApp</span>
              )}
            </div>
          </div>
          <div className={s.legal}><p>{x.rights} · {x.disclaimer}</p><p>{x.g3b} | {x.g3c}</p></div>
        </footer>
      </div>
    </div>
  );
}
