import type { SupabaseClient } from "@supabase/supabase-js";
import { GENERAL, PRESS_GROUPS, PRESS_TERMS, RateLimited, fetchGdelt, fetchOfficialFeeds, type PressArticle } from "./sources";
import { GEO, buildQueries, fetchNewsApi, newsApiConfigured } from "./newsapi-ai";
import { NewsDataRateLimited, fetchNewsData, newsDataConfigured } from "./newsdata";
import { searchName } from "@/lib/watch/signals";

const GAP_MS = 15_000;
const RETRY_MS = 30_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function save(db: SupabaseClient, articles: PressArticle[]) {
  if (!articles.length) return 0;
  const { error } = await db.from("press_articles").upsert(articles, { onConflict: "material_id,url", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return articles.length;
}

/**
 * Collecte quotidienne (tâche « presse ») : communiqués officiels, puis GDELT groupe par groupe, les moins
 * récemment collectées d'abord, une requête toutes les 8 s et un nouvel essai en cas de refus. `budgetMs` borne la
 * durée : les matières non traitées le seront au passage suivant. Les articles de plus de 60 jours sont supprimés.
 */
// 3 minutes : la route des tâches est limitée à 300 s en production (constaté : 273 s avec un budget de 4 minutes,
// la dernière requête et son nouvel essai dépassant le budget).
export async function collectPress(db: SupabaseClient, budgetMs = 3 * 60_000, wait = sleep) {
  const started = Date.now();
  let saved = 0;
  const errors: string[] = [];
  // Communiqués officiels (Commission européenne, EIA) : rapides et sans limite de débit, collectés d'abord.
  const official = await fetchOfficialFeeds();
  saved += await save(db, official.articles);
  errors.push(...official.errors);

  // Actualité sous licence : NewsAPI.ai, sinon NewsData.io, selon la clé configurée ; ils remplacent GDELT (débit
  // trop limité). Les noms des entreprises suivies sont transmis au fournisseur pour la recherche (aucune autre donnée).
  const provider = newsApiConfigured() ? "newsapi_ai" : newsDataConfigured() ? "newsdata" : null;
  if (provider) {
    const { data: watched } = await db.from("watched_companies").select("name");
    const names = [...new Set((watched ?? []).map((w) => searchName(w.name)).filter((n): n is string => !!n))];
    const since = new Date(Date.now() - 3 * 86_400_000);
    let queries = 0;
    // NewsData.io renvoie 10 articles par requête (offre gratuite) : une requête par matière (≈ 30 crédits sur 200).
    // Ordre : géopolitique et entreprises d'abord, puis les matières les moins récemment collectées ; au premier refus
    // pour limite de débit, arrêt (la suite passe au prochain passage).
    const { data: done } = await db.from("press_fetch").select("material_id, fetched_at").like("material_id", "news:%");
    const last = new Map((done ?? []).map((d) => [d.material_id, d.fetched_at as string]));
    const all = buildQueries(names, provider === "newsdata");
    const rank = (id: string) => (id === "geo" ? 0 : id.startsWith("entreprises:") ? 1 : 2);
    const ordered = [...all].sort((a, b) => rank(a.id) - rank(b.id) || (last.get(`news:${a.id}`) ?? "").localeCompare(last.get(`news:${b.id}`) ?? ""));
    for (const q of ordered) {
      try {
        saved += await save(db, provider === "newsapi_ai" ? await fetchNewsApi(q, since) : await fetchNewsData(q));
        queries += 1;
        await db.from("press_fetch").upsert({ material_id: `news:${q.id}`, fetched_at: new Date().toISOString(), status: "ok", error: null });
      } catch (e) {
        errors.push(`${q.id} : ${(e as Error).message}`);
        if (e instanceof NewsDataRateLimited) break;
      }
    }
    await db.from("press_articles").delete().lt("seen_at", new Date(Date.now() - 60 * 86_400_000).toISOString());
    return { saved, provider, queries, errors };
  }
  const { data: done } = await db.from("press_fetch").select("material_id, fetched_at");
  const last = new Map((done ?? []).map((d) => [d.material_id, d.fetched_at as string]));
  // Suivi par groupe de matières (« plastiques », « metaux »…), les moins récemment collectés d'abord.
  const order = PRESS_GROUPS.map((g) => g.id).sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? ""));
  let fetched = 0;
  let limited = 0;
  for (const id of order) {
    if (Date.now() - started > budgetMs) break;
    let articles: PressArticle[] | null = null;
    let error: string | null = null;
    for (let attempt = 0; attempt < 2 && articles === null; attempt++) {
      try {
        articles = await fetchGdelt(id);
      } catch (e) {
        error = (e as Error).message;
        if (e instanceof RateLimited && attempt === 0) await wait(RETRY_MS);
        else break;
      }
    }
    if (articles) {
      saved += await save(db, articles);
      fetched += 1;
      await db.from("press_fetch").upsert({ material_id: id, fetched_at: new Date().toISOString(), status: "ok", error: null });
    } else {
      limited += 1;
      // La date n'avance pas : la matière repassera en tête au prochain passage.
      await db.from("press_fetch").upsert({ material_id: id, fetched_at: last.get(id) ?? new Date(0).toISOString(), status: "error", error });
    }
    await wait(GAP_MS);
  }
  await db.from("press_articles").delete().lt("seen_at", new Date(Date.now() - 60 * 86_400_000).toISOString());
  return { saved, groups: fetched, refused: limited, remaining: order.length - fetched - limited, errors };
}

