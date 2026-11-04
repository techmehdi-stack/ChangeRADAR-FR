import type { Alert } from "./engine";

/** Fonctions pures autour de l'explication par IA (testées sans appel au modèle). */
type BriefText = { synthese: string; pourquoi_maintenant: string; options: Array<{ action: string; avantage: string; limite: string }>; a_verifier: string[] };

/** Ce qui rend l'explication caduque : niveau, faits et action, sans la date du calcul. */
export const hashAlert = (a: Alert, sha: (s: string) => string) => sha(JSON.stringify([a.level, a.facts, a.action, a.caveats]));

const numbers = (s: string) => (s.replace(/(\d)[\s  ](?=\d{3}\b)/g, "$1").match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));

/** Vrai si chaque chiffre de l'explication figure dans les faits : l'IA n'a inventé ni prix, ni délai, ni date. */
export function onlyKnownNumbers(b: BriefText, a: Alert): boolean {
  const known = new Set(numbers([a.title, a.subject, ...a.facts, a.action, ...a.caveats].join(" ")));
  const text = [b.synthese, b.pourquoi_maintenant, ...b.options.flatMap((o) => [o.action, o.avantage, o.limite]), ...b.a_verifier].join(" ");
  return numbers(text).every((n) => known.has(n));
}
