import Link from "next/link";
import { recomputeAnalyses, validateAnalysis } from "@/app/actions/radar";
import { createFromRecommendation } from "@/app/actions/action-center";
import { Badge, Button, Card } from "@/components/ui";
import { LEVEL_LABEL } from "@/lib/scoring/engine";
import type { Criterion, Level, MatchLevel } from "@/lib/scoring/types";
import { formatDate } from "@/lib/labels";

const MATCH: Record<MatchLevel, { label: string; color: "red" | "amber" | "blue" | "gray" }> = {
  exacte: { label: "Correspondance exacte", color: "red" },
  forte: { label: "Correspondance forte", color: "amber" },
  potentielle: { label: "Correspondance potentielle", color: "blue" },
  non_etablie: { label: "Non établie", color: "gray" },
};
const LEVEL_COLOR: Record<Level, "gray" | "blue" | "amber" | "red"> = { faible: "gray", modere: "blue", eleve: "amber", critique: "red" };
const TYPE_LABEL: Record<string, string> = { profil: "Votre profil", supplier: "Fournisseurs", product: "Articles", site: "Sites", node: "Processus et flux", stock: "Stocks", category: "Catégories" };
const TYPE_LINK: Record<string, (id: string) => string> = {
  supplier: () => "/donnees?onglet=fournisseurs", product: () => "/donnees?onglet=articles", site: () => "/donnees?onglet=sites", node: (id) => `/cartographie/${id}`, profil: () => "/parametres#profil",
};
const DIM: Record<string, string> = { reglementaire: "réglementaire", fournisseurs: "fournisseurs", operationnel: "opérationnel", approvisionnement: "approvisionnement", stocks: "stocks", financier: "financier", geographique: "géographique" };
const STATUS: Record<string, { label: string; color: "gray" | "green" | "blue" | "amber" }> = {
  automatique: { label: "Analyse automatique, à valider", color: "blue" },
  confirmee: { label: "Confirmée par l'équipe", color: "green" },
  ecartee: { label: "Écartée par l'équipe", color: "gray" },
  insuffisante: { label: "Analyse insuffisante", color: "amber" },
};

type AnalysisRow = {
  id: string; score: number | null; level: Level | null; status: string; match_level: MatchLevel; explanation: string | null;
  uncertainties: string[]; calculation: { criteria?: Criterion[]; formula?: string; data_used?: Record<string, number> }; computed_at: string; validated_at: string | null;
};
type EntityRow = { id: string; entity_type: string; entity_id: string; entity_label: string; match_method: string; match_confidence: MatchLevel; justification: string; impact_dimensions: string[] };
type RecoRow = { id: string; title: string; description: string | null; priority: string; rationale: string };

const PRIO: Record<string, "gray" | "blue" | "amber" | "red"> = { basse: "gray", moyenne: "blue", haute: "amber", critique: "red" };