export type PressItem = { title: string; url: string; domain: string | null; seen_at: string; source: string };

/**
 * Données de l'onglet « Presse » : communiqués officiels (30 derniers jours) et presse mondiale (14 derniers jours),
 * chaque article une seule fois, les plus récents d'abord.
 */
export async function loadPressTab(db: SupabaseClient): Promise<{ official: PressItem[]; press: Array<PressItem & { materials: string[] }>; geo: PressItem[] }> {
  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const since14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const [{ data: off }, { data: gd }, { data: geo }] = await Promise.all([
    db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", GENERAL).gte("seen_at", since30).order("seen_at", { ascending: false }).limit(40),
    db.from("press_articles").select("material_id, title, url, domain, seen_at, source").in("source", ["gdelt", "newsapi_ai", "newsdata"]).gte("seen_at", since14).order("seen_at", { ascending: false }).limit(600),
    db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", GEO).gte("seen_at", since14).order("seen_at", { ascending: false }).limit(60),
  ]);
  const byUrl = new Map<string, PressItem & { materials: string[] }>();
  for (const a of gd ?? []) {
    if (a.material_id.startsWith("_")) continue; // géopolitique et entreprises : vues dédiées
    const cur = byUrl.get(a.url) ?? { title: a.title, url: a.url, domain: a.domain, seen_at: a.seen_at, source: a.source, materials: [] as string[] };
    cur.materials.push(a.material_id);
    byUrl.set(a.url, cur);
  }
  return { official: (off ?? []) as PressItem[], press: [...byUrl.values()].slice(0, 80), geo: (geo ?? []) as PressItem[] };
}

/** 3 articles au plus par matière, des 14 derniers jours, les plus récents d'abord. */
export async function loadPress(db: SupabaseClient, materialIds: string[]): Promise<Record<string, PressItem[]>> {
  const ids = materialIds.filter((id) => PRESS_TERMS[id]);
  if (!ids.length) return {};
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data } = await db.from("press_articles").select("material_id, title, url, domain, seen_at, source").in("material_id", ids).gte("seen_at", since).order("seen_at", { ascending: false }).limit(ids.length * 20);
  const out: Record<string, PressItem[]> = {};
  for (const a of data ?? []) {
    const list = (out[a.material_id] ??= []);
    if (list.length < 3) list.push({ title: a.title, url: a.url, domain: a.domain, seen_at: a.seen_at, source: a.source });
  }
  return out;
}
