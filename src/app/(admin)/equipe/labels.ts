export const KIND = { help: "Aide", obstacle: "Obstacle", harassment: "Signalement confidentiel" } as const;
export const STATUS = { sent: "Nouveau", read: "Lu", answered: "Répondu", closed: "Clos" } as const;
export const CATEGORY: Record<string, string> = {
  procedure: "Démarche", housing: "Logement", health: "Santé", safety: "Sécurité", account: "Compte", other: "Autre",
  student_search: "Recrutement d'étudiant", offer: "Autre offre",
  offer_restaurant: "Restaurant ou café", offer_transport: "Transport", offer_housing: "Logement proposé",
  lift: "Ascenseur", works: "Travaux", door: "Porte",
};
export const when = (d: Date | string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Algiers" }).format(new Date(d));
