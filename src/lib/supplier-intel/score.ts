/**
 * Score de risque d'une actualité fournisseur, de 0 à 100 (fonction pure, testée), à partir de cinq critères :
 * gravité de l'événement (35), fiabilité de la source (15), pertinence du rapprochement (20), probabilité d'impact
 * selon l'exposition de l'entreprise (20), fraîcheur (10). Le total est ensuite pondéré par la gravité, pour qu'une
 * simple mention reste « faible » même dans une source fiable. Un rapprochement « à vérifier » ne peut pas être critique.
 */
export type Level = "faible" | "modere" | "eleve" | "critique";
export const LEVEL_LABEL: Record<Level, string> = { faible: "Faible", modere: "Modéré", eleve: "Élevé", critique: "Critique" };

export type Exposure = {
  criticality: "faible" | "moyenne" | "haute";
  strategic_status: "strategique" | "important" | "standard";
  spendShare: number | null; // part du montant d'achat annuel du fournisseur dans le total de l'entreprise (0 à 1)
  soleSourceProducts: number; // articles dont il est le seul fournisseur déclaré
  lead_time_days: number | null;
};

/** Exposition de l'entreprise au fournisseur, de 0 à 1, avec ses motifs. */
export function exposureOf(e: Exposure): { value: number; reasons: string[] } {
  let v = { faible: 0.1, moyenne: 0.25, haute: 0.45 }[e.criticality];
  const reasons = [`criticité ${e.criticality}`];
  if (e.strategic_status !== "standard") {
    v += e.strategic_status === "strategique" ? 0.25 : 0.12;
    reasons.push(`fournisseur ${e.strategic_status === "strategique" ? "stratégique" : "important"}`);
  }
  if (e.spendShare != null && e.spendShare >= 0.02) {
    v += e.spendShare >= 0.1 ? 0.2 : 0.1;
    reasons.push(`${Math.round(e.spendShare * 1000) / 10} % des achats`);
  }
  if (e.soleSourceProducts > 0) {
    v += 0.2;
    reasons.push(`seul fournisseur de ${e.soleSourceProducts} article${e.soleSourceProducts > 1 ? "s" : ""}`);
  }
  if (e.lead_time_days != null && e.lead_time_days >= 60) {
    v += 0.1;
    reasons.push(`délai de ${e.lead_time_days} jours`);
  }
  return { value: Math.min(1, v), reasons };
}

export function levelOf(score: number): Level {
  return score >= 75 ? "critique" : score >= 50 ? "eleve" : score >= 25 ? "modere" : "faible";
}

export function scoreNews(p: { severity: number; reliability: number; confidence: number; exposure: number; ageDays: number; matchStatus: "confirme" | "a_verifier" }) {
  const s = p.severity / 100;
  const eventFactor = s >= 0.6 ? 1 : s >= 0.3 ? 0.6 : 0.2;
  const parts = {
    gravite: 35 * s,
    fiabilite: 15 * (p.reliability / 100),
    pertinence: 20 * (p.confidence / 100),
    probabilite: 20 * p.exposure * eventFactor,
    fraicheur: 10 * Math.max(0, 1 - Math.max(0, p.ageDays) / 30),
  };
  const raw = Object.values(parts).reduce((a, b) => a + b, 0);
  let score = Math.round(raw * (0.4 + 0.6 * s));
  if (p.matchStatus === "a_verifier") score = Math.min(score, 74);
  score = Math.max(0, Math.min(100, score));
  const round = (x: number) => Math.round(x * 10) / 10;
  return { score, level: levelOf(score), detail: { ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round(v)])), ponderation_gravite: round(0.4 + 0.6 * s) } };
}

/** Risque d'un fournisseur : score le plus élevé de ses actualités récentes non écartées. */
export function supplierRisk(scores: number[]): { score: number | null; level: Level | null } {
  if (!scores.length) return { score: null, level: null };
  const score = Math.max(...scores);
  return { score, level: levelOf(score) };
}

/**
 * Deux indicateurs indépendants (fonctions pures, testées) :
 * A. Importance de l'événement, indépendante du client : gravité ou ampleur (50), portée (15), récence (15),
 *    fiabilité de la source (20), pondérés par la gravité (une simple mention reste faible).
 * B. Impact potentiel pour l'entreprise cliente : importance × exposition (criticité, statut, part des achats,
 *    fournisseur unique, délai) × conséquences opérationnelles possibles du domaine × confiance du rapprochement.
 * Un événement positif peut être très important sans constituer un risque : le sens est porté par le « signal ».
 */
export function importanceOf(p: { severity: number; reliability: number; ageDays: number; coverage: number }) {
  const s = p.severity / 100;
  const parts = {
    gravite: 50 * s,
    portee: 15 * Math.min(1, 0.5 + 0.25 * Math.max(0, p.coverage - 1)),
    recence: 15 * Math.max(0, 1 - Math.max(0, p.ageDays) / 30),
    fiabilite: 20 * (p.reliability / 100),
  };
  const score = Math.max(0, Math.min(100, Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * (0.4 + 0.6 * s))));
  return { score, level: levelOf(score), detail: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * 10) / 10])) };
}

export function impactOf(p: { importance: number; exposure: number; reach: number; confidence: number; matchStatus: "confirme" | "a_verifier" }) {
  const factors = { exposition: 0.3 + 0.7 * p.exposure, consequences: 0.3 + 0.7 * Math.min(1, p.reach), confiance: 0.7 + 0.3 * (p.confidence / 100) };
  let score = Math.round(p.importance * factors.exposition * factors.consequences * factors.confiance);
  if (p.matchStatus === "a_verifier") score = Math.min(score, 74);
  score = Math.max(0, Math.min(100, score));
  return { score, level: levelOf(score), detail: Object.fromEntries(Object.entries(factors).map(([k, v]) => [k, Math.round(v * 100) / 100])) };
}
