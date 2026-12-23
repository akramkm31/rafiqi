import { Suspense } from "react";
import { PartnerForm } from "@/features/partners/components/PartnerForm";

export const metadata = { title: "Étudiants et offres — My Rafiqi" };

export default function PartnersPage({ searchParams }: PageProps<"/partenaires">) {
  return (
    <Suspense>
      <Choice searchParams={searchParams} />
    </Suspense>
  );
}

async function Choice({ searchParams }: { searchParams: PageProps<"/partenaires">["searchParams"] }) {
  const need = (await searchParams).besoin === "offre" ? "offer" : "student_search";
  return <PartnerForm key={need} initial={need} />;
}
