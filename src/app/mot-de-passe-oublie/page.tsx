import Link from "next/link";
import { requestPasswordReset } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";

export const metadata = { title: "Mot de passe oublié" };

export default async function ForgotPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  return (
    <AuthShell title="Mot de passe oublié" footer={<Link className="text-brand-700" href="/connexion">Retour à la connexion</Link>}>
      <Flash error={error} ok={ok} />
      <form action={requestPasswordReset} className="space-y-4">
        <Field label="Adresse e-mail"><Input type="email" name="email" autoComplete="email" required /></Field>
        <Button className="w-full" type="submit">Recevoir un lien</Button>
      </form>
    </AuthShell>
  );
}
