import { fold } from "@/lib/impact/text";

/**
 * Regroupement des articles qui racontent la même histoire (fonction pure, testée) : même fournisseur, même type
 * d'événement, même jour de publication. Constaté le 03/11/2026 : un vol de batteries chez Stellantis repris par
 * trois médias occupait trois lignes sur dix. Les simples mentions ne sont pas regroupées (sujets souvent différents).
 * L'ordre d'entrée (importance décroissante) est conservé ; chaque groupe garde son article le plus important.
 */
export function groupSameStory<T extends { id: string; supplier_id: string; event_type: string; published_at: string | null }>(items: T[]): Array<T & { others: number; ids: string[] }> {
  const out: Array<T & { others: number; ids: string[] }> = [];
  const byKey = new Map<string, T & { others: number; ids: string[] }>();
  for (const it of items) {
    if (it.event_type === "mention" || !it.published_at) {
      out.push({ ...it, others: 0, ids: [it.id] });
      continue;
    }
    const key = `${it.supplier_id}|${it.event_type}|${it.published_at.slice(0, 10)}`;
    const first = byKey.get(key);
    if (first) {
      first.others += 1;
      first.ids.push(it.id);
      continue;
    }
    const g = { ...it, others: 0, ids: [it.id] };
    byKey.set(key, g);
    out.push(g);
  }
  return out;
}

/** Titre sans le nom du fournisseur en tête (« Stellantis : des usines… » affiché après le nom « Stellantis »). */
export function withoutLeadingName(title: string, name: string): string {
  const n = fold(name).trim();
  if (!n) return title;
  const words = title.trim().split(/\s+/);
  const count = n.split(" ").length;
  if (fold(words.slice(0, count).join(" ")).trim() !== n) return title;
  const rest = words.slice(count).join(" ").replace(/^[\s:,–—-]+/, "");
  return rest.length >= 10 ? rest.charAt(0).toUpperCase() + rest.slice(1) : title;
}

/** Numéros de page affichés (fonction pure, testée) : la première, la dernière et deux de part et d'autre de la page courante. */
export function pageNumbers(current: number, total: number): Array<number | "…"> {
  const keep = new Set([1, total, current - 2, current - 1, current, current + 1, current + 2].filter((n) => n >= 1 && n <= total));
  const sorted = [...keep].sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i && n - sorted[i - 1] > 1 ? ["…" as const, n] : [n]));
}

