import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";
import { PASSWORD_RULES } from "@/lib/security/password";

export const metadata = { title: "Essai gratuit de 14 jours", description: "Créez votre espace ShiftScope en quelques minutes : tapez le nom de votre entreprise, votre veille réglementaire et marché est prête. Sans carte bancaire." };

export default async function SignUpPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  return (
    <AuthShell title="Essai gratuit de 14 jours" footer={<>Déjà inscrit ? <Link className="font-medium text-brand-700" href="/connexion">Se connecter</Link></>}>
      <Flash error={error} ok={ok} />
      <p className="mb-4 text-sm text-zinc-600">Toutes les fonctions, sans carte bancaire ni engagement. Rien n&apos;est prélevé à la fin de l&apos;essai.</p>
      <form action={signUp} className="space-y-4">
        <Field label="Adresse e-mail professionnelle" hint="Les adresses personnelles (Gmail, Hotmail, Orange, Free…) ne sont pas acceptées."><Input type="email" name="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe" hint={PASSWORD_RULES}><Input type="password" name="password" minLength={12} maxLength={128} autoComplete="new-password" required /></Field>
        <label className="flex items-start gap-2 text-xs text-zinc-600">
          <input type="checkbox" name="accept_terms" required className="mt-0.5" />
          <span>J&apos;accepte les <Link href="/cgv" target="_blank" className="text-brand-700 underline">conditions générales de vente et d&apos;utilisation</Link> et j&apos;ai pris connaissance de la <Link href="/confidentialite" target="_blank" className="text-brand-700 underline">politique de confidentialité</Link>. Service réservé aux professionnels.</span>
        </label>
        <Button className="w-full" type="submit">Démarrer mon essai gratuit</Button>
      </form>
      <p className="mt-4 text-xs text-zinc-500">
        ShiftScope fournit une veille informative. Il ne constitue pas un conseil juridique et ne garantit pas la conformité réglementaire.
      </p>
    </AuthShell>
  );
}
