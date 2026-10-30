import type { Severity } from "@/lib/core/severity";

/** État d'une entreprise à un instant donné, construit à partir de l'API Recherche d'entreprises (Sirene + RNE). */
export type CompanySnapshot = {
  siren: string;
  name: string;
  /** A = active, C = cessée (Sirene). */
  etat: "A" | "C";
  date_creation: string | null;
  date_fermeture: string | null;
  categorie: string | null;
  naf: string | null;
  tranche_effectif: string | null;
  siege: { siret: string | null; adresse: string | null; commune: string | null };
  dirigeants: string[];
  /** Comptes publiés : { "2024": { ca, resultat_net } }. Vide si comptes confidentiels ou non déposés. */
  finances: Record<string, { ca: number | null; resultat_net: number | null }>;
  /** Dernier dépôt des comptes annoncé au BODACC. */
  dernier_depot: { date_cloture: string; date_parution: string } | null;
  fetched_at: string;
};

/** Annonce BODACC (champs utiles), telle que renvoyée par l'API open data de la DILA. */
export type BodaccRecord = {
  id: string;
  dateparution: string;
  familleavis: string | null;
  familleavis_lib: string | null;
  typeavis_lib?: string | null;
  tribunal?: string | null;
  jugement?: string | null;
  depot?: string | null;
  modificationsgenerales?: string | null;
  acte?: string | null;
  url_complete?: string | null;
};

export type SupplierEventInput = {
  source: "bodacc" | "sirene";
  source_ref: string;
  kind: string;
  severity: Severity;
  title: string;
  detail: string | null;
  event_date: string | null;
  url: string | null;
  raw: Record<string, unknown>;
};

export type VigilanceLevel = "aucun" | "surveiller" | "alerte";
export type Vigilance = { level: VigilanceLevel; reasons: string[] };

export type CompanySearchResult = {
  siren: string;
  name: string;
  etat: "A" | "C";
  commune: string | null;
  categorie: string | null;
  naf: string | null;
};
