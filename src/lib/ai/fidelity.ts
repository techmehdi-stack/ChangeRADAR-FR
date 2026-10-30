export const NOT_SPECIFIED = "non précisé dans le document consulté";

const MONTHS = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const DATE_PATTERNS = [
  new RegExp(`\\b(1er|\\d{1,2})\\s+(${MONTHS})\\s+\\d{4}\\b`, "gi"),
  new RegExp(`\\b(${MONTHS})\\s+\\d{4}\\b`, "gi"),
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g,
  /\b\d{4}-\d{2}-\d{2}\b/g,
];
const AMOUNT_PATTERN = /\b\d[\d\s.,]*\s?(€|euros?|%)/gi;

function canon(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

/** Dates et montants cités dans un texte. */
export function extractFacts(text: string): string[] {
  const found = new Set<string>();
  for (const re of [...DATE_PATTERNS, AMOUNT_PATTERN]) {
    for (const m of text.matchAll(re)) found.add(m[0].trim());
  }
  // « mars 2027 » est déjà couvert par « 1er mars 2027 » : on ne garde que les faits les plus complets.
  const all = [...found];
  return all.filter((f) => !all.some((g) => g !== f && g.includes(f)));
}

/** Faits (dates, montants) présents dans `generated` mais absents du texte source. */
export function unsupportedFacts(generated: string, source: string): string[] {
  const src = canon(source);
  return extractFacts(generated).filter((f) => !src.includes(canon(f)));
}

/**
 * Remplace toute phrase contenant une date ou un montant absent de la source par la
 * mention « non précisé dans le document consulté ». Dernier rempart contre les inventions.
 */
export function enforceFidelity(value: string, source: string): { text: string; removed: string[] } {
  const removed = unsupportedFacts(value, source);
  if (removed.length === 0) return { text: value, removed };
  const sentences = value.split(/(?<=[.!?;])\s+/);
  const kept = sentences.filter((s) => unsupportedFacts(s, source).length === 0);
  return { text: kept.length ? kept.join(" ") : NOT_SPECIFIED, removed };
}
