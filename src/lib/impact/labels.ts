/** Statuts d'action du CDC V1.0 (module 5). */
export const ACTION_STATUS = {
  a_traiter: { label: "À traiter", color: "amber" },
  en_cours: { label: "En cours", color: "blue" },
  en_attente: { label: "En attente", color: "gray" },
  termine: { label: "Terminé", color: "green" },
  abandonne: { label: "Abandonné", color: "gray" },
} as const;
export type ActionStatus = keyof typeof ACTION_STATUS;
export const OPEN_STATUSES: ActionStatus[] = ["a_traiter", "en_cours", "en_attente"];

export const PRIORITY = {
  basse: { label: "Basse", color: "gray" },
  moyenne: { label: "Moyenne", color: "blue" },
  haute: { label: "Haute", color: "amber" },
  critique: { label: "Critique", color: "red" },
} as const;
export type Priority = keyof typeof PRIORITY;

export const ASSESSMENT_STATUS = {
  a_qualifier: { label: "À qualifier", color: "amber" },
  en_cours: { label: "Analyse en cours", color: "blue" },
  clos: { label: "Clos", color: "green" },
  sans_impact: { label: "Sans impact", color: "gray" },
} as const;

export const CONFIDENCE = {
  forte: { label: "Cité dans le texte", color: "red" },
  moyenne: { label: "Même thème", color: "amber" },
  a_verifier: { label: "Lié dans la cartographie", color: "blue" },
} as const;

/** Vrai si l'échéance est dépassée (comparaison de dates au format AAAA-MM-JJ, heure de Paris). */
export function isOverdue(due: string | null, status: string, today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })): boolean {
  return !!due && due < today && (OPEN_STATUSES as string[]).includes(status);
}
