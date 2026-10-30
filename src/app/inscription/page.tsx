import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";
import { PASSWORD_RULES } from "@/lib/security/password";

export const metadata = { title: "Créer un compte" };

export default async function SignUpPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  return (
    <AuthShell title="Créer un compte" footer={<>Déjà inscrit ? <Link className="font-medium text-brand-700" href="/connexion">Se connecter</Link></>}>
      <Flash error={error} ok={ok} />
      <form action={signUp} className="space-y-4">
        <Field label="Adresse e-mail professionnelle"><Input type="email" name="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe" hint={PASSWORD_RULES}><Input type="password" name="password" minLength={12} maxLength={128} autoComplete="new-password" required /></Field>
        <Button className="w-full" type="submit">Créer mon compte</Button>
      </form>
      <p className="mt-4 text-xs text-zinc-500">
        ChangeRadar fournit une veille informative. Il ne constitue pas un conseil juridique et ne garantit pas la conformité réglementaire.
      </p>
    </AuthShell>
  );
}
