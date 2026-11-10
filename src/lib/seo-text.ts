/**
 * Longueurs lues par Google (fonctions pures, testées) : au-delà, le titre et la description sont coupés dans les résultats.
 * Le gabarit ajoute « · ShiftScope » (13 caractères) aux titres des pages.
 */
export const TITLE_MAX = 60;
export const PAGE_TITLE_MAX = TITLE_MAX - " · ShiftScope".length;
export const DESCRIPTION_MAX = 155;

/** Texte réduit à `max` caractères, coupé entre deux mots, avec « … » s'il a fallu couper. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:·—-]+$/, "")}…`;
}

/** Nom court d'une matière pour les titres : « Cuivre (cours LME, € par tonne) » → « Cuivre ». */
export const shortMaterial = (label: string) => label.split(" (")[0].split(",")[0].trim();
