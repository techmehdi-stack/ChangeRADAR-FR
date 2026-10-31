import { severityLevel } from "@/lib/radar/classify";

type Analysis = { score: number | null; level: string | null; status: string; match_level: string } | null | undefined;

const TONE = {
  red: "border-risk-100 bg-risk-50 text-risk-700",
  amber: "border-vigilance-100 bg-vigilance-50 text-vigilance-700",
  blue: "border-brand-100 bg-brand-50 text-brand-700",
  gray: "border-slate-200 bg-slate-50 text-slate-600",
} as const;
const IMPACT: Record<string, { label: string; tone: keyof typeof TONE }> = {
  critique: { label: "Critique", tone: "red" }, eleve: { label: "Élevé", tone: "amber" }, modere: { label: "Modéré", tone: "blue" }, faible: { label: "Faible", tone: "gray" },
};

/** Lecture de l'impact pour l'entreprise : score, ou raison de son absence (jamais un score inventé). */
export function impactOf(an: Analysis): { value: string; detail: string; tone: keyof typeof TONE } {
  if (!an) return { value: "Non analysé", detail: "analyse pas encore calculée", tone: "gray" };
  if (an.status === "ecartee") return { value: "Écarté", detail: "jugé sans impact par votre équipe", tone: "gray" };
  if (an.score === null) return { value: "Insuffisant", detail: "données de l'entreprise à compléter", tone: "gray" };
  // Sans lien établi, le score ne reflète que la gravité et l'urgence du texte (plafonné) : on ne l'affiche pas en titre.
  if (an.match_level === "non_etablie") return { value: "Aucun lien établi", detail: `score plafonné à ${an.score}/100`, tone: "gray" };
  const l = IMPACT[an.level ?? "faible"] ?? IMPACT.faible;
  return { value: `${l.label} · ${an.score}/100`, detail: an.status === "confirmee" ? "confirmé par votre équipe" : `lien ${an.match_level === "exacte" ? "exact" : an.match_level === "forte" ? "fort" : "à vérifier"}`, tone: l.tone };
}

/**
 * Deux mesures distinctes, côte à côte : la gravité du TEXTE (barème par nature d'acte, identique pour tous)
 * et l'impact pour CETTE entreprise (score de rapprochement). Un texte grave peut n'avoir aucun impact pour vous.
 */
export function ImpactPair({ severity, analysis, size = "sm" }: { severity: number; analysis: Analysis; size?: "sm" | "md" }) {
  const g = severityLevel(severity);
  const i = impactOf(analysis);
  const box = size === "md" ? "px-3 py-2" : "px-2.5 py-1.5";
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Gravité du texte et impact pour votre entreprise">
      <div className={`rounded-lg border ${box} ${TONE[g.color]}`} title="Importance du texte en général (nature de l'acte, délai, formulation), identique pour toutes les entreprises.">
        <p className="text-[10px] font-semibold uppercase tracking-wide opacity-75">Gravité du texte</p>
        <p className="text-sm font-semibold">{g.label} · {severity}/100</p>
      </div>
      <div className={`rounded-lg border ${box} ${TONE[i.tone]}`} title="Ce que le texte change pour votre entreprise, d'après votre profil et vos données.">
        <p className="text-[10px] font-semibold uppercase tracking-wide opacity-75">Impact pour vous</p>
        <p className="text-sm font-semibold">{i.value}</p>
        <p className="text-[11px] opacity-80">{i.detail}</p>
      </div>
    </div>
  );
}
