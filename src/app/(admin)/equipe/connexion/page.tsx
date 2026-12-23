import { SignInForm } from "./SignInForm";

export const metadata = { title: "Équipe — My Rafiqi", robots: { index: false, follow: false } };

export default function TeamSignInPage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-sm content-center gap-4 p-4">
      <h1 className="font-display text-3xl font-semibold">Espace équipe</h1>
      <SignInForm />
    </main>
  );
}
