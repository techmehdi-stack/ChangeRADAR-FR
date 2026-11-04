import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { COUNTRY_LABEL, formatDate } from "@/lib/labels";
import { CATEGORY_LABEL, type EventCategory } from "@/lib/radar/types";
import { ImpactPair } from "@/components/impact-pair";
import { THEMES, isThemeId } from "@/lib/radar/themes";
import { IconLink } from "@/components/landing/icons";
import { AnalysisPanel } from "@/components/analysis-panel";
import { ActionList, ACTION_SELECT, type ActionRow } from "@/components/action-list";
import { TextChanges } from "@/components/text-changes";
import { loadTextChanges } from "@/lib/radar/changes-fetch";

export const metadata = { title: "Événement" };
// Première consultation d'un texte : comparaison avant/après auprès de Légifrance, conservée ensuite.
export const maxDuration = 30;

const country = (c: string) => (c === "EU" ? "Union européenne" : COUNTRY_LABEL[c] ?? c);

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile();
  const { data: e } = await supabase.from("external_events").select("*, external_sources(name, licence)").eq("id", id).maybeSingle();
  if (!e) notFound();
  const { data: versions } = await supabase.from("event_versions").select("version_number, content, detected_at").eq("event_id", id).order("version_number", { ascending: false });
  const src = e.external_sources as { name: string; licence: string } | null;
  const evidence = (e.evidence as string[]) ?? [];
  const uncertainties = (e.uncertainties as string[]) ?? [];
  const subjects = ((e.metadata as { subjects?: string[] })?.subjects ?? []) as string[];

  // Analyse enregistrée pour l'organisation (RLS : uniquement la sienne).
  const { data: analysis } = await supabase
    .from("impact_analyses")
    .select("id, score, level, status, match_level, explanation, uncertainties, calculation, computed_at, validated_at")
    .eq("event_id", id)
    .maybeSingle();
  const [{ data: entities }, { data: recos }, { data: eventActions }, { data: members }] = await Promise.all([
    analysis
      ? supabase.from("impact_entities").select("id, entity_type, entity_id, entity_label, match_method, match_confidence, justification, impact_dimensions").eq("analysis_id", analysis.id)
      : Promise.resolve({ data: [] }),
    analysis ? supabase.from("recommendations").select("id, title, description, priority, rationale").eq("analysis_id", analysis.id).order("created_at") : Promise.resolve({ data: [] }),
    supabase.from("action_plans").select(ACTION_SELECT + ", recommendation_id").eq("event_id", id).order("created_at"),
    supabase.from("profiles").select("id, email, full_name"),
  ]);
  const changes = await loadTextChanges(e.id, e.source_id, e.external_reference);
  const actionByReco = Object.fromEntries(((eventActions ?? []) as unknown as Array<{ id: string; recommendation_id: string | null }>).filter((a) => a.recommendation_id).map((a) => [a.recommendation_id!, a.id]));

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-600" href="/radar">← Radar</Link></p>
      <PageHeader title={e.title} description={`${src?.name ?? e.source_id} · référence ${e.external_reference}`} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <div className="mb-3"><ImpactPair severity={e.severity} analysis={analysis} size="md" /></div>
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge color="blue">{CATEGORY_LABEL[e.category as EventCategory]}</Badge>
              <Badge>Confiance {e.confidence} %</Badge>
              <Badge>{e.classification_method === "ia" ? "Classification IA" : "Classification par règles"} · {e.validation_status === "valide" ? "validée" : "non validée"}</Badge>
            </div>
            <h2 className="font-semibold text-navy-900">Résumé</h2>
            <p className="mt-1 text-sm text-slate-800">{e.summary}</p>
            {e.description && <p className="mt-3 text-sm text-ink-muted">{e.description}</p>}
            <a href={e.source_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 underline">
              <IconLink width={15} height={15} /> Consulter le texte officiel
            </a>
          </Card>

          <TextChanges changes={changes} />

          <Card>
            <h2 className="mb-2 font-semibold text-navy-900">Justification de la classification</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-800">{evidence.map((x) => <li key={x}>{x}</li>)}</ul>
            {uncertainties.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold text-navy-900">Incertitudes</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-vigilance-700">{uncertainties.map((x) => <li key={x}>{x}</li>)}</ul>
              </>
            )}
            <p className="mt-4 text-xs text-ink-muted">La gravité est un indicateur de priorisation calculé sur un barème fixe, pas une probabilité. À vérifier dans le texte officiel ; ne constitue pas un conseil juridique.</p>
          </Card>

          <AnalysisPanel
            eventId={id}
            analysis={analysis as Parameters<typeof AnalysisPanel>[0]["analysis"]}
            entities={(entities ?? []) as Parameters<typeof AnalysisPanel>[0]["entities"]}
            recommendations={recos ?? []}
            isAdmin={profile.role === "admin"}
            actionByReco={actionByReco}
          />

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Actions liées à cet événement</h2>
            {eventActions?.length ? (
              <ActionList actions={eventActions as unknown as ActionRow[]} members={members ?? []} returnTo={`/radar/${id}`} />
            ) : <p className="text-sm text-ink-muted">Aucune action. Créez-en depuis une recommandation ci-dessus.</p>}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Informations clés</h2>
            <dl className="space-y-2 text-sm">
              <div><dt className="text-ink-muted">Source</dt><dd>{src?.name}</dd></div>
              <div><dt className="text-ink-muted">Publication</dt><dd>{formatDate(e.published_at, false)}</dd></div>
              <div><dt className="text-ink-muted">Date d&apos;effet</dt><dd>{e.effective_at ? formatDate(e.effective_at, false) : "Non précisée"}</dd></div>
              <div><dt className="text-ink-muted">Thèmes</dt><dd>{(e.themes ?? []).filter(isThemeId).map((t: string) => THEMES[t as keyof typeof THEMES].label).join(", ") || "Aucun thème de veille"}</dd></div>
              <div><dt className="text-ink-muted">Secteurs</dt><dd>{e.sectors.length ? e.sectors.join(", ") : "Non identifiés"}</dd></div>
              <div><dt className="text-ink-muted">Pays et zones</dt><dd>{e.countries.map(country).join(", ") || "—"}</dd></div>
              {subjects.length > 0 && <div><dt className="text-ink-muted">Thèmes officiels (EuroVoc)</dt><dd className="text-xs">{subjects.join(" · ")}</dd></div>}
              <div><dt className="text-ink-muted">Licence</dt><dd className="text-xs">{src?.licence}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Historique</h2>
            <ul className="space-y-2 text-sm">
              {(versions ?? []).map((v) => (
                <li key={v.version_number}>
                  <span className="font-medium">Version {v.version_number}</span> <span className="text-ink-muted">· détectée le {formatDate(v.detected_at)}</span>
                  {v.version_number > 1 && <span className="block text-xs text-vigilance-700">Contenu modifié par rapport à la version précédente</span>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
