import type { CompanySearchResult } from "./types";

const SIZE: Record<string, number> = { GE: 0, ETI: 1, PME: 2 };

/**
 * Entités de l'annuaire dans l'ordre le plus utile (fonction pure, testée) : sociétés actives d'abord, puis les plus
 * grandes (grande entreprise, ETI, PME, taille inconnue), l'ordre de pertinence de l'annuaire départageant le reste.
 * Une recherche « ExxonMobil » renvoie une dizaine de SIREN : la tête de groupe ou la filiale principale remonte ainsi.
 */
export function rankCompanies(results: CompanySearchResult[]): CompanySearchResult[] {
  return results
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (a.r.etat === "C" ? 1 : 0) - (b.r.etat === "C" ? 1 : 0) || (SIZE[a.r.categorie ?? ""] ?? 3) - (SIZE[b.r.categorie ?? ""] ?? 3) || a.i - b.i)
    .map((x) => x.r);
}