/** Analyse d'impact d'un événement pour l'entreprise : score explicable, éléments concernés, recommandations, validation. */
export function AnalysisPanel({ eventId, analysis, entities, recommendations, isAdmin, actionByReco = {} }: {
  eventId: string; analysis: AnalysisRow | null; entities: EntityRow[]; recommendations: RecoRow[]; isAdmin: boolean; actionByReco?: Record<string, string>;
}) {
  if (!analysis) {
    return (
      <Card>
        <h2 className="font-semibold text-navy-900">Analyse pour votre entreprise</h2>
        <p className="mt-2 text-sm text-ink-muted">Pas encore calculée pour cet événement.</p>
        {isAdmin && <form action={recomputeAnalyses} className="mt-3"><Button type="submit">Calculer mes analyses</Button></form>}
      </Card>
    );
  }
  const st = STATUS[analysis.status];
  const criteria = analysis.calculation?.criteria ?? [];
  const groups = [...new Set(entities.map((e) => e.entity_type))];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-navy-900">Analyse pour votre entreprise</h2>
          <p className="text-xs text-ink-muted">Calculée le {formatDate(analysis.computed_at)} · moteur déterministe</p>
        </div>
        <Badge color={st.color}>{st.label}</Badge>
      </div>

      {analysis.score === null ? (
        <p className="mt-4 rounded-lg bg-vigilance-50 p-4 text-sm text-vigilance-700">
          {analysis.explanation} <Link href="/donnees/importer" className="font-medium underline">Importer mes données</Link>
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-4 border-brand-100" aria-label={`Score ${analysis.score} sur 100`}>
              <span className="text-2xl font-semibold text-navy-900">{analysis.score}</span>
              <span className="text-[10px] text-ink-muted">/ 100</span>
            </div>
            <div className="space-y-1">
              <Badge color={LEVEL_COLOR[analysis.level!]}>Priorité {LEVEL_LABEL[analysis.level!]}</Badge>
              <p className="text-sm text-slate-800">{analysis.explanation}</p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="mb-2 text-left text-xs text-ink-muted">{analysis.calculation?.formula}</caption>
              <thead className="text-xs uppercase tracking-wide text-ink-muted">
                <tr><th className="py-2 pr-3 font-medium">Critère</th><th className="py-2 pr-3 text-right font-medium">Valeur</th><th className="py-2 pr-3 text-right font-medium">Poids</th><th className="py-2 pr-3 text-right font-medium">Contribution</th><th className="py-2 font-medium">Justification</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {criteria.map((c) => (
                  <tr key={c.key}>
                    <td className="py-2 pr-3 font-medium text-navy-900">{c.label}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{c.value}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{Math.round(c.weight * 100)} %</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{c.contribution}</td>
                    <td className="py-2 text-xs text-ink-muted">{c.justification}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h3 className="mt-6 text-sm font-semibold text-navy-900">Éléments concernés</h3>
      {entities.length ? (
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g} className="rounded-lg border border-slate-200 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{TYPE_LABEL[g] ?? g} ({entities.filter((e) => e.entity_type === g).length})</p>
              <ul className="space-y-2 text-sm">
                {entities.filter((e) => e.entity_type === g).slice(0, 12).map((e) => (
                  <li key={e.id}>
                    <Link href={(TYPE_LINK[g] ?? (() => "#"))(e.entity_id)} className="font-medium text-brand-600 hover:underline">{e.entity_label}</Link>{" "}
                    <Badge color={MATCH[e.match_confidence].color}>{MATCH[e.match_confidence].label}</Badge>
                    <span className="block text-xs text-ink-muted">{e.justification}</span>
                    {e.impact_dimensions.length > 0 && <span className="block text-[11px] text-ink-muted">Impact possible : {e.impact_dimensions.map((d) => DIM[d] ?? d).join(", ")}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">Aucune correspondance établie avec vos fournisseurs, articles, sites ou processus.</p>
      )}

      {recommendations.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-navy-900">Recommandations</h3>
          <ol className="mt-2 space-y-2">
            {recommendations.map((r) => (
              <li key={r.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2"><span className="font-medium text-navy-900">{r.title}</span><Badge color={PRIO[r.priority]}>Priorité {r.priority}</Badge></span>
                  {actionByReco[r.id] ? (
                    <Link href={`/actions/${actionByReco[r.id]}`} className="text-xs font-medium text-positive-700 hover:underline">Action créée →</Link>
                  ) : (
                    <form action={createFromRecommendation.bind(null, eventId, r.id)}>
                      <button type="submit" className="rounded-lg border border-brand-200 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">Créer l&apos;action</button>
                    </form>
                  )}
                </div>
                {r.description && <p className="mt-1 text-slate-800">{r.description}</p>}
                <p className="mt-1 text-xs text-ink-muted">Pourquoi : {r.rationale}</p>
              </li>
            ))}
          </ol>
        </>
      )}

      {analysis.uncertainties?.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-navy-900">Incertitudes et limites des données</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-vigilance-700">{analysis.uncertainties.map((u) => <li key={u}>{u}</li>)}</ul>
        </>
      )}
      {analysis.calculation?.data_used && (
        <p className="mt-3 text-xs text-ink-muted">
          Données utilisées : {Object.entries(analysis.calculation.data_used).map(([k, v]) => `${v} ${k}`).join(" · ")}.
        </p>
      )}

      {analysis.status !== "insuffisante" && (
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <span className="text-sm text-ink-muted">Votre décision :</span>
          {(["confirmee", "ecartee"] as const).map((d) => (
            <form key={d} action={validateAnalysis.bind(null, eventId, analysis.id)}>
              <input type="hidden" name="decision" value={d} />
              <Button type="submit" variant={analysis.status === d ? "primary" : "secondary"} className="px-3 py-1.5">{d === "confirmee" ? "Confirmer l'impact" : "Écarter (sans impact)"}</Button>
            </form>
          ))}
          {(analysis.status === "confirmee" || analysis.status === "ecartee") && (
            <form action={validateAnalysis.bind(null, eventId, analysis.id)}>
              <input type="hidden" name="decision" value="automatique" />
              <button type="submit" className="text-xs text-ink-muted underline">Annuler la décision</button>
            </form>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-muted">Le score est un indicateur de priorisation, pas une probabilité de sinistre. Les correspondances potentielles doivent être confirmées.</p>
    </Card>
  );
}
