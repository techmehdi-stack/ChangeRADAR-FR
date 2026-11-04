import { ButtonLink, Card, Flash, PageHeader } from "@/components/ui";
import { SupplyAlertCard } from "@/components/supply-alert-card";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { hashAlert } from "@/lib/supply-alerts/brief";
import { BUFFER_DAYS, PRICE_PCT, type Alert } from "@/lib/supply-alerts/engine";
import { loadSupplyAlerts } from "@/lib/supply-alerts/load";
import type { Brief } from "@/lib/supply-alerts/ai";
import { createHash } from "node:crypto";

export const metadata = { title: "Alertes achats" };

export default async function SupplyAlertsPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const [{ alerts, withStock }, { data: briefs }] = await Promise.all([
    loadSupplyAlerts(supabase, profile.organization_id),
    supabase.from("supply_alert_briefs").select("alert_key, input_hash, brief, model"),
  ]);
  const sha = (s: string) => createHash("sha256").update(s).digest("hex");
  const briefOf = (a: Alert) => {
    // Une explication dont les faits ont changé n'est pas affichée : elle décrirait une situation dépassée.
    const b = (briefs ?? []).find((x) => x.alert_key === a.key && x.input_hash === hashAlert(a, sha));
    return b ? { brief: b.brief as Brief, model: b.model as string } : undefined;
  };
  const urgent = alerts.filter((a) => a.level === "critique" || a.level === "eleve");
  const others = alerts.filter((a) => a.level === "modere");
  const watch = alerts.filter((a) => a.level === "faible");

  return (
    <>
      <PageHeader title="Alertes achats" description="Votre stock et vos délais, croisés avec les prix des matières, les textes officiels, la santé de vos fournisseurs et la presse." />
      <Flash error={error} ok={ok} />
      <p className="mb-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-ink-muted">
        Une alerte part d&apos;une règle simple : la couverture en jours face au délai de réapprovisionnement, et un signal de marché (indice en hausse ou en baisse d&apos;au moins {PRICE_PCT} % sur 3 mois, mesure commerciale officielle, fournisseur à risque).
        La marge visée est de {BUFFER_DAYS} jours au-delà du délai. La presse n&apos;est pas vérifiée : à elle seule, elle ne déclenche jamais d&apos;alerte élevée ni d&apos;e-mail. Les alertes critiques partent par e-mail, une seule fois par semaine pour un même article et un même thème, avec une synthèse en fin de message.
      </p>

      {withStock === 0 && (
        <Card className="mb-6">
          <h2 className="font-semibold text-navy-900">Renseignez votre stock pour des alertes chiffrées</h2>
          <p className="mt-1 text-sm text-ink-muted">Avec le stock disponible, la consommation mensuelle et le délai de vos articles, ChangeRadar calcule vos jours de couverture et la date limite de commande. Sans ces données, seuls les signaux de marché s&apos;affichent.</p>
          <ButtonLink href="/donnees" className="mt-3">Importer mes données d&apos;achats</ButtonLink>
        </Card>
      )}

      {!alerts.length && withStock > 0 && <Card><p className="text-sm text-ink-muted">Rien à sécuriser aujourd&apos;hui : aucun article suivi ne combine un stock court et un signal de marché.</p></Card>}
      {!alerts.length && withStock === 0 && <Card><p className="text-sm text-ink-muted">Aucun signal de marché notable sur vos matières pour le moment.</p></Card>}

      {urgent.length > 0 && (
        <section aria-labelledby="urgent" className="mb-6">
          <h2 id="urgent" className="mb-3 font-semibold text-navy-900">À traiter maintenant ({urgent.length})</h2>
          <ul className="space-y-3">{urgent.map((a) => <li key={a.key}><SupplyAlertCard a={a} brief={briefOf(a)} /></li>)}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section aria-labelledby="anticiper" className="mb-6">
          <h2 id="anticiper" className="mb-3 font-semibold text-navy-900">À anticiper ({others.length})</h2>
          <ul className="space-y-3">{others.map((a) => <li key={a.key}><SupplyAlertCard a={a} /></li>)}</ul>
        </section>
      )}
      {watch.length > 0 && (
        <section aria-labelledby="surveiller" className="mb-6">
          <h2 id="surveiller" className="mb-3 font-semibold text-navy-900">À surveiller ({watch.length})</h2>
          <ul className="space-y-3">{watch.map((a) => <li key={a.key}><SupplyAlertCard a={a} /></li>)}</ul>
        </section>
      )}
    </>
  );
}
