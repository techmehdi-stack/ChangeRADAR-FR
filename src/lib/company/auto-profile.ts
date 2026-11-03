import { isValidSiren } from "@/lib/suppliers/sources";

/**
 * Profil automatique d'une entreprise à partir de données publiques (vérifié sur l'API réelle le 31/10/2026) :
 * - API Recherche d'entreprises (DINUM, sans clé) : activité (NAF), tranche d'effectif, forme juridique,
 *   convention(s) collective(s) déclarée(s) (IDCC), index égalité et bilan GES publiés ;
 * - Géorisques (BRGM, sans clé) : installations classées, interrogées par établissement (SIRET).
 * Chaque valeur garde sa source ; une valeur déduite (secteur, régime fiscal) est marquée « à confirmer ».
 */
const RECHERCHE_URL = "https://recherche-entreprises.api.gouv.fr/search";
const GEORISQUES_URL = "https://georisques.gouv.fr/api/v1/installations_classees";
const TIMEOUT_MS = 15_000;

export type FieldSource = { source: string; certainty: "officielle" | "deduite" | "declaree" };
export type CompanyCandidate = { siren: string; name: string; commune: string | null; naf: string | null; employees: string | null; active: boolean };
export type Establishment = { siret: string; commune: string | null; siege: boolean };
export type AutoProfile = {
  siren: string;
  name: string;
  naf: string | null;
  industry: string | null;
  employee_count: string | null;
  idcc: number[];
  tax_regime: "is" | "ir" | null;
  icpe: boolean;
  icpe_sites: Array<{ siret: string; commune: string | null; regime: string; seveso: string | null }>;
  transport_activity: "aucune" | "compte_propre" | "compte_autrui";
  egapro: boolean;
  bilan_ges: boolean;
  siege: { commune: string | null; adresse: string | null } | null;
  establishments_checked: number;
  /** Entreprise en activité d'après l'annuaire (une adresse personnelle n'ouvre un espace que pour une entreprise active). */
  active: boolean;
  sources: Record<string, FieldSource>;
  fetched_at: string;
};

type ApiEtab = { siret?: string; libelle_commune?: string | null; adresse?: string | null; est_siege?: boolean; etat_administratif?: string; liste_idcc?: string[] | null };
export type ApiCompany = {
  siren: string;
  nom_complet: string;
  etat_administratif?: string;
  activite_principale?: string | null;
  tranche_effectif_salarie?: string | null;
  nature_juridique?: string | null;
  siege?: ApiEtab;
  matching_etablissements?: ApiEtab[];
  complements?: { liste_idcc?: string[] | null; egapro_renseignee?: boolean; bilan_ges_renseigne?: boolean } | null;
};
type GeoInstallation = { siret?: string; commune?: string | null; regime?: string | null; statutSeveso?: string | null };

/** Tranche d'effectif INSEE → tranche ChangeRadar. « NN » (non employeur), « 00 » ou absente → inconnue. */
export function employeeRangeFromInsee(code: string | null | undefined): string | null {
  const map: Record<string, string> = {
    "01": "1-9", "02": "1-9", "03": "1-9", "11": "10-49", "12": "10-49", "21": "50-249", "22": "50-249", "31": "50-249",
    "32": "250-999", "41": "250-999", "42": "1000-4999", "51": "1000-4999", "52": "5000+", "53": "5000+",
  };
  return map[code ?? ""] ?? null;
}

/** Code NAF (« 22.29A ») → secteur ChangeRadar ; null hors des secteurs suivis (à choisir par l'utilisateur). */
export function sectorFromNaf(naf: string | null | undefined): string | null {
  const m = /^(\d{2})\.(\d)/.exec(naf ?? "");
  if (!m) return null;
  const div = Number(m[1]);
  if (div === 30) return m[2] === "3" || m[2] === "4" ? "Aéronautique et défense" : "Autre industrie";
  // Édition (58) : logiciels (58.2) au numérique, livres et presse aux médias.
  if (div === 58) return m[2] === "2" ? "Numérique et télécoms" : "Communication et médias";
  const ranges: Array<[number, number, string]> = [
    [1, 3, "Agriculture et pêche"], [5, 9, "Autre industrie"],
    [10, 12, "Agroalimentaire"], [13, 15, "Textile"], [16, 16, "Matériaux et construction"], [17, 18, "Autre industrie"], [19, 19, "Énergie"],
    [20, 20, "Chimie et plasturgie"], [21, 21, "Pharmacie et santé"], [22, 22, "Chimie et plasturgie"], [23, 23, "Matériaux et construction"],
    [24, 25, "Métallurgie et mécanique"], [26, 27, "Électronique et électrique"], [28, 28, "Équipements industriels"], [29, 29, "Automobile"],
    [31, 32, "Autre industrie"], [33, 33, "Équipements industriels"], [35, 35, "Énergie"], [36, 39, "Environnement, eau et déchets"],
    [41, 43, "Matériaux et construction"], [45, 45, "Automobile"], [46, 47, "Commerce et distribution"], [49, 53, "Logistique et transport"],
    [55, 56, "Hôtellerie, restauration et tourisme"], [59, 60, "Communication et médias"], [61, 63, "Numérique et télécoms"], [64, 66, "Finance et assurance"],
    [68, 68, "Immobilier"], [69, 72, "Conseil et services aux entreprises"], [73, 73, "Communication et médias"], [74, 74, "Conseil et services aux entreprises"],
    [75, 75, "Santé et action sociale"], [77, 78, "Conseil et services aux entreprises"], [79, 79, "Hôtellerie, restauration et tourisme"], [80, 82, "Conseil et services aux entreprises"],
    [85, 85, "Éducation et formation"], [86, 88, "Santé et action sociale"], [90, 93, "Culture, sport et loisirs"], [95, 96, "Services et artisanat de proximité"],
  ];
  return ranges.find(([a, b]) => div >= a && div <= b)?.[2] ?? null;
}

