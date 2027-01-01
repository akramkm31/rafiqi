import { FilmFirst } from "@/features/film/FilmFirst";
import { DashApp } from "@/features/home/components/DashApp";

export const metadata = { title: "Ton espace — My Rafiqi" };

export default function DashboardPage() {
  return <><FilmFirst /><DashApp /></>;
}
