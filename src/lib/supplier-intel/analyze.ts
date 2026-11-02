import type { NameMatch } from "./match";
import { analyzeTitle, DOMAIN_REACH, hypothesesFor, legacyCategory, recommendationFor, signalOf, type EventDomain, type Polarity } from "./rules";
import { exposureOf, importanceOf, impactOf, type Exposure } from "./score";

export type ArticleForAnalysis = { title: string; url: string; source_name: string; published_at: string; reliability: number };

type ImpactLevel = "aucun" | "faible" | "modere" | "eleve";
export type Impacts = { achats: { niveau: ImpactLevel; texte: string }; production: { niveau: ImpactLevel; texte: string }; approvisionnement: { niveau: ImpactLevel; texte: string } };

const TEXTS = {
  achats: "Coûts, conditions commerciales ou contrat avec ce fournisseur",
  production: "Disponibilité ou conformité des composants utilisés en production",
  approvisionnement: "Délais et volumes de livraison",
};

/** Impacts POTENTIELS selon le domaine, le sens et l'exposition (fonction pure, testée) : jamais présentés comme établis. */
export function potentialImpacts(domain: EventDomain, exposure: number, polarity: Polarity = "negatif"): Impacts {
  const lvl = (reach: number): ImpactLevel => {
    if (!reach || polarity === "neutre") return "aucun";
    const v = reach * (0.5 + exposure) * (polarity === "positif" ? 0.6 : 1);
    return v >= 2 ? "eleve" : v >= 1 ? "modere" : "faible";
  };
  const [a, p, s] = DOMAIN_REACH[domain];
  return {
    achats: { niveau: lvl(a), texte: TEXTS.achats },
    production: { niveau: lvl(p), texte: TEXTS.production },
    approvisionnement: { niveau: lvl(s), texte: TEXTS.approvisionnement },
  };
}

/** Qualification et notation d'un événement (domaine, sens, importance, impact) : base commune aux règles et à l'IA. */
export function scoreEvent(p: { domain: EventDomain; polarity: Polarity; severity: number; reliability: number; ageDays: number; coverage: number; exposure: number; confidence: number; matchStatus: "confirme" | "a_verifier" }) {
  const importance = importanceOf({ severity: p.severity, reliability: p.reliability, ageDays: p.ageDays, coverage: p.coverage });
  const reach = Math.max(...DOMAIN_REACH[p.domain]) / 2;
  // Une information neutre n'a pas d'impact opérationnel identifié : son impact potentiel reste faible.
  const impact = impactOf({ importance: importance.score, exposure: p.exposure, reach: p.polarity === "neutre" ? reach * 0.3 : reach, confidence: p.confidence, matchStatus: p.matchStatus });
  return { importance, impact };
}

/** Analyse complète d'un rapprochement par règles (fonction pure, testée), prête à enregistrer dans supplier_news. */
export function analyzeNews(article: ArticleForAnalysis, match: NameMatch, exposure: Exposure, now = new Date(), coverage = 1) {
  const event = analyzeTitle(article.title);
  const exp = exposureOf(exposure);
  const ageDays = (now.getTime() - new Date(article.published_at).getTime()) / 86_400_000;
  const { importance, impact } = scoreEvent({ domain: event.domain, polarity: event.polarity, severity: event.severity, reliability: article.reliability, ageDays, coverage, exposure: exp.value, confidence: match.confidence, matchStatus: match.status });
  const date = new Date(article.published_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const facts = [`${article.source_name} a publié le ${date} : « ${article.title} ».`, match.reason];
  const hypotheses = [
    ...(event.matchedTerm ? [`Le titre évoque « ${event.matchedTerm} » : événement qualifié « ${event.label} », à confirmer à la lecture de l'article.`] : []),
    ...(match.status === "a_verifier" ? ["Le rapprochement avec votre fournisseur reste à vérifier (homonyme ou autre entité du groupe possible)."] : []),
    ...hypothesesFor(event.domain, event.polarity),
  ];
  return {
    matched_name: match.matchedName,
    match_confidence: match.confidence,
    match_status: match.status,
    event_type: event.type,
    event_domain: event.domain,
    polarity: event.polarity,
    signal: signalOf(event.polarity),
    risk_category: legacyCategory(event.domain, event.polarity),
    importance: importance.score,
    importance_level: importance.level,
    score: impact.score,
    level: impact.level,
    confidence: match.confidence,
    score_detail: { importance: importance.detail, impact: impact.detail, exposition: Math.round(exp.value * 100) / 100, motifs_exposition: exp.reasons, gravite_evenement: event.severity, fiabilite_source: article.reliability, couverture: coverage },
    facts,
    hypotheses,
    impacts: potentialImpacts(event.domain, exp.value, event.polarity),
    recommendation: recommendationFor(event.domain, event.polarity),
    analysis_method: "regles" as const,
  };
}
