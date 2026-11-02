import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sourceAllowed } from "@/lib/sources/registry";
import { NewsDataRateLimited, fetchNewsData, newsDataConfigured } from "@/lib/press/newsdata";
import { searchName } from "@/lib/watch/signals";
import { GDELT_MAX_NAMES_CHARS, dueEntities, gdeltNamesQuery, groupNames, parseGdeltArticles, searchEntities, type FoundArticle, type SearchSupplier } from "./search";

/**
 * Fournisseurs d'actualité interchangeables pour la recherche par nom de fournisseur. Chacun déclare sa longueur
 * de requête, son nombre de noms par requête et son budget par passage ; il n'est utilisé que si le registre des
 * sources l'autorise (mode commercial : offre payante requise pour NewsData.io). Au premier refus de débit, le
 * fournisseur s'arrête pour ce passage ; les noms restants passent au suivant.
 */
type Provider = {
  id: "newsdata" | "gdelt";
  available: () => boolean;
  maxChars: number;
  maxNames: number;
  budget: number;
  gapMs: number;
  search: (names: string[]) => Promise<FoundArticle[]>;
  query: (names: string[]) => string;
};

class RateLimited extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GDELT_URL = process.env.GDELT_DOC_URL || "https://api.gdeltproject.org/api/v2/doc/doc";

const PROVIDERS: Provider[] = [
  {
    id: "newsdata",
    available: () => newsDataConfigured() && sourceAllowed("newsdata").allowed,
    maxChars: 100,
    // Les articles d'une requête sont partagés entre ses noms (offre gratuite : 10 par requête ; constaté le 02/11/2026,
    // Airbus les prenait presque tous) : nombre de noms par requête selon la taille de page.
    maxNames: Math.max(2, Math.floor(Number(process.env.NEWSDATA_PAGE_SIZE || 10) / 4)),
    budget: Number(process.env.NEWS_SEARCH_NEWSDATA_BUDGET ?? 20),
    gapMs: 1_500,
    query: (names) => names.map((n) => `"${n}"`).join(" OR "),
    search: async (names) => {
      try {
        const rows = await fetchNewsData({ id: "fournisseurs", keywords: names, assign: () => ["_supplier"] });
        return rows.map((r) => ({ title: r.title, url: r.url, published_at: r.seen_at, domain: r.domain, language: r.language }));
      } catch (e) {
        if (e instanceof NewsDataRateLimited) throw new RateLimited(e.message);
        throw e;
      }
    },
  },
  {
    id: "gdelt",
    available: () => sourceAllowed("gdelt").allowed,
    maxChars: GDELT_MAX_NAMES_CHARS,
    maxNames: 10,
    budget: Number(process.env.NEWS_SEARCH_GDELT_BUDGET ?? 4),
    gapMs: 12_000,
    query: gdeltNamesQuery,
    search: async (names) => {
      const params = new URLSearchParams({ query: gdeltNamesQuery(names), mode: "artlist", maxrecords: "100", format: "json", timespan: "7d", sort: "datedesc" });
      const res = await fetch(`${GDELT_URL}?${params}`, { headers: { "User-Agent": "ChangeRadar/1.0 (veille fournisseurs)" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
      if (res.status === 429) throw new RateLimited("GDELT : trop de requêtes");
      if (!res.ok) throw new Error(`GDELT : HTTP ${res.status}`);
      const text = await res.text();
      return text.trim().startsWith("{") ? parseGdeltArticles(JSON.parse(text)) : [];
    },
  },
];

type SupplierRow = SearchSupplier & { news_monitored: boolean };

/** Recherche des noms dus, groupés, sur les fournisseurs d'actualité disponibles ; articles enregistrés dans news_articles. */
export async function searchSupplierNews(db: SupabaseClient, saveArticles: (rows: Array<FoundArticle & { source_name: string }>) => Promise<number>, budgetMs = 150_000, only?: string[]) {
  const started = Date.now();
  const suppliers: SupplierRow[] = [];
  for (let from = 0; ; from += 1000) {
    // `only` : recherche immédiate pour des fournisseurs qui viennent d'être ajoutés (sans attendre leur échéance).
    let q = db.from("suppliers").select("name, aliases, group_name, criticality, strategic_status, news_monitored").eq("news_monitored", true).order("id").range(from, from + 999);
    if (only?.length) q = q.in("id", only);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    suppliers.push(...((data ?? []) as SupplierRow[]));
    if (!data || data.length < 1000) break;
  }
  const entities = searchEntities(suppliers);
  if (!entities.length) return { names: 0, due: 0, searched: 0, queries: 0, articles: 0, providers: [] as string[], errors: [] as string[] };
  const { data: state } = await db.from("news_search_state").select("name_key, last_searched_at").in("name_key", entities.map((e) => e.key));
  const last = new Map((state ?? []).map((s) => [s.name_key, s.last_searched_at as string]));
  // Ajout récent : nom jamais cherché, ou cherché il y a plus d'une heure (pas de doublon si l'on rouvre la fiche).
  const due = only?.length ? entities.filter((e) => !last.get(e.key) || Date.now() - new Date(last.get(e.key)!).getTime() > 3_600_000) : dueEntities(entities, last);

  let pending = [...due];
  let queries = 0;
  let articles = 0;
  const used: string[] = [];
  const errors: string[] = [];
  for (const p of PROVIDERS) {
    if (!pending.length || Date.now() - started > budgetMs) break;
    if (!p.available()) continue;
    used.push(p.id);
    const groups = groupNames(pending.map((e) => e.name), p.maxChars, p.maxNames).slice(0, p.budget);
    const searchedKeys = new Set<string>();
    for (const names of groups) {
      if (Date.now() - started > budgetMs) break;
      const q = p.query(names).slice(0, 600);
      try {
        const found = await p.search(names);
        articles += await saveArticles(found.map((f) => ({ ...f, source_name: f.domain ?? (p.id === "gdelt" ? "presse (GDELT)" : "presse") })));
        queries += 1;
        await db.from("news_search_log").insert({ provider: p.id, names: names.length, query: q, articles: found.length, status: "ok" });
        const now = new Date().toISOString();
        const keys = names.map((n) => searchName(n)).filter((k): k is string => !!k);
        keys.forEach((k) => searchedKeys.add(k));
        await db.from("news_search_state").upsert(keys.map((k) => ({ name_key: k, last_searched_at: now, last_provider: p.id, last_status: "ok", last_results: found.length, last_error: null })));
      } catch (e) {
        const quota = e instanceof RateLimited;
        errors.push(`${p.id} : ${(e as Error).message}`);
        await db.from("news_search_log").insert({ provider: p.id, names: names.length, query: q, status: quota ? "quota" : "error", error: (e as Error).message.slice(0, 300) });
        if (quota) break;
      }
      await sleep(p.gapMs);
    }
    pending = pending.filter((e) => !searchedKeys.has(e.key));
  }
  return { names: entities.length, due: due.length, searched: due.length - pending.length, queries, articles, providers: used, errors };
}