/**
 * Forme juridique (catégorie INSEE) → régime d'imposition le plus probable. SA, SAS, SASU, SARL : impôt sur les sociétés ;
 * entrepreneur individuel : impôt sur le revenu. EURL (5498) et sociétés civiles : option possible, donc inconnu.
 */
export function taxRegimeFromLegalForm(code: string | null | undefined): "is" | "ir" | null {
  const c = code ?? "";
  if (c === "1000") return "ir";
  if (c === "5498") return null;
  return /^5[4-7]\d\d$/.test(c) ? "is" : null;
}

/** Transport de marchandises pour compte d'autrui : NAF 49.41 (fret routier), 49.42 (déménagement), 52.29 (affrètement). */
export function transportFromNaf(naf: string | null | undefined): "aucune" | "compte_autrui" {
  return /^(49\.4[12]|52\.29)/.test(naf ?? "") ? "compte_autrui" : "aucune";
}

export const parseIdccList = (list: string[] | null | undefined) =>
  [...new Set((list ?? []).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0 && n < 10000))];

/** Assemble le profil (fonction pure, testée) à partir de la fiche entreprise et des installations classées trouvées. */
export function buildAutoProfile(c: ApiCompany, installations: GeoInstallation[], checked: number, now = new Date()): AutoProfile {
  const annuaire = "Annuaire des entreprises (Sirene)";
  const idcc = parseIdccList([...(c.complements?.liste_idcc ?? []), ...(c.siege?.liste_idcc ?? [])]);
  const icpe_sites = installations
    .filter((i) => i.regime && !/non icpe/i.test(i.regime))
    .map((i) => ({ siret: i.siret ?? "", commune: i.commune ?? null, regime: i.regime!, seveso: i.statutSeveso && !/non seveso/i.test(i.statutSeveso) ? i.statutSeveso : null }));
  const industry = sectorFromNaf(c.activite_principale);
  const tax = taxRegimeFromLegalForm(c.nature_juridique);
  const transport = transportFromNaf(c.activite_principale);
  const sources: Record<string, FieldSource> = {
    employee_count: { source: annuaire, certainty: "officielle" },
    egapro: { source: "Annuaire des entreprises (Index égalité)", certainty: "officielle" },
    bilan_ges: { source: "Annuaire des entreprises (bilans GES)", certainty: "officielle" },
  };
  // Sans aucun établissement vérifié, l'absence d'installation classée n'est pas établie : pas de source affichée.
  if (checked > 0 || installations.length) sources.icpe = { source: `Géorisques (${checked} établissement${checked > 1 ? "s" : ""} vérifié${checked > 1 ? "s" : ""})`, certainty: "officielle" };
  if (industry) sources.industry = { source: `Code d'activité ${c.activite_principale} (Sirene)`, certainty: "deduite" };
  if (idcc.length) sources.idcc = { source: "Déclarations sociales (Annuaire des entreprises)", certainty: "officielle" };
  if (tax) sources.tax_regime = { source: "Forme juridique (Sirene)", certainty: "deduite" };
  if (transport !== "aucune") sources.transport_activity = { source: `Code d'activité ${c.activite_principale} (Sirene)`, certainty: "deduite" };
  return {
    siren: c.siren,
    name: displayName(c.nom_complet),
    naf: c.activite_principale ?? null,
    industry,
    employee_count: employeeRangeFromInsee(c.tranche_effectif_salarie),
    idcc,
    tax_regime: tax,
    icpe: icpe_sites.length > 0,
    icpe_sites,
    transport_activity: transport,
    egapro: !!c.complements?.egapro_renseignee,
    bilan_ges: !!c.complements?.bilan_ges_renseigne,
    siege: c.siege ? { commune: c.siege.libelle_commune ?? null, adresse: c.siege.adresse ?? null } : null,
    establishments_checked: checked,
    active: c.etat_administratif !== "C",
    sources,
    fetched_at: now.toISOString(),
  };
}

export type ProfileFields = { industry: string | null; employee_count: string | null; idcc: number[]; tax_regime: "is" | "ir" | null; icpe: boolean; transport_activity: string };

