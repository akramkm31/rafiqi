import { FilmFirst } from "@/features/film/FilmFirst";
import { Suspense } from "react";
import { PartnerForm } from "@/features/partners/components/PartnerForm";

export const metadata = { title: "Étudiants et offres — My Rafiqi", description: "Recrute un étudiant ou propose un service aux étudiants : restaurant, transport, logement et plus." };

export default function PartnersPage({ searchParams }: PageProps<"/partenaires">) {
  return (
    <>
      <FilmFirst page="partenaires" />
      <Suspense>
        <Choice searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Choice({ searchParams }: { searchParams: PageProps<"/partenaires">["searchParams"] }) {
  const need = (await searchParams).besoin === "offre" ? "offer" : "student_search";
  return <PartnerForm key={need} initial={need} />;
}
