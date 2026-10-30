/** Texte « replié » pour la comparaison : minuscules, sans accents ni ponctuation. */
export function fold(s: string): string {
  return ` ${s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

/**
 * Vrai si `term` apparaît en début de mot dans `folded` (déjà replié par `fold`) :
 * « emballage » trouve « emballages », mais « lot » ne trouve pas « pilotage ».
 */
export function hasTerm(folded: string, term: string): boolean {
  const t = fold(term).trim();
  if (t.length < 3) return false;
  // Sigles et mots courts (ADR, FDS, EPI…) : mot entier uniquement, pour que « adr » ne trouve pas « adresse ».
  if (t.length <= 4) return folded.includes(` ${t} `) || folded.includes(` ${t}s `);
  return folded.includes(` ${t}`);
}

/** Extrait court autour de la première occurrence d'un terme, pris dans le texte original. */
export function excerptAround(original: string, term: string, radius = 90): string | null {
  const lines = original.split("\n");
  // Le texte ajouté (nouvelle version) fait foi en priorité, puis le texte retiré, puis le reste.
  const ordered = [...lines.filter((l) => l.startsWith("+ ")), ...lines.filter((l) => l.startsWith("- ")), ...lines.filter((l) => !/^[+-] /.test(l))];
  const line = ordered.find((l) => hasTerm(fold(l), term));
  if (!line) return null;
  const clean = line.replace(/^[+-]\s/, "").trim();
  if (clean.length <= radius * 2) return clean;
  const idx = fold(clean).indexOf(fold(term).trim());
  const start = Math.max(0, idx - radius);
  return `${start > 0 ? "…" : ""}${clean.slice(start, start + radius * 2).trim()}…`;
}

const STOP = new Set(["les", "des", "pour", "avec", "sans", "dans", "sur", "aux", "par", "une", "the", "and", "site", "usine", "atelier", "service", "produit", "produits", "famille", "general", "generale", "divers", "autres", "france", "sas", "sarl"]);

/** Mots significatifs d'un nom d'élément (servent à le retrouver dans un texte). */
export function significantWords(name: string): string[] {
  return fold(name).trim().split(" ").filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w));
}
