import type { BodaccRecord, CompanySearchResult, CompanySnapshot } from "./types";

/**
 * Sources publiques utilisées (réutilisation autorisée, à revérifier avant mise en production) :
 * - API Recherche d'entreprises (DINUM) : https://recherche-entreprises.api.gouv.fr — sans clé, débit limité.
 * - BODACC open data (DILA, Licence Ouverte) : https://bodacc-datadila.opendatasoft.com
 */
const RECHERCHE_URL = "https://recherche-entreprises.api.gouv.fr/search";
const BODACC_URL = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records";
const TIMEOUT_MS = 20_000;

export class SourceError extends Error {}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (res.status === 429) throw new SourceError("Limite de requêtes de la source publique atteinte, nouvel essai plus tard.");
  if (!res.ok) throw new SourceError(`La source publique a répondu avec le code HTTP ${res.status}.`);
  return res.json();
}

export function isValidSiren(s: string): boolean {
  if (!/^\d{9}$/.test(s)) return false;
  // Clé de Luhn ; La Poste (356000000) fait exception historique.
  if (s === "356000000") return true;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let d = Number(s[8 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

type ApiDirigeant = { nom?: string; prenoms?: string; denomination?: string; qualite?: string };
type ApiCompany = {
  siren: string;
  nom_complet: string;
  etat_administratif: "A" | "C";
  date_creation?: string | null;
  date_fermeture?: string | null;
  categorie_entreprise?: string | null;
  activite_principale?: string | null;
  tranche_effectif_salarie?: string | null;
  siege?: { siret?: string; adresse?: string; libelle_commune?: string };
  dirigeants?: ApiDirigeant[];
  finances?: Record<string, { ca?: number | null; resultat_net?: number | null }> | null;
};

function dirigeantLabel(d: ApiDirigeant): string {
  const who = d.denomination ?? [d.prenoms, d.nom].filter(Boolean).join(" ");
  return `${who}${d.qualite ? ` (${d.qualite})` : ""}`.trim();
}

export function toSnapshot(c: ApiCompany, dernierDepot: CompanySnapshot["dernier_depot"]): CompanySnapshot {
  return {
    siren: c.siren,
    name: c.nom_complet,
    etat: c.etat_administratif === "C" ? "C" : "A",
    date_creation: c.date_creation ?? null,
    date_fermeture: c.date_fermeture ?? null,
    categorie: c.categorie_entreprise ?? null,
    naf: c.activite_principale ?? null,
    tranche_effectif: c.tranche_effectif_salarie ?? null,
    siege: { siret: c.siege?.siret ?? null, adresse: c.siege?.adresse ?? null, commune: c.siege?.libelle_commune ?? null },
    dirigeants: (c.dirigeants ?? []).map(dirigeantLabel).filter(Boolean).sort(),
    finances: Object.fromEntries(
      Object.entries(c.finances ?? {}).map(([y, f]) => [y, { ca: f?.ca ?? null, resultat_net: f?.resultat_net ?? null }]),
    ),
    dernier_depot: dernierDepot,
    fetched_at: new Date().toISOString(),
  };
}

export async function searchCompanies(query: string): Promise<CompanySearchResult[]> {
  const q = query.trim().replace(/\s+/g, " ");
  if (q.length < 2) return [];
  const data = (await getJson(`${RECHERCHE_URL}?q=${encodeURIComponent(q)}&per_page=10&page=1`)) as { results?: ApiCompany[] };
  return (data.results ?? []).map((c) => ({
    siren: c.siren,
    name: c.nom_complet,
    etat: c.etat_administratif === "C" ? "C" : "A",
    commune: c.siege?.libelle_commune ?? null,
    categorie: c.categorie_entreprise ?? null,
    naf: c.activite_principale ?? null,
  }));
}

export async function fetchCompany(siren: string): Promise<ApiCompany> {
  const data = (await getJson(`${RECHERCHE_URL}?q=${siren}&per_page=5`)) as { results?: ApiCompany[] };
  const company = data.results?.find((r) => r.siren === siren);
  if (!company) throw new SourceError(`Aucune entreprise trouvée pour le SIREN ${siren}.`);
  return company;
}

export async function fetchBodacc(siren: string, limit = 100): Promise<BodaccRecord[]> {
  const where = encodeURIComponent(`registre="${siren}"`);
  const select = "id,dateparution,familleavis,familleavis_lib,typeavis_lib,tribunal,jugement,depot,modificationsgenerales,acte,url_complete";
  const data = (await getJson(`${BODACC_URL}?where=${where}&order_by=dateparution%20desc&limit=${limit}&select=${select}`)) as {
    results?: BodaccRecord[];
  };
  return data.results ?? [];
}

export type SupplierSources = {
  company(siren: string): Promise<ApiCompany>;
  bodacc(siren: string): Promise<BodaccRecord[]>;
};

export const publicSources: SupplierSources = { company: fetchCompany, bodacc: fetchBodacc };

export type { ApiCompany };
