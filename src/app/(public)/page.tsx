import type { Metadata } from "next";
import { Landing } from "@/features/landing/components/Landing";

export const metadata: Metadata = {
  title: "My Rafiqi — Du jour où tu es admis jusqu'au diplôme",
  description:
    "My Rafiqi accompagne les étudiants des universités algériennes : un compagnon étudiant, des démarches pas à pas, tout dans ta langue.",
};

export default function Home() {
  return <Landing />;
}
