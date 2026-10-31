/** Publication brute renvoyée par un connecteur, avant classification. */
export type RawEvent = {
  external_reference: string;
  title: string;
  description: string;
  published_at: string | null;
  effective_at: string | null;
  source_url: string;
  metadata: {
    act_type?: string;
    subjects?: string[];
    corrigendum?: boolean;
    [k: string]: unknown;
  };
};

export type EventCategory = "regulatory" | "geopolitical" | "economic" | "sectoral" | "commercial" | "public_alert";

export type Classification = {
  category: EventCategory;
  summary: string;
  sectors: string[];
  countries: string[];
  severity: number;
  confidence: number;
  effective_date: string | null;
  evidence: string[];
  uncertainties: string[];
  method: "ia" | "regles";
  /** Thèmes de veille (toujours déterministes, voir themes.ts). */
  themes: string[];
};

/** Un connecteur ne fait que collecter ; il ignore tout de l'analyse en aval. */
export interface RadarConnector {
  id: string;
  /** false si des identifiants manquent : la source est alors affichée « non connectée ». */
  configured(): boolean;
  fetchSince(since: Date, until?: Date): Promise<RawEvent[]>;
}

export class ConnectorNotConfigured extends Error {}

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  regulatory: "Réglementaire",
  geopolitical: "Géopolitique",
  economic: "Économique",
  sectoral: "Sectoriel",
  commercial: "Commercial",
  public_alert: "Alerte publique",
};
