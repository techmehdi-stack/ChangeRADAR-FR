import Link from "next/link";
import { requestSubscription } from "@/app/actions/subscription";
import { Badge, Button, Card, Field, Flash, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Abonnement" };

export default async function SubscriptionPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  // Toujours accessible, même après l'essai : c'est la page de sortie de l'essai.
  const { supabase, profile, subscription } = await requireProfile({ allowInactive: true });
  const isAdmin = profile.role === "admin";
  const [{ data: plans }, { data: requests }] = await Promise.all([
    supabase.from("plans").select("code, name, max_sources, max_users").order("max_users"),
    isAdmin ? supabase.from("subscription_requests").select("plan_code, status, created_at").order("created_at", { ascending: false }).limit(5) : Promise.resolve({ data: [] as Array<{ plan_code: string; status: string; created_at: string }> }),
  ]);

  const statusCard =
    subscription.status === "actif" ? { color: "green" as const, label: "Abonnement actif", text: "Votre abonnement est actif. Pour changer de formule, envoyez une demande ci-dessous." }
    : subscription.status === "essai" ? { color: "blue" as const, label: "Essai gratuit", text: subscription.daysLeft != null ? `Il vous reste ${subscription.daysLeft} jour${subscription.daysLeft > 1 ? "s" : ""} d'essai (jusqu'au ${formatDate(subscription.endsAt, false)}). Aucune carte bancaire n'est demandée.` : "Essai gratuit en cours." }
    : { color: "red" as const, label: "Essai terminé", text: `L'accès aux écrans est suspendu. Vos données sont conservées ${LEGAL.retentionAfterTrialDays} jours après la fin de l'essai, puis supprimées. Demandez l'activation de votre abonnement : l'accès est rétabli dès sa validation.` };

  return (
    <>
      <PageHeader title="Abonnement" description="Essai gratuit de 14 jours, sans carte bancaire. L'abonnement est activé par l'équipe ChangeRadar sur simple demande." />
      <Flash error={error} ok={ok} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card>
          <div className="mb-3 flex items-center gap-2"><Badge color={statusCard.color}>{statusCard.label}</Badge></div>
          <p className="text-sm text-zinc-700">{statusCard.text}</p>
          <ul className="mt-4 space-y-1 text-sm text-ink-muted">
            <li>• Pendant l&apos;essai, toutes les fonctions sont ouvertes.</li>
            <li>• À la fin de l&apos;essai, vos données restent exportables pendant {LEGAL.retentionAfterTrialDays} jours, puis sont supprimées sans abonnement.</li>
            <li>• Aucun prélèvement automatique : rien n&apos;est facturé sans votre accord.</li>
          </ul>
          {isAdmin && (
            <p className="mt-4 text-sm">
              <Link href="/parametres" className="font-medium text-brand-600 hover:underline">Exporter ou supprimer vos données</Link>
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">Demander l&apos;activation</h2>
          {isAdmin ? (
            <form action={requestSubscription} className="space-y-4">
              <Field label="Formule">
                <Select name="plan_code" defaultValue={plans?.[0]?.code}>
                  {(plans ?? []).map((p) => <option key={p.code} value={p.code}>{p.name} — {p.max_users} utilisateurs, {p.max_sources} sources suivies</option>)}
                </Select>
              </Field>
              <Field label="Message (facultatif)" hint="Nombre de sites, thèmes de veille souhaités, questions sur le tarif…">
                <Textarea name="message" rows={4} maxLength={2000} />
              </Field>
              <Button type="submit">Envoyer la demande</Button>
              <p className="text-xs text-ink-muted">Le tarif vous est communiqué avant toute activation.</p>
            </form>
          ) : (
            <p className="text-sm text-ink-muted">Seul un administrateur de votre organisation peut demander l&apos;activation de l&apos;abonnement.</p>
          )}
          {!!requests?.length && (
            <div className="mt-5 border-t border-zinc-100 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Vos demandes</p>
              <ul className="space-y-1 text-sm">
                {requests.map((r, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>{plans?.find((p) => p.code === r.plan_code)?.name ?? r.plan_code} · {formatDate(r.created_at)}</span>
                    <Badge color={r.status === "traitee" ? "green" : "amber"}>{r.status === "traitee" ? "Traitée" : "En cours"}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
