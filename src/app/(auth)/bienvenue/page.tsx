import { FilmFirst } from "@/features/film/FilmFirst";
import { SpaceApp } from "@/features/space/SpaceApp";

export const metadata = { title: "Mon espace — My Rafiqi" };

export default function Bienvenue() {
  return <><FilmFirst page="ask" /><SpaceApp /></>;
}
