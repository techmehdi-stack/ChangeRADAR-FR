import Link from "next/link";
import { collectNow } from "@/app/actions/radar";
import { Badge, Button, Card, Flash, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";
import { RADAR_CONNECTORS } from "@/lib/radar/supabase-store";

export const metadata = { title: "Sources du Radar" };

const RUN: Record<string, { label: string; color: "green" | "red" | "gray" | "blue" }> = {
  ok: { label: "Réussie", color: "green" }, error: { label: "Erreur", color: "red" }, not_configured: { label: "Non connectée", color: "gray" }, running: { label: "En cours", color: "blue" },
};

export default async function RadarSourcesPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const [{ data: sources }, { data: runs }, ...counts] = await Promise.all([
    supabase.from("external_sources").select("*").order("id"),
    supabase.from("external_collection_runs").select("id, source_id, started_at, finished_at, status, items_seen, items_new, items_updated, error_message").order("started_at", { ascending: false }).limit(30),
    supabase.from("external_events").select("id", { count: "exact", head: true }).eq("source_id", "eurlex"),
    supabase.from("external_events").select("id", { count: "exact", head: true }).eq("source_id", "legifrance"),
  ]);
  const countOf = { eurlex: counts[0].count ?? 0, legifrance: counts[1].count ?? 0 } as Record<string, number>;

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-600" href="/radar">← Radar</Link></p>
      <PageHeader title="Sources du Radar" description="Connecteurs officiels, indépendants du moteur d'analyse. Collecte planifiée, erreurs journalisées, aucune donnée inventée." />
      <Flash error={error} ok={ok} />

      <div className="grid gap-5 lg:grid-cols-2">
        {(sources ?? []).map((s) => {
          const connected = RADAR_CONNECTORS[s.id]?.configured() ?? false;
          return (
            <Card key={s.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-navy-900">{s.name}</h2>
                  <p className="text-xs text-ink-muted">{s.base_url}</p>
                </div>
                {connected ? (
                  <Badge color={s.last_status === "error" ? "red" : "green"}>{s.last_status === "error" ? "En erreur" : "Connectée"}</Badge>
                ) : (
                  <Badge color="gray">Non connectée</Badge>
                )}
              </div>
              <dl className="mt-4 space-y-1.5 text-sm">
                <div><dt className="inline text-ink-muted">Méthode : </dt><dd className="inline">{s.collection_method}</dd></div>
                <div><dt className="inline text-ink-muted">Licence : </dt><dd className="inline">{s.licence}</dd></div>
                <div><dt className="inline text-ink-muted">Fréquence : </dt><dd className="inline">toutes les {s.frequency_hours} h</dd></div>
                <div><dt className="inline text-ink-muted">Dernière collecte réussie : </dt><dd className="inline">{formatDate(s.last_checked_at)}</dd></div>
                <div><dt className="inline text-ink-muted">Événements enregistrés : </dt><dd className="inline font-medium">{countOf[s.id] ?? 0}</dd></div>
              </dl>
              {s.last_error && <p className="mt-3 rounded-lg bg-risk-50 p-3 text-sm text-risk-700">{s.last_error}</p>}
              {!connected && s.requires_credentials && (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-ink-muted">
                  Pour connecter Légifrance : créez une application sur piste.gouv.fr, abonnez-la à l&apos;API Légifrance, puis renseignez
                  <code className="mx-1 rounded bg-white px-1">PISTE_CLIENT_ID</code> et <code className="mx-1 rounded bg-white px-1">PISTE_CLIENT_SECRET</code>.
                  Le connecteur a été développé d&apos;après la documentation publique et reste à valider avec ces identifiants.
                </p>
              )}
              {profile.role === "admin" && (
                <form action={collectNow.bind(null, s.id)} className="mt-4"><Button type="submit" variant={connected ? "primary" : "secondary"}>Collecter maintenant</Button></form>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <h2 className="mb-3 font-semibold text-navy-900">Journal des collectes</h2>
        {runs?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr><th className="py-2 pr-3 font-medium">Date</th><th className="py-2 pr-3 font-medium">Source</th><th className="py-2 pr-3 font-medium">Résultat</th><th className="py-2 pr-3 text-right font-medium">Examinées</th><th className="py-2 pr-3 text-right font-medium">Nouvelles</th><th className="py-2 pr-3 text-right font-medium">Modifiées</th><th className="py-2 font-medium">Détail</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDate(r.started_at)}</td>
                    <td className="py-2 pr-3">{r.source_id}</td>
                    <td className="py-2 pr-3"><Badge color={RUN[r.status]?.color ?? "gray"}>{RUN[r.status]?.label ?? r.status}</Badge></td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.items_seen}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.items_new}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.items_updated}</td>
                    <td className="py-2 text-xs text-ink-muted">{r.error_message ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-ink-muted">Aucune collecte pour le moment.</p>}
      </Card>
    </>
  );
}
