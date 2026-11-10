import { fold } from "@/lib/impact/text";

/**
 * « Ce qui change » (fonctions pures, testées) : à partir d'un texte du Journal officiel qui modifie un code, comparaison
 * mot à mot de l'article avant et après. Les deux versions sont les textes officiels, reproduits sans reformulation.
 */
export type ArticleRef = { num: string; code: string };
export type DiffPart = { kind: "same" | "del" | "add"; text: string };
export type ArticleChange = { num: string; label: string; code: string; url: string; from: string | null; parts: DiffPart[] };

/** Numéro d'article (« D. 1336-47 ») → forme de Légifrance (« D1336-47 »). */
const compactNum = (letter: string, digits: string) => `${letter.toUpperCase()}${digits}`;
/** Forme lisible d'un numéro : « D1336-47 » → « D. 1336-47 ». */
export const articleLabel = (num: string) => `${num[0]}. ${num.slice(1)}`;

/**
 * Articles de codes cités par un texte (« l'article D. 1336-47 du code de la défense », « les articles L. 1 et R. 2 du
 * code du travail »). `codes` : noms officiels en minuscules ; le plus long qui correspond l'emporte. « du même code » renvoie
 * au code cité juste avant.
 */
export function extractArticleRefs(body: string, codes: string[], max = 6): ArticleRef[] {
  const text = body.replace(/\s+/g, " ");
  const sorted = [...codes].sort((a, b) => b.length - a.length);
  const out: ArticleRef[] = [];
  const seen = new Set<string>();
  let lastCode: string | null = null;
  const re = /articles?\s+((?:[LRD]\.?\s*\*?\s*\d+(?:-\d+)*\s*(?:,|et|ou)?\s*)+)\s*(?:de la partie [^,.;]{0,40}\s+)?du\s+(même code|code[^,.;:]{0,70})/gi;
  for (const m of text.matchAll(re)) {
    const tail = m[2].toLowerCase();
    const code: string | null = tail.startsWith("même") ? lastCode : sorted.find((c) => tail.startsWith(c)) ?? null;
    if (!code) continue;
    lastCode = code;
    for (const n of m[1].matchAll(/([LRD])\.?\s*\*?\s*(\d+(?:-\d+)*)/gi)) {
      const num = compactNum(n[1], n[2]);
      const key = `${code}|${num}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ num, code });
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** Texte brut d'un article : balises retirées, espaces et ponctuation uniformisés (« I.- » et « I. - » sont identiques). */
export function normalizeArticle(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;| | /g, " ")
    .replace(/&#?\w+;/g, " ")
    .replace(/([IVX]+)\s*\.\s*-\s*/g, "$1. - ")
    .replace(/\s+([,.;:)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+/g, " ")
    .trim();
}

const CONTEXT = 12;
const MAX_WORDS = 3000;

/**
 * Comparaison mot à mot (plus longue sous-suite commune). Le texte commun est réduit à quelques mots autour de chaque
 * changement. `null` : aucune différence de fond, ou article trop long pour une comparaison fiable.
 */
export function diffArticle(before: string, after: string): DiffPart[] | null {
  const a = before.split(" ").filter(Boolean);
  const b = after.split(" ").filter(Boolean);
  const same = (x: string, y: string) => fold(x).trim() === fold(y).trim();
  if (a.length === b.length && a.every((w, i) => same(w, b[i]))) return null;
  if (a.length > MAX_WORDS || b.length > MAX_WORDS) return null;

  // Début et fin communs retirés avant le calcul.
  let start = 0;
  while (start < a.length && start < b.length && same(a[start], b[start])) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && same(a[endA - 1], b[endB - 1])) { endA--; endB--; }
  const x = a.slice(start, endA);
  const y = b.slice(start, endB);

  const table: Uint16Array[] = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) {
    table[i][j] = same(x[i], y[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  }
  const words: Array<{ kind: DiffPart["kind"]; w: string }> = a.slice(0, start).map((w) => ({ kind: "same" as const, w }));
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && same(x[i], y[j])) { words.push({ kind: "same", w: y[j] }); i++; j++; }
    else if (j < y.length && (i >= x.length || table[i][j + 1] >= table[i + 1][j])) words.push({ kind: "add", w: y[j++] });
    else words.push({ kind: "del", w: x[i++] });
  }
  words.push(...a.slice(endA).map((w) => ({ kind: "same" as const, w })));

  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += ` ${text}`;
    else parts.push({ kind, text });
  };
  const near = words.map((_, n) => words.slice(Math.max(0, n - CONTEXT), n + CONTEXT + 1).some((v) => v.kind !== "same"));
  let skipped = false;
  words.forEach((v, n) => {
    if (v.kind === "same" && !near[n]) { skipped = true; return; }
    if (skipped) { push("same", "[…]"); skipped = false; }
    push(v.kind, v.w);
  });
  if (skipped) push("same", "[…]");
  return parts.some((p) => p.kind !== "same") ? parts : null;
}

type VersionLink = { textCid?: string; linkType?: string };
/** La version a-t-elle été produite par ce texte ? `lienModifications` de Légifrance, pas une supposition sur les dates. */
export const modifiedBy = (links: VersionLink[] | null | undefined, textCid: string) =>
  (links ?? []).some((l) => l.textCid === textCid && /MODIFIE|ABROGE|SUBSTITUTION/i.test(l.linkType ?? ""));

export type PendingText = { id: string; external_reference: string; published_at: string | null };
/** Textes à comparer (fonction pure, testée) : ceux qui comptent pour un client d'abord, puis les plus récents. */
export function orderPending(texts: PendingText[], done: Set<string>, priority: Set<string>): PendingText[] {
  return texts.filter((t) => !done.has(t.id) && /^JORFTEXT\d+$/.test(t.external_reference))
    .sort((a, b) => Number(priority.has(b.id)) - Number(priority.has(a.id)) || (b.published_at ?? "").localeCompare(a.published_at ?? ""));
}
/** Vrai si une comparaison conservée contient au moins un article modifié. */
export const hasChanges = (changes: unknown) => Array.isArray(changes) && changes.length > 0;

/** Légifrance injoignable ou saturé : rien ne doit être conservé, et plusieurs de suite arrêtent le passage. */
export class LegifranceUnavailable extends Error {}
/** Texte trop long à comparer dans le temps imparti : mis de côté pour de bon. */
export class TextTooLong extends Error {}

/**
 * Suite à donner à un échec de comparaison (fonction pure, testée) : « store_empty » conserve « rien à comparer » pour ne
 * plus réessayer, « stop_count » compte une indisponibilité de Légifrance, « skip » réessaie au passage suivant.
 */
export function failureOutcome(e: unknown): "store_empty" | "stop_count" | "skip" {
  if (e instanceof TextTooLong) return "store_empty";
  if (e instanceof LegifranceUnavailable) return "stop_count";
  return "skip";
}
