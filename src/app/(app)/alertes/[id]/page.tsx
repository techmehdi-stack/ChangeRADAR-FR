import Link from "next/link";
import { notFound } from "next/navigation";
import { addComment, setAlertStatus } from "@/app/actions/alerts";
import { Badge, Button, Card, Flash, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { ALERT_STATUS, SEVERITY, formatDate, type AlertStatus } from "@/lib/labels";
import type { Summary } from "@/lib/ai/summarize";
import type { DiffPart } from "@/lib/core/diff";
import { ImpactSheet } from "@/components/impact-sheet";
import { ACTION_SELECT, type ActionRow } from "@/components/action-list";
import { loadMap } from "@/lib/impact/store";

export const metadata = { title: "Alerte" };

export default async function AlertPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok } = await readFlash(searchParams);
  const { supabase } = await requireProfile();

  const { data: alert } = await supabase
    .from("alerts")
    .select("*, sources(id, name, url, category), old:old_version_id(fetched_at, content_hash), new:new_version_id(fetched_at, content_hash)")
    .eq("id", id)
    .maybeSingle();
  if (!alert) notFound();

  const { data: comments } = await supabase
    .from("alert_comments")
    .select("id, body, created_at, user_id")
    .eq("alert_id", id)
    .order("created_at");
  const [{ data: members }, { data: assessment }, map] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name"),
    supabase.from("impact_assessments").select("id, analysis, why, status, owner_user_id, due_date, generated_at").eq("alert_id", id).maybeSingle(),
    loadMap(supabase, alert.organization_id),
  ]);
  const { data: impactActions } = await supabase.from("action_plans").select(ACTION_SELECT).eq("alert_id", id).order("created_at");
  const nameOf = (uid: string) => {
    const m = members?.find((x) => x.id === uid);
    return m?.full_name || m?.email || "Utilisateur";
  };

  const summary = alert.summary as Summary;
  const diff = alert.diff as DiffPart[];
  const src = alert.sources as { id: string; name: string; url: string | null; category: string };
  const oldV = alert.old as { fetched_at: string; content_hash: string } | null;
  const newV = alert.new as { fetched_at: string; content_hash: string } | null;
  const st = ALERT_STATUS[alert.status as AlertStatus];
  const sev = SEVERITY[alert.severity_label as keyof typeof SEVERITY];
  const officialUrl = src.url?.startsWith("http") ? src.url : null;

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/alertes">← Alertes</Link></p>
      <PageHeader title={alert.title} description={`Détectée le ${formatDate(alert.created_at)} · ${src.category}`} />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge color={st.color}>{st.label}</Badge>
              <Badge color={sev.color}>Attention indicative : {sev.label}</Badge>
              <Badge>{summary.generated_by === "ia" ? "Résumé IA" : "Résumé automatique simplifié"}</Badge>
            </div>
            <h2 className="font-semibold">Ce qui a changé</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{summary.changes?.map((c, i) => <li key={i}>{c}</li>)}</ul>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Dates (publication / entrée en vigueur)</dt><dd className="text-zinc-700">{summary.dates}</dd></div>
              <div><dt className="font-medium">Personnes ou processus concernés</dt><dd className="text-zinc-700">{summary.concerned}</dd></div>
            </dl>
            {summary.to_check?.length > 0 && (
              <>
                <h3 className="mt-4 font-medium">Points à vérifier</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{summary.to_check.map((c, i) => <li key={i}>{c}</li>)}</ul>
              </>
            )}
            {summary.warnings?.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-md bg-amber-50 p-3 text-xs text-amber-900">{summary.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
            )}
            <p className="mt-4 border-t border-zinc-100 pt-3 text-xs text-zinc-500">{summary.disclaimer}</p>
          </Card>

          <ImpactSheet
            alertId={id}
            changes={summary.changes ?? []}
            sourceUrl={officialUrl}
            assessment={assessment as Parameters<typeof ImpactSheet>[0]["assessment"]}
            actions={(impactActions ?? []) as unknown as ActionRow[]}
            members={members ?? []}
            map={map}
          />

          <Card id="preuve">
            <h2 className="mb-1 font-semibold">Preuve : comparaison avant / après</h2>
            <p className="mb-3 text-xs text-zinc-500">
              Ancienne version : {formatDate(oldV?.fetched_at)} · Nouvelle version : {formatDate(newV?.fetched_at)}
            </p>
            {diff.length ? (
              <div className="overflow-x-auto rounded-md border border-zinc-200 font-mono text-xs leading-5">
                {diff.map((p, i) => (
                  <pre
                    key={i}
                    className={`whitespace-pre-wrap px-3 py-1 ${p.type === "added" ? "bg-emerald-50 text-emerald-900" : p.type === "removed" ? "bg-red-50 text-red-900 line-through decoration-red-300" : "text-zinc-500"}`}
                  >
                    <span className="sr-only">{p.type === "added" ? "Ajouté : " : p.type === "removed" ? "Supprimé : " : "Contexte : "}</span>
                    {p.text.split("\n").map((l) => `${p.type === "added" ? "+ " : p.type === "removed" ? "− " : "  "}${l}`).join("\n")}
                  </pre>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-600">Comparaison détaillée indisponible pour ce document : consultez directement la source.</p>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Commentaires</h2>
            {comments?.length ? (
              <ul className="mb-4 space-y-3 text-sm">
                {comments.map((c) => (
                  <li key={c.id} className="rounded-md bg-zinc-50 p-3">
                    <p className="text-xs text-zinc-500">{nameOf(c.user_id)} · {formatDate(c.created_at)}</p>
                    <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mb-3 text-sm text-zinc-600">Aucun commentaire.</p>}
            <form action={addComment.bind(null, id)} className="space-y-2">
              <Textarea name="body" rows={3} maxLength={4000} required aria-label="Nouveau commentaire" placeholder="Ex. : vérifié avec le service qualité, sans impact." />
              <Button variant="secondary" type="submit">Ajouter</Button>
            </form>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="mb-3 font-semibold">Traitement</h2>
            <form action={setAlertStatus.bind(null, id)} className="space-y-3">
              <Select name="status" defaultValue={alert.status} aria-label="Statut de l'alerte">
                {Object.entries(ALERT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
              <Button type="submit" className="w-full">Mettre à jour</Button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">Source</h2>
            <p className="text-sm"><Link className="text-brand-700 hover:underline" href={`/sources/${src.id}`}>{src.name}</Link></p>
            {officialUrl ? (
              <a className="mt-2 block break-all text-sm text-brand-700 underline" href={officialUrl} target="_blank" rel="noopener noreferrer">
                Ouvrir le document d&apos;origine ↗
              </a>
            ) : (
              <p className="mt-2 text-sm text-zinc-600">Document de démonstration fictif (pas de lien officiel).</p>
            )}
            <p className="mt-3 font-mono text-xs text-zinc-500" title="Empreinte SHA-256 de la nouvelle version">{newV?.content_hash.slice(0, 24)}…</p>
          </Card>
        </div>
      </div>
    </>
  );
}