/** Provenance finale : la source publique si la valeur retenue est celle trouvée, sinon « déclaré par l'entreprise ». */
export function finalSources(auto: AutoProfile, chosen: ProfileFields & { hazardous_substances: boolean }): Record<string, FieldSource> {
  const declared: FieldSource = { source: "Déclaré par l'entreprise", certainty: "declaree" };
  const same: Record<keyof ProfileFields, boolean> = {
    industry: chosen.industry === auto.industry,
    employee_count: chosen.employee_count === auto.employee_count,
    idcc: [...chosen.idcc].sort().join(",") === [...auto.idcc].sort().join(","),
    tax_regime: chosen.tax_regime === auto.tax_regime,
    icpe: chosen.icpe === auto.icpe,
    transport_activity: chosen.transport_activity === auto.transport_activity,
  };
  const out: Record<string, FieldSource> = { egapro: auto.sources.egapro, bilan_ges: auto.sources.bilan_ges };
  for (const k of Object.keys(same) as Array<keyof ProfileFields>) {
    const empty = chosen[k] == null || (Array.isArray(chosen[k]) && !(chosen[k] as number[]).length) || chosen[k] === "aucune" || chosen[k] === false;
    if (same[k] && auto.sources[k]) out[k] = auto.sources[k];
    else if (!same[k] && !empty) out[k] = declared;
  }
  if (chosen.hazardous_substances) out.hazardous_substances = declared;
  return out;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (res.status === 429) throw new Error("L'annuaire public est momentanément saturé : réessayez dans une minute.");
  if (!res.ok) throw new Error(`Source publique indisponible (HTTP ${res.status}).`);
  return res.json();
}

/**
 * Nom affiché : l'annuaire ajoute le sigle entre parenthèses même quand il répète le nom (constaté le 01/11/2026 :
 * « GENERAL METAL EDITION (GENERAL METAL EDITION) ») ; la répétition est retirée, un vrai sigle est conservé.
 */
export function displayName(nomComplet: string): string {
  const m = /^(.+?)\s*\(([^()]+)\)$/.exec(nomComplet.trim());
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  return m && norm(m[1]) === norm(m[2]) ? m[1].trim() : nomComplet.trim();
}

/** Recherche par nom ou SIREN ; les homonymes sont tous proposés, l'utilisateur choisit. */
export async function searchCandidates(query: string): Promise<CompanyCandidate[]> {
  const q = query.trim().replace(/\s+/g, " ");
  if (q.length < 2) return [];
  const data = (await getJson(`${RECHERCHE_URL}?q=${encodeURIComponent(q)}&per_page=8&page=1`)) as { results?: ApiCompany[] };
  return (data.results ?? []).map((c) => ({
    siren: c.siren,
    name: displayName(c.nom_complet),
    commune: c.siege?.libelle_commune ?? null,
    naf: c.activite_principale ?? null,
    employees: employeeRangeFromInsee(c.tranche_effectif_salarie),
    active: c.etat_administratif !== "C",
  }));
}

/** Fiche complète : entreprise, puis installations classées du siège et des établissements trouvés (8 au plus). */
export async function fetchAutoProfile(siren: string, name?: string): Promise<AutoProfile> {
  if (!isValidSiren(siren)) throw new Error("Numéro SIREN invalide.");
  const bySiren = (await getJson(`${RECHERCHE_URL}?q=${siren}&per_page=5`)) as { results?: ApiCompany[] };
  const company = bySiren.results?.find((r) => r.siren === siren);
  if (!company) throw new Error(`Aucune entreprise trouvée pour le SIREN ${siren}.`);
  // Les établissements ne sont renvoyés que pour une recherche par nom : on la refait pour les connaître.
  let etabs: ApiEtab[] = company.siege?.siret ? [company.siege] : [];
  try {
    const byName = (await getJson(`${RECHERCHE_URL}?q=${encodeURIComponent(name ?? company.nom_complet)}&per_page=5&limite_matching_etablissements=10`)) as { results?: ApiCompany[] };
    const same = byName.results?.find((r) => r.siren === siren);
    etabs = [...etabs, ...(same?.matching_etablissements ?? [])];
  } catch {
    // Le siège suffit : les autres sites pourront être ajoutés à la main.
  }
  const sirets = [...new Set(etabs.filter((e) => e.siret && e.etat_administratif !== "F").map((e) => e.siret!))].slice(0, 8);
  const installations: GeoInstallation[] = [];
  let checked = 0;
  for (const siret of sirets) {
    try {
      const g = (await getJson(`${GEORISQUES_URL}?siret=${siret}&page_size=5`)) as { data?: GeoInstallation[] };
      installations.push(...(g.data ?? []).filter((i) => i.siret === siret));
      checked += 1;
    } catch {
      // Géorisques indisponible pour ce site : il n'est pas compté comme vérifié (aucune valeur inventée).
    }
  }
  return buildAutoProfile(company, installations, checked);
}
