import { fold } from "@/lib/impact/text";
import { searchName } from "@/lib/watch/signals";
import { isAmbiguous } from "./match";

/**
 * Moteur de recherche d'actualité par nom de fournisseur (fonctions pures, testées) :
 * - noms à chercher : raison sociale, marques et filiales, groupe ; mutualisés entre clients (un nom = une recherche) ;
 *   les noms trop courants (« Orange ») ne sont pas cherchés seuls : trop de bruit, leur rapprochement exige un contexte ;
 * - fréquence selon l'importance : stratégique ou criticité haute chaque jour, important ou moyenne chaque semaine,
 *   les autres chaque mois ;
 * - requêtes GROUPÉES (plusieurs noms par requête, sous la longueur maximale du fournisseur d'actualité), jamais une
 *   requête par fournisseur et par cycle.
 */

export type SearchSupplier = { name: string; aliases: string[]; group_name: string | null; criticality: string; strategic_status: string };
export type SearchEntity = { key: string; name: string; intervalDays: number };

export function intervalOf(s: Pick<SearchSupplier, "criticality" | "strategic_status">): number {
  if (s.strategic_status === "strategique" || s.criticality === "haute") return 1;
  if (s.strategic_status === "important" || s.criticality === "moyenne") return 7;
  return 30;
}

/** Noms distincts à chercher, avec la fréquence la plus exigeante parmi les fournisseurs qui les portent. */
export function searchEntities(suppliers: SearchSupplier[]): SearchEntity[] {
  const byKey = new Map<string, SearchEntity>();
  for (const s of suppliers) {
    const every = intervalOf(s);
    for (const raw of [s.name, ...s.aliases, ...(s.group_name ? [s.group_name] : [])]) {
      const key = searchName(raw);
      if (!key || isAmbiguous(key)) continue;
      // Forme cherchée : les mots du nom normalisé (sans forme juridique), dans leur graphie d'origine.
      const words = new Set(key.split(" "));
      // Mot composé (« Saint-Gobain ») : conservé si tous ses morceaux font partie du nom (constaté le 02/11/2026 :
      // « Compagnie de Saint-Gobain » était cherché comme « Compagnie de »).
      const display = raw.replace(/\([^)]*\)/g, " ").split(/\s+/).filter((w) => {
        const parts = fold(w).trim().split(" ").filter(Boolean);
        return parts.length > 0 && parts.every((p) => words.has(p));
      }).join(" ");
      const prev = byKey.get(key);
      if (!prev || every < prev.intervalDays) byKey.set(key, { key, name: display || key, intervalDays: Math.min(every, prev?.intervalDays ?? every) });
    }
  }
  return [...byKey.values()];
}

/** Noms à chercher maintenant : jamais cherchés d'abord, puis les plus en retard sur leur fréquence. */
/**
 * Noms confiés à GDELT, en complément de NewsData.io (fonction pure, testée) — « bouche-trou » :
 * - juste après un ajout : tous les noms, car GDELT remonte l'historique (30 jours) que l'offre gratuite de NewsData.io
 *   (48 heures) ne donne pas ;
 * - la nuit : les noms que NewsData.io n'a pas pu chercher (quota, erreur) et ceux pour lesquels il n'a rien trouvé.
 * Sans doublon, dans l'ordre des noms dus (les plus importants d'abord).
 */
export function complementNames(due: SearchEntity[], pending: SearchEntity[], emptyKeys: Set<string>, immediate: boolean): SearchEntity[] {
  const keep = new Set(immediate ? due.map((e) => e.key) : [...pending.map((e) => e.key), ...emptyKeys]);
  return due.filter((e) => keep.has(e.key));
}

/**
 * Noms d'une requête groupée qu'aucun titre trouvé ne cite (fonction pure, testée) : une requête « A OR B » peut
 * ramener 10 articles sur A et aucun sur B ; B reste alors à compléter par GDELT.
 */
export function namesWithoutHits(keys: string[], titles: string[]): string[] {
  const folded = titles.map((t) => ` ${fold(t)} `);
  return keys.filter((k) => !folded.some((t) => t.includes(` ${k} `)));
}

/** Profondeur de recherche GDELT : 30 jours juste après un ajout (historique), 7 jours la nuit. */
export const gdeltDays = (immediate: boolean) => (immediate ? 30 : 7);

export function dueEntities(entities: SearchEntity[], last: Map<string, string>, now = new Date()): SearchEntity[] {
  const lateness = (e: SearchEntity) => {
    const at = last.get(e.key);
    if (!at) return Number.POSITIVE_INFINITY;
    return (now.getTime() - new Date(at).getTime()) / 86_400_000 - e.intervalDays;
  };
  return entities.filter((e) => lateness(e) >= 0).sort((a, b) => lateness(b) - lateness(a) || a.intervalDays - b.intervalDays);
}

const quote = (n: string) => `"${n.replace(/"/g, "")}"`;

/** Regroupe des noms en requêtes « "A" OR "B" … » sous `maxChars`, `maxNames` noms au plus par requête. */
export function groupNames(names: string[], maxChars: number, maxNames: number): string[][] {
  const groups: string[][] = [];
  let cur: string[] = [];
  const len = (g: string[]) => g.map(quote).join(" OR ").length;
  for (const n of names) {
    if (quote(n).length > maxChars) continue;
    if (cur.length && (cur.length >= maxNames || len([...cur, n]) > maxChars)) {
      groups.push(cur);
      cur = [];
    }
    cur.push(n);
  }
  if (cur.length) groups.push(cur);
  return groups;
}

export type FoundArticle = { title: string; url: string; published_at: string; domain: string | null; language: string | null };

type GdeltArticle = { url?: string; title?: string; seendate?: string; domain?: string; language?: string };

/** Réponse GDELT → articles en français ou en anglais, dédoublonnés par titre. */
export function parseGdeltArticles(json: { articles?: GdeltArticle[] }): FoundArticle[] {
  const out: FoundArticle[] = [];
  const seen = new Set<string>();
  for (const a of json.articles ?? []) {
    const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(a.seendate ?? "");
    if (!a.url || !/^https?:\/\//.test(a.url) || !a.title || !m) continue;
    if (a.language && !/^(english|french)$/i.test(a.language)) continue;
    const title = a.title.replace(/\s+/g, " ").trim().slice(0, 400);
    const key = fold(title).trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title, url: a.url, published_at: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`, domain: a.domain ?? null, language: a.language ?? null });
  }
  return out;
}

/** Requête GDELT pour un groupe de noms (longueur maximale constatée : environ 200 caractères). */
export const gdeltNamesQuery = (names: string[]) =>
  `${names.length > 1 ? `(${names.map(quote).join(" OR ")})` : quote(names[0])} (sourcelang:french OR sourcelang:english)`;

/** Longueur réservée par GDELT au filtre de langue et aux parenthèses. */
export const GDELT_MAX_NAMES_CHARS = 200 - " (sourcelang:french OR sourcelang:english)".length - 2;
