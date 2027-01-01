import { FilmFirst } from "@/features/film/FilmFirst";
import { App } from "@/features/assistant/components/App";

export const metadata = { title: "Assistant — My Rafiqi" };

export default function Bienvenue() {
  return <><FilmFirst page="home" /><App /></>;
}
