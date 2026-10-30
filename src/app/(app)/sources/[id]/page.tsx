import Link from "next/link";
import { notFound } from "next/navigation";
import { checkNow, deleteSource, setSourceActive, testSource, updateSource } from "@/app/actions/sources";
import { SourceForm } from "@/components/source-form";
import { TestSourceButton } from "@/components/test-source-button";
import { Badge, Button, Card, Flash, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { RUN_RESULT, SOURCE_STATUS, formatDate } from "@/lib/labels";

export const metadata = { title: "Source" };

export default async function SourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";

  const { data: source } = await supabase.from("sources").select("*").eq("id", id).maybeSingle();
  if (!source) notFound();
  const [{ data: runs }, { data: versions }, { data: alerts }] = await Promise.all([
    supabase.from("check_runs").select("*").eq("source_id", id).order("started_at", { ascending: false }).limit(20),
    supabase.from("document_versions").select("id, fetched_at, content_hash").eq("source_id", id).order("fetched_at", { ascending: false }).limit(20),
    supabase.from("alerts").select("id, title, created_at").eq("source_id", id).order("created_at", { ascending: false }).limit(10),
  ]);
  const st = SOURCE_STATUS[source.status as keyof typeof SOURCE_STATUS];

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/sources">← Sources</Link></p>
      <PageHeader
        title={source.name}
        description={source.url?.startsWith("http") ? source.url : "Document de démonstration (fictif)"}
        actions={
          isAdmin && (
            <>
              <form action={checkNow.bind(null, id)}><Button type="submit">Vérifier maintenant</Button></form>
              <form action={setSourceActive.bind(null, id, source.status !== "active")}>
                <Button variant="secondary" type="submit">{source.status === "active" ? "Désactiver" : "Activer"}</Button>
              </form>
            </>
          )
        }
      />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Badge color={st.color}>{st.label}</Badge>
              <span>Dernière vérification : {formatDate(source.last_checked_at)}</span>
              {source.last_result && <Badge color={RUN_RESULT[source.last_result]?.color ?? "gray"}>{RUN_RESULT[source.last_result]?.label}</Badge>}
            </div>
            {source.last_error && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-800">Dernière erreur : {source.last_error}</p>}
            {isAdmin && <div className="mt-4"><TestSourceButton action={testSource.bind(null, id)} /></div>}
          </Card>

          {isAdmin && (
            <Card>
              <h2 className="mb-4 font-semibold">Configuration</h2>
              <SourceForm action={updateSource.bind(null, id)} values={source} submitLabel="Enregistrer" editing />
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-semibold">Historique des vérifications</h2>
            {runs?.length ? (
              <ul className="divide-y divide-zinc-100 text-sm">
                {runs.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{formatDate(r.started_at)}</span>
                    <span className="flex items-center gap-2">
                      {r.error_message && <span className="text-xs text-red-700">{r.error_message}</span>}
                      <Badge color={RUN_RESULT[r.status]?.color ?? "gray"}>{RUN_RESULT[r.status]?.label}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune vérification pour le moment.</p>}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="mb-3 font-semibold">Versions archivées</h2>
            {versions?.length ? (
              <ul className="space-y-2 text-sm">
                {versions.map((v, i) => (
                  <li key={v.id}>
                    {formatDate(v.fetched_at)} {i === 0 && <Badge color="blue">Actuelle</Badge>}
                    <span className="block font-mono text-xs text-zinc-500" title="Empreinte SHA-256">{v.content_hash.slice(0, 16)}…</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune version enregistrée.</p>}
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Alertes liées</h2>
            {alerts?.length ? (
              <ul className="space-y-2 text-sm">
                {alerts.map((a) => (
                  <li key={a.id}><Link className="text-brand-700 hover:underline" href={`/alertes/${a.id}`}>{formatDate(a.created_at)}</Link></li>
                ))}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune alerte.</p>}
          </Card>
          {isAdmin && (
            <form action={deleteSource.bind(null, id)} className="space-y-2">
              <label className="flex items-start gap-2 text-xs text-zinc-600">
                <input type="checkbox" required className="mt-0.5" />
                Je confirme la suppression définitive de cette source, de ses versions et de ses alertes.
              </label>
              <Button variant="danger" type="submit" className="w-full">Supprimer la source et son historique</Button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
