import type { OrgProfile } from "./profile";

export type MatchLevel = "exacte" | "forte" | "potentielle" | "non_etablie";
export type EntityType = "supplier" | "product" | "site" | "stock" | "category" | "node" | "profil";
export type Dimension = "reglementaire" | "fournisseurs" | "operationnel" | "approvisionnement" | "stocks" | "financier" | "geographique";
export type Level = "faible" | "modere" | "eleve" | "critique";

export type EventInput = {
  id: string;
  title: string;
  summary: string | null;
  description: string | null;
  category: string;
  sectors: string[];
  countries: string[];
  severity: number;
  confidence: number;
  published_at: string | null;
  effective_at: string | null;
  subjects: string[];
  source_id: string;
  /** Thèmes de veille de la publication (voir radar/themes.ts). */
  themes?: string[];
};

export type OrgContext = {
  industry: string | null;
  country: string;
  sites: Array<{ id: string; name: string; country: string; city: string | null }>;
  suppliers: Array<{
    id: string; name: string; country: string; purchase_category: string | null; annual_purchase_amount: number | null;
    criticality: string; strategic_status: string; lead_time_days: number | null; siren: string | null;
  }>;
  products: Array<{
    id: string; reference: string; name: string; category: string | null; country_of_origin: string | null; criticality: string;
    primary_supplier_id: string | null; secondary_supplier_id: string | null;
  }>;
  stocks: Array<{ product_id: string; site_id: string | null; available_quantity: number; safety_stock: number | null; average_consumption: number | null; lead_time_days: number | null }>;
  /** Éléments de la cartographie (processus, flux… non couverts par les tables ci-dessus). */
  nodes: Array<{ id: string; type: string; name: string; keywords: string[]; themes: string[] }>;
  /** Profil de veille (thèmes suivis, effectif, convention collective, ICPE, transport…). */
  profile?: OrgProfile;
};

export type MatchedEntity = {
  entity_type: EntityType;
  entity_id: string;
  entity_label: string;
  match_method: string;
  match_confidence: MatchLevel;
  justification: string;
  impact_dimensions: Dimension[];
  /** Poids métier (criticité, statut stratégique), utilisé pour l'exposition. */
  weight: number;
};

export type Criterion = { key: string; label: string; value: number; weight: number; contribution: number; justification: string };

export type Analysis = {
  status: "automatique" | "insuffisante";
  score: number | null;
  level: Level | null;
  severity_score: number | null;
  exposure_score: number | null;
  urgency_score: number | null;
  operational_impact_score: number | null;
  confidence_score: number | null;
  match_level: MatchLevel;
  entities: MatchedEntity[];
  criteria: Criterion[];
  explanation: string;
  uncertainties: string[];
  recommendations: Array<{ title: string; description: string; priority: "basse" | "moyenne" | "haute" | "critique"; rationale: string }>;
  data_used: Record<string, number>;
};
