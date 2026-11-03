import type { SupabaseClient } from "@supabase/supabase-js";
import { GENERAL, PRESS_GROUPS, PRESS_TERMS, RateLimited, fetchGdelt, fetchGdeltSector, fetchOfficialFeeds, type PressArticle } from "./sources";
import { GEO, buildQueries, fetchNewsApi, newsApiConfigured } from "./newsapi-ai";
import { NewsDataRateLimited, fetchNewsData, newsDataConfigured } from "./newsdata";
import { searchName } from "@/lib/watch/signals";
import { SECTOR_NEWS, geoMaterials, geoRelevant, sectorKey, sectorOf, sectorQueries, sectorSearchDue } from "./sectors";
import { sourceAllowed } from "@/lib/sources/registry";
import { MATERIALS } from "@/lib/prices/catalog";
import { materialSector } from "@/lib/sector-profile";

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
  // Mode commercial : un fournisseur sous offre gratuite (usage non commercial) est écarté au profit de GDELT.
  const provider = newsApiConfigured() && sourceAllowed("newsapi_ai").allowed ? "newsapi_ai" : newsDataConfigured() && sourceAllowed("newsdata").allowed ? "newsdata" : null;
  if (provider) {
    const [{ data: watched }, { data: orgs }] = await Promise.all([
      db.from("watched_companies").select("name"),
      db.from("organizations").select("industry").not("industry", "is", null),
    ]);
    const names = [...new Set((watched ?? []).map((w) => searchName(w.name)).filter((n): n is string => !!n))];
    const since = new Date(Date.now() - 3 * 86_400_000);
    let queries = 0;
    // NewsData.io renvoie 10 articles par requête (offre gratuite) : une requête par matière. Quota constaté : environ
    // 30 requêtes par passage, 200 crédits par jour ; d'où trois passages par jour (voir taches.yml) qui se relaient.
    // Ordre : géopolitique, secteurs d'activité des espaces existants (une fois par jour), entreprises suivies, puis les
    // matières les moins récemment collectées ; au premier refus pour limite de débit, arrêt (suite au prochain passage).
    const { data: done } = await db.from("press_fetch").select("material_id, fetched_at").like("material_id", "news:%");
    const last = new Map((done ?? []).map((d) => [d.material_id, d.fetched_at as string]));
    const all = [...buildQueries(names, provider === "newsdata"), ...sectorQueries((orgs ?? []).map((o) => o.industry as string | null))];
    const rank = (id: string) => (id === "geo" ? 0 : id.startsWith("secteur:") ? 1 : id.startsWith("entreprises:") ? 2 : 3);
    const ordered = [...all]
      .filter((q) => !q.id.startsWith("secteur:") || sectorSearchDue(last.get(`news:${q.id}`)))
      .sort((a, b) => rank(a.id) - rank(b.id) || (last.get(`news:${a.id}`) ?? "").localeCompare(last.get(`news:${b.id}`) ?? ""));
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
    // Complément GDELT (30 jours) pour les secteurs des espaces existants, les moins récemment cherchés d'abord.
    const sectors = [...new Set((orgs ?? []).map((o) => sectorOf(o.industry as string | null)).filter((s): s is string => !!s))]
      .sort((a, b) => (last.get(`news:gdelt:${a}`) ?? "").localeCompare(last.get(`news:gdelt:${b}`) ?? ""));
    let gdelt = 0;
    for (const s of sectors.slice(0, 4)) {
      if (Date.now() - started > budgetMs) break;
      try {
        // GDELT refuse souvent un premier appel depuis une adresse partagée (constaté le 03/11/2026) : un nouvel essai.
        const found = await fetchGdeltSector(sectorKey(s), SECTOR_NEWS[s]).catch(async (e) => {
          if (!(e instanceof RateLimited)) throw e;
          await wait(RETRY_MS);
          return fetchGdeltSector(sectorKey(s), SECTOR_NEWS[s]);
        });
        saved += await save(db, found);
        gdelt += 1;
        await db.from("press_fetch").upsert({ material_id: `news:gdelt:${s}`, fetched_at: new Date().toISOString(), status: "ok", error: null });
      } catch (e) {
        errors.push(`GDELT ${s} : ${(e as Error).message}`);
        if (e instanceof RateLimited) break;
      }
      await wait(GAP_MS);
    }
    await db.from("press_articles").delete().lt("seen_at", new Date(Date.now() - 60 * 86_400_000).toISOString());
    return { saved, provider, queries, gdelt, errors };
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
export type GeoItem = PressItem & { materials: string[]; yours: string[] };

/**
 * Géopolitique rattachée aux matières (fonction pure, testée) : chaque article reçoit les matières qu'il peut
 * affecter ; ceux qui touchent les matières de l'entreprise passent en tête, puis les plus récents.
 */
export function rankGeo(items: PressItem[], mine: string[]): GeoItem[] {
  const set = new Set(mine);
  return items
    .filter((a) => geoRelevant(a.title))
    .map((a) => {
      const materials = geoMaterials(a.title);
      return { ...a, materials, yours: materials.filter((m) => set.has(m)) };
    })
    .sort((a, b) => Number(b.yours.length > 0) - Number(a.yours.length > 0) || b.seen_at.localeCompare(a.seen_at));
}

/**
 * Actualité du secteur, complétée par celle des matières courantes du secteur (fonction pure, testée) — stratégie
 * « bouche-trou » : la recherche par métier (« plasturgie ») ramène peu d'articles sur 48 heures avec l'offre gratuite de
 * NewsData.io, alors que l'actualité du PVC, du polyéthylène ou du polypropylène est déjà collectée. Chaque article une
 * fois, les plus récents d'abord.
 */
/** Études de marché vendues en ligne (« Market Size, Share, Trends and Forecast 2026-2034 ») : publicités, pas des actualités. */
const MARKET_REPORT = /market (size|share|report|research|outlook)|forecast (to|by|20\d\d)|\bcagr\b/i;

export function mergeSectorNews(own: PressItem[], materialNews: Array<PressItem & { material_id: string }>, sectorMaterials: string[], limit = 300): PressItem[] {
  const wanted = new Set(sectorMaterials);
  const byUrl = new Map<string, PressItem>();
  for (const a of own) byUrl.set(a.url, a);
  for (const a of materialNews) if (wanted.has(a.material_id) && !byUrl.has(a.url) && !MARKET_REPORT.test(a.title)) byUrl.set(a.url, { title: a.title, url: a.url, domain: a.domain, seen_at: a.seen_at, source: a.source });
  return [...byUrl.values()].sort((a, b) => b.seen_at.localeCompare(a.seen_at)).slice(0, limit);
}

/**
 * Données de l'onglet « Presse » : communiqués officiels (30 derniers jours), presse mondiale, géopolitique et
 * actualité du secteur de l'entreprise (14 derniers jours), chaque article une seule fois, les plus récents d'abord.
 */
export async function loadPressTab(db: SupabaseClient, ctx: { materials?: string[]; sector?: string | null } = {}): Promise<{ official: PressItem[]; press: Array<PressItem & { materials: string[] }>; geo: GeoItem[]; sector: PressItem[] }> {
  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const since14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const own = sectorOf(ctx.sector);
  const sector = own ? sectorKey(own) : null;
  const [{ data: off }, { data: gd }, { data: geo }, { data: sec }] = await Promise.all([
    db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", GENERAL).gte("seen_at", since30).order("seen_at", { ascending: false }).limit(40),
    db.from("press_articles").select("material_id, title, url, domain, seen_at, source").in("source", ["gdelt", "newsapi_ai", "newsdata"]).gte("seen_at", since14).order("seen_at", { ascending: false }).limit(600),
    db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", GEO).gte("seen_at", since14).order("seen_at", { ascending: false }).limit(60),
    sector
      ? db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", sector).gte("seen_at", since30).order("seen_at", { ascending: false }).limit(200)
      : Promise.resolve({ data: [] as PressItem[] }),
  ]);
  const byUrl = new Map<string, PressItem & { materials: string[] }>();
  for (const a of gd ?? []) {
    if (a.material_id.startsWith("_")) continue; // géopolitique et entreprises : vues dédiées
    const cur = byUrl.get(a.url) ?? { title: a.title, url: a.url, domain: a.domain, seen_at: a.seen_at, source: a.source, materials: [] as string[] };
    cur.materials.push(a.material_id);
    byUrl.set(a.url, cur);
  }
  // Matières propres au secteur ; l'énergie, commune à tous, reste dans son onglet (sauf pour le secteur de l'énergie).
  const sectorMaterials = own ? MATERIALS.filter((m) => m.sectors.includes(materialSector(own) as string) && (m.group !== "Énergie" || own === "Énergie")).map((m) => m.id) : [];
  // Innovation : brevets récents sur les matières du secteur (Office européen des brevets, 90 jours).
  const { data: pats } = sectorMaterials.length
    ? await db.from("patent_publications").select("title, applicants, pub_date, url").in("material_id", sectorMaterials).gte("pub_date", new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10)).order("pub_date", { ascending: false }).limit(40)
    : { data: [] };
  const patents: PressItem[] = (pats ?? []).map((p) => {
    const who = ((p.applicants as string[]) ?? []).slice(0, 2).join(", ");
    return { title: `Brevet : ${p.title}${who ? ` (${who})` : ""}`, url: p.url as string, domain: "espacenet.com", seen_at: `${p.pub_date}T08:00:00Z`, source: "epo" };
  });
  const sectorNews = own ? mergeSectorNews([...((sec ?? []) as PressItem[]), ...patents], (gd ?? []) as Array<PressItem & { material_id: string }>, sectorMaterials) : [];
  return { official: (off ?? []) as PressItem[], press: [...byUrl.values()].slice(0, 80), geo: rankGeo((geo ?? []) as PressItem[], ctx.materials ?? []), sector: sectorNews };
}

