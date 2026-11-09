import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";

export const metadata = { title: "Connexion", description: "Connectez-vous à votre espace ShiftScope : veille réglementaire, prix des matières, fournisseurs et appels d'offres." };

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  return (
    <AuthShell title="Connexion" footer={<>Pas encore de compte ? <Link className="font-medium text-brand-700" href="/inscription">Créer un compte</Link></>}>
      <Flash error={error} ok={ok} />
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="suite" value={one(sp.suite) ?? ""} />
        <Field label="Adresse e-mail"><Input type="email" name="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe"><Input type="password" name="password" autoComplete="current-password" required /></Field>
        <Button className="w-full" type="submit">Se connecter</Button>
      </form>
      <p className="mt-4 text-center text-sm"><Link className="text-brand-700" href="/mot-de-passe-oublie">Mot de passe oublié ?</Link></p>
    </AuthShell>
  );
}
