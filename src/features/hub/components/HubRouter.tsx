"use client";

import type { Lang, Prefs } from "@/lib/types";
import { OffersView } from "@/features/offers/components/OffersView";
import { ConsentView } from "@/features/consent/Consent";
import { GUIDES } from "../guides";
import { AccessModeView, AccommodationView, ObstacleView, RouteView } from "./Access";
import { ContactView, FaqView, MarketView, MeView, MessagesView, NotificationsView, ProfileProView } from "./Account";
import { BudgetView, ClubsView, CoursesView, PhrasesView, VolunteerView } from "./Daily";
import { DisabilityView, MinoritiesView } from "./Inclusion";
import { GuideView, ServicesView } from "./Services";
import { GradesView, SkillsView } from "./Study";
import { PAGES } from "../registry";

export interface HubRouterProps {
  id: string;
  lang: Lang;
  visitor: boolean;
  who?: string;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  openA11y: () => void;
  openSafe: () => void;
}

export function HubRouter({ id, lang, visitor, who, prefs, setPrefs, openA11y, openSafe }: HubRouterProps) {
  const p = { lang };
  if (GUIDES[id]) return <GuideView key={id} id={id} {...p} />;
  switch (id) {
    case "offres": return <OffersView lang={lang} />;
    case "resultats": return <GradesView {...p} />;
    case "competences": return <SkillsView {...p} />;
    case "budget": return <BudgetView {...p} />;
    case "traducteur": return <PhrasesView lang={lang} />;
    case "benevolat": return <VolunteerView {...p} />;
    case "clubs": return <ClubsView {...p} />;
    case "groupes-cours": return <CoursesView {...p} />;
    case "accessibilite": return <AccessModeView {...p} prefs={prefs} setPrefs={setPrefs} openPanel={openA11y} />;
    case "handicap": return <DisabilityView {...p} prefs={prefs} setPrefs={setPrefs} />;
    case "minorites": return <MinoritiesView lang={lang} openSafe={openSafe} />;
    case "trajet": return <RouteView lang={lang} />;
    case "obstacle": return <ObstacleView {...p} />;
    case "amenagement": return <AccommodationView {...p} />;
    case "moi": return <MeView lang={lang} who={who} openSafe={openSafe} />;
    case "profil-pro": return <ProfileProView {...p} />;
    case "confidentialite": return <ConsentView lang={lang} />;
    case "notifications": return <NotificationsView {...p} />;
    case "contact-confiance": return <ContactView lang={lang} />;
    case "messages": return <MessagesView lang={lang} />;
    case "marche": return <MarketView {...p} />;
    case "faq": return <FaqView lang={lang} />;
    default: return <ServicesView lang={lang} pages={visitor ? PAGES.filter((x) => !x.student) : PAGES} />;
  }
}
