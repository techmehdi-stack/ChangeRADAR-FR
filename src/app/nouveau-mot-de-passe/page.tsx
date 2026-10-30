import { updatePassword } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";
import { PASSWORD_RULES } from "@/lib/security/password";

export const metadata = { title: "Nouveau mot de passe" };

export default async function NewPasswordPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  return (
    <AuthShell title="Choisir un nouveau mot de passe">
      <Flash error={error} ok={ok} />
      <form action={updatePassword} className="space-y-4">
        <Field label="Nouveau mot de passe" hint={PASSWORD_RULES}>
          <Input type="password" name="password" minLength={12} maxLength={128} autoComplete="new-password" required />
        </Field>
        <Field label="Confirmer le mot de passe">
          <Input type="password" name="confirm" minLength={12} maxLength={128} autoComplete="new-password" required />
        </Field>
        <Button className="w-full" type="submit">Enregistrer</Button>
      </form>
      <p className="mt-4 text-xs text-zinc-500">Après le changement, vos sessions ouvertes sur d&apos;autres appareils seront fermées.</p>
    </AuthShell>
  );
}
