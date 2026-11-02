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
