import { FilmFirst } from "@/features/film/FilmFirst";
import { Login } from "@/features/login/components/Login";

export const metadata = { title: "Connexion — My Rafiqi" };

export default function ConnexionPage() {
  return <><FilmFirst page="home" /><Login /></>;
}
