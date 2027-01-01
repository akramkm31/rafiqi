import { FilmFirst } from "@/features/film/FilmFirst";
import { SignInForm } from "./SignInForm";

export const metadata = { title: "Équipe — My Rafiqi", robots: { index: false, follow: false } };

export default function TeamSignInPage() {
  return <><FilmFirst page="aide" /><SignInForm /></>;
}
