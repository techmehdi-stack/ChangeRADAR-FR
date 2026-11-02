import type { NameMatch } from "./match";
import { analyzeTitle, HYPOTHESES, RECOMMENDATIONS, type RiskCategory } from "./rules";
import { exposureOf, scoreNews, type Exposure } from "./score";

export type ArticleForAnalysis = { title: string; url: string; source_name: string; published_at: string; reliability: number };

type ImpactLevel = "aucun" | "faible" | "modere" | "eleve";
export type Impacts = { achats: { niveau: ImpactLevel; texte: string }; production: { niveau: ImpactLevel; texte: string }; approvisionnement: { niveau: ImpactLevel; texte: string } };

/** Domaines touchés par catégorie (achats, production, approvisionnement), de 0 à 2. */
const REACH: Record<RiskCategory, [number, number, number]> = {
  financier: [2, 1, 2], industriel: [1, 2, 2], logistique: [1, 1, 2], geopolitique: [2, 0, 1], reglementaire: [1, 2, 1],
  environnemental: [1, 1, 1], social: [0, 1, 2], dependance: [2, 0, 1], information: [0, 0, 0],
};
const TEXTS = {
  achats: "Coûts, conditions commerciales ou contrat avec ce fournisseur",
  production: "Disponibilité ou conformité des composants utilisés en production",
  approvisionnement: "Délais et volumes de livraison",
};

/** Impacts POTENTIELS selon la catégorie et l'exposition (fonction pure, testée) : jamais présentés comme établis. */
export function potentialImpacts(category: RiskCategory, exposure: number): Impacts {
  const lvl = (reach: number): ImpactLevel => {
    if (!reach) return "aucun";
    const v = reach * (0.5 + exposure);
    return v >= 2 ? "eleve" : v >= 1 ? "modere" : "faible";
  };
  const [a, p, s] = REACH[category];
  return {
    achats: { niveau: lvl(a), texte: TEXTS.achats },
    production: { niveau: lvl(p), texte: TEXTS.production },
    approvisionnement: { niveau: lvl(s), texte: TEXTS.approvisionnement },
  };
}

/** Analyse complète d'un rapprochement (fonction pure, testée), prête à enregistrer dans supplier_news. */
export function analyzeNews(article: ArticleForAnalysis, match: NameMatch, exposure: Exposure, now = new Date()) {
  const event = analyzeTitle(article.title);
  const exp = exposureOf(exposure);
  const ageDays = (now.getTime() - new Date(article.published_at).getTime()) / 86_400_000;
  const s = scoreNews({ severity: event.severity, reliability: article.reliability, confidence: match.confidence, exposure: exp.value, ageDays, matchStatus: match.status });
  const date = new Date(article.published_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const facts = [`${article.source_name} a publié le ${date} : « ${article.title} ».`, match.reason];
  const hypotheses = [
    ...(event.matchedTerm ? [`Le titre évoque « ${event.matchedTerm} » : événement classé « ${event.label} », à confirmer à la lecture de l'article.`] : []),
    ...(match.status === "a_verifier" ? ["Le rapprochement avec votre fournisseur reste à vérifier (homonyme ou autre entité du groupe possible)."] : []),
    ...HYPOTHESES[event.category],
  ];
  return {
    matched_name: match.matchedName,
    match_confidence: match.confidence,
    match_status: match.status,
    event_type: event.type,
    risk_category: event.category,
    score: s.score,
    level: s.level,
    score_detail: { ...s.detail, exposition: Math.round(exp.value * 100) / 100, motifs_exposition: exp.reasons, gravite_evenement: event.severity, fiabilite_source: article.reliability },
    facts,
    hypotheses,
    impacts: potentialImpacts(event.category, exp.value),
    recommendation: RECOMMENDATIONS[event.category],
    analysis_method: "regles" as const,
  };
}
