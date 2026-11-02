import type { Level } from "./score";
import type { RiskCategory } from "./rules";

export const LEVEL_BADGE: Record<Level, { label: string; color: "gray" | "blue" | "amber" | "red" }> = {
  faible: { label: "Faible", color: "gray" },
  modere: { label: "Modéré", color: "blue" },
  eleve: { label: "Élevé", color: "amber" },
  critique: { label: "Critique", color: "red" },
};

export const CATEGORY_LABEL: Record<RiskCategory, string> = {
  financier: "Risque financier",
  industriel: "Risque industriel",
  logistique: "Risque logistique",
  geopolitique: "Risque géopolitique",
  reglementaire: "Risque réglementaire",
  environnemental: "Risque environnemental",
  social: "Risque social",
  dependance: "Dépendance fournisseur",
  information: "Information",
};

export const IMPACT_LABEL = { aucun: "Aucun identifié", faible: "Faible", modere: "Modéré", eleve: "Élevé" } as const;

export const NEWS_STATUS = { nouveau: "Nouveau", vu: "Vu", confirme: "Confirmé", ecarte: "Écarté" } as const;

export const DOMAIN_LABEL: Record<string, string> = {
  economie_finance: "Économie et finances", strategie_gouvernance: "Stratégie et gouvernance", commercial: "Activité commerciale", clients_contrats: "Clients et contrats",
  fournisseurs_partenaires: "Fournisseurs et partenaires", industrie_production: "Industrie et production", investissements: "Investissements et développement",
  rh_social: "Ressources humaines et social", technologie_innovation: "Technologies et innovation", juridique_reglementaire: "Juridique et réglementaire",
  environnement_rse: "Environnement et RSE", geopolitique_commerce: "Géopolitique et commerce international", transport_logistique: "Transport et logistique",
  cybersecurite: "Cybersécurité et informatique", reputation: "Réputation et communication", fusions_acquisitions: "Acquisitions, fusions, restructurations", autre: "Autre",
};

export const POLARITY_BADGE: Record<string, { label: string; color: "gray" | "blue" | "amber" | "red" | "green" }> = {
  positif: { label: "Positif", color: "green" },
  neutre: { label: "Neutre", color: "gray" },
  negatif: { label: "Négatif", color: "red" },
  incertain: { label: "Incertain", color: "amber" },
};

export const SIGNAL_LABEL: Record<string, string> = { risque: "Risque", opportunite: "Opportunité", les_deux: "Risque et opportunité", neutre: "Ni risque ni opportunité identifiés", incertain: "Effet incertain" };
