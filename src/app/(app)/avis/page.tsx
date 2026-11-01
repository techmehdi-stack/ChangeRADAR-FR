import { sendFeedback } from "@/app/actions/feedback";
import { Button, Card, Field, Flash, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { FEEDBACK_KINDS } from "@/lib/feedback";

export const metadata = { title: "Donner mon avis" };

export default async function FeedbackPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  // Accessible même après l'essai : un avis peut expliquer pourquoi l'utilisateur ne s'abonne pas.
  await requireProfile({ allowInactive: true });
  const page = (one(sp.page) ?? "").slice(0, 200);

  return (
    <>
      <PageHeader title="Donner mon avis" description="Un problème, une idée, une question ? Votre message est lu par l'équipe ChangeRadar." />
      <Flash error={error} ok={ok} />
      <Card className="max-w-2xl">
        <form action={sendFeedback} className="space-y-4">
          <Field label="C'est plutôt…">
            <Select name="kind" defaultValue="idee">
              {Object.entries(FEEDBACK_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Écran concerné (facultatif)" hint="Par exemple : Prix des matières, Radar, résumé du lundi…">
            <Input name="page" defaultValue={page} maxLength={200} />
          </Field>
          <Field label="Votre message">
            <Textarea name="message" rows={6} required minLength={3} maxLength={2000} placeholder="Ce qui vous a gêné, ce qui vous manque, ce que vous aimeriez voir…" />
          </Field>
          <Button type="submit">Envoyer</Button>
          <p className="text-xs text-ink-muted">Votre message est enregistré avec votre adresse e-mail et le nom de votre entreprise, pour que l&apos;équipe puisse vous répondre.</p>
        </form>
      </Card>
    </>
  );
}
