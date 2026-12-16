import type { Metadata } from "next";
import { Landing } from "@/features/landing/components/Landing";

export const metadata: Metadata = {
  title: "Rafiqi — Du jour où tu es admis jusqu'au diplôme",
  description:
    "Rafiqi accompagne les étudiants des universités algériennes : un compagnon étudiant, des démarches pas à pas, tout dans ta langue, même sans réseau.",
};

export default function Home() {
  return <Landing />;
}
