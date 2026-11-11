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

/**
 * Titre d'une page de prix, sans coupure : le format le plus complet qui tient dans la limite. Le lieu est gardé
 * (« Blé tendre meunier, Rouen ») pour que deux places de cotation n'aient pas le même titre.
 */
export function priceTitle(label: string): string {
  const forms = (name: string) => [`Prix ${name} : évolution et indice officiel`, `Prix ${name} : indice et évolution`, `Prix ${name} : évolution`, `Prix ${name}`];
  // Nom complet d'abord (garde le lieu), puis nom court si le nom complet ne tient pas.
  const options = [...forms(label.split(" (")[0].trim()), ...forms(shortMaterial(label))];
  const fit = options.find((t) => t.length <= PAGE_TITLE_MAX);
  if (fit) return fit;
  // Dernier recours : couper entre deux mots, sans « … » ni petit mot de liaison en fin de titre.
  const words: string[] = [];
  for (const w of `Prix ${shortMaterial(label)}`.split(" ")) {
    if ([...words, w].join(" ").length > PAGE_TITLE_MAX) break;
    words.push(w);
  }
  while (words.length > 2 && /^(et|ou|en|de|du|des|à|au|aux|la|le|les|d'|l')$/i.test(words.at(-1)!)) words.pop();
  return words.join(" ");
}
