import type { AutoProfile } from "@/lib/company/auto-profile";
import { THEME_IDS } from "@/lib/radar/themes";
import type { Analysis, OrgContext } from "@/lib/scoring/types";
import { fold } from "@/lib/impact/text";

/**
 * Partie pure du rapport gratuit (testée) : contexte de rapprochement construit à partir du seul profil public,
 * et tri des textes rapprochés.
 */

/** Contexte du moteur : aucun fournisseur, article ni site (le visiteur n'a rien importé), seulement le profil public. */
export function reportContext(p: AutoProfile): OrgContext {
  return {
    industry: p.industry,
    country: "FR",
    sites: [],
    suppliers: [],
    products: [],
    stocks: [],
    nodes: [],
    profile: {
      // Tous les thèmes : sans compte, on ne sait pas ce que l'entreprise suit ; les règles du profil font le tri.
      watchedThemes: [...THEME_IDS],
      employeeCount: p.employee_count,
      idcc: p.idcc,
      taxRegime: p.tax_regime,
      icpe: p.icpe,
      hazardous: false,
      transport: p.transport_activity,
    },
  };
}

export type ConcernedText = {
  id: string;
  title: string;
  published_at: string | null;
  source_id: string;
  source_url: string;
  score: number;
  level: NonNullable<Analysis["level"]>;
  why: string;
  action: string | null;
};

type Input = { id: string; title: string; published_at: string | null; source_id: string; source_url: string; analysis: Analysis };

/**
 * Textes qu'un rapport public ne doit pas présenter comme concernant une PME sur la seule base de son profil, constatés
 * sur le rapport d'une PME de plasturgie (17/11/2026) : pesticides et biocides, fonction publique et ministères,
 * nominations, mesures antidumping (sans données d'achats, le lien avec l'entreprise n'est pas établi).
 */
const NOISE = /\b(phytopharmaceutiques?|substances? actives?|biocides?|pesticides?|varietes|fonction publique|fonctionnaires|agents publics|agents des collectivites|collectivites territoriales et de leurs etablissements publics|militaires?|comites? sociaux d administration|ministeriels?|portant nomination|antidumping|anti dumping|droit compensateur|droits compensateurs)\b/;

/**
 * Textes rapprochés de l'entreprise, du plus important au moins important. Les rapprochements forts (convention
 * collective, texte qui cite le secteur) passent toujours ; un rapprochement « potentiel » passe s'il n'est pas du bruit.
 */
export function pickConcerned(items: Input[], industry: string | null = null): ConcernedText[] {
  const farming = industry === "Agriculture et pêche";
  return items
    .filter(({ analysis: a }) => a.status === "automatique" && a.score != null && a.level && a.entities.length > 0 && a.match_level !== "non_etablie")
    .filter(({ title, analysis: a }) => a.match_level !== "potentielle" || farming || !NOISE.test(fold(title)))
    .map(({ analysis: a, ...t }) => ({
      ...t,
      score: a.score!,
      level: a.level!,
      why: a.entities[0].justification,
      action: a.recommendations[0]?.title ?? null,
    }))
    .sort((x, y) => y.score - x.score || (y.published_at ?? "").localeCompare(x.published_at ?? ""));
}
