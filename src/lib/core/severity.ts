export type Severity = "info" | "important" | "critique";

const CRITICAL = [/rappel (de|du) produit/i, /danger grave/i, /risque grave/i, /interdiction immédiate/i, /retrait du marché/i];
const IMPORTANT = [/obligatoire/i, /interdit/i, /sanction/i, /abrog/i, /entr(ée|e) en (vigueur|application)/i, /à compter du/i, /amende/i, /doit|doivent/i];

/** Niveau d'attention INDICATIF, calculé sur le seul texte ajouté ou modifié. */
export function severityFromDiff(changedText: string): Severity {
  if (CRITICAL.some((r) => r.test(changedText))) return "critique";
  if (IMPORTANT.some((r) => r.test(changedText))) return "important";
  return "info";
}

export const SEVERITY_LABELS: Record<Severity, string> = {
  info: "Information",
  important: "Important",
  critique: "Critique",
};