/** 3 articles au plus par matière, des 14 derniers jours, les plus récents d'abord. */
export async function loadPress(db: SupabaseClient, materialIds: string[]): Promise<Record<string, PressItem[]>> {
  const ids = materialIds.filter((id) => PRESS_TERMS[id]);
  if (!ids.length) return {};
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const [{ data }, { data: geo }] = await Promise.all([
    db.from("press_articles").select("material_id, title, url, domain, seen_at, source").in("material_id", ids).gte("seen_at", since).order("seen_at", { ascending: false }).limit(ids.length * 20),
    db.from("press_articles").select("title, url, domain, seen_at, source").eq("material_id", GEO).gte("seen_at", since).order("seen_at", { ascending: false }).limit(60),
  ]);
  const out: Record<string, PressItem[]> = {};
  const add = (id: string, a: PressItem) => {
    const list = (out[id] ??= []);
    if (list.length < 3 && !list.some((x) => x.url === a.url)) list.push({ title: a.title, url: a.url, domain: a.domain, seen_at: a.seen_at, source: a.source });
  };
  for (const a of data ?? []) add(a.material_id, a as PressItem);
  // Puis la géopolitique qui peut toucher la matière (mer Noire → blé, OPEP → pétrole…), dans la limite de 3.
  for (const g of rankGeo((geo ?? []) as PressItem[], ids)) for (const m of g.yours) add(m, g);
  return out;
}
