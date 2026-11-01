import { fold, hasTerm } from "@/lib/impact/text";
import { PRESS_GROUPS, PRESS_TERMS, relevantTitle, type PressArticle } from "./sources";
import { geoRelevant } from "./sectors";

/**
 * Actualité sous licence commerciale : NewsAPI.ai (Event Registry). Abonnement payant requis pour l'usage commercial
 * (conditions lues le 01/11/2026 : https://newsapi.ai/terms) ; offre gratuite de 2 000 recherches pour l'essai.
 * Interface (SDK officiel event-registry-python) : POST https://eventregistry.org/api/v1/article, action
 * « getArticles ». Texte des articles NON demandé (articleBodyLen = 0) : titres et liens uniquement, par respect des
 * droits des éditeurs.
 */
const API = process.env.NEWSAPI_AI_URL || "https://eventregistry.org/api/v1/article";
export const newsApiConfigured = () => !!process.env.NEWSAPI_AI_KEY;

/** Géopolitique et commerce : ce qui peut faire bouger les prix et les approvisionnements. */
export const GEO_TERMS = [
  "droits de douane", "guerre commerciale", "sanctions", "embargo", "restrictions à l'exportation", "mer Noire", "mer Rouge", "détroit d'Ormuz", "OPEP",
  "tariffs", "trade war", "export ban", "export restrictions", "Black Sea", "Red Sea shipping", "Strait of Hormuz", "OPEC",
];
export const GEO = "_geo";
export const COMPANY = "_company";

type ErArticle = { uri?: string; url?: string; title?: string; dateTime?: string; date?: string; lang?: string; isDuplicate?: boolean; source?: { uri?: string; title?: string } };
type ErResponse = { articles?: { results?: ErArticle[] }; error?: string };

const LANG: Record<string, string> = { fra: "French", eng: "English" };
const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 400);
/** Bruit financier et de consommation (mêmes règles que pour la presse gratuite). */
const NOISE = /\b(earnings call|transcript|stocks?|shares|dividend|price target|analyst rating|sensex|nifty|ipo|horoscope|recette|bon plan|promo)\b/;

export type NewsQuery = { id: string; keywords: string[]; assign: (title: string) => string[] };

/**
 * Contexte de marché exigé dans le titre pour rattacher un article à une matière. Constaté sur la collecte réelle
 * (01/11/2026) : sans lui, « PVC » trouvait des tenues de télé-réalité, « steel » un match de rugby, « coffee » des
 * portraits de cafés.
 */
const MARKET_CONTEXT = ["price", "prices", "pricing", "prix", "cours", "tariff", "tariffs", "tarif", "droits de douane", "market", "marche", "demand", "demande", "supply", "offre",
  "approvisionnement", "shortage", "penurie", "production", "output", "capacity", "capacite", "plant", "usine", "smelter", "mill", "refinery", "raffinerie", "mine", "mines",
  "export", "exports", "exportations", "import", "imports", "importations", "inventories", "stocks mondiaux", "cost", "costs", "cout", "couts", "hausse", "baisse", "rise", "rises",
  "fall", "falls", "surge", "slump", "record", "forecast", "prevision", "harvest", "recolte", "crop", "crops", "strike", "greve", "force majeure", "sanctions", "antidumping",
  "anti dumping", "quota", "quotas", "embargo", "ban", "interdiction", "outage", "closure", "fermeture", "shipments", "livraisons",
  // Mouvements de cours (constaté : « Aluminium gives up its war premium, copper stays elevated »).
  "premium", "elevated", "drop", "drops", "jump", "jumps", "soar", "soars", "plunge", "plunges", "climb", "climbs", "tumble", "tumbles", "flambee", "chute", "envolee", "bond"];
export const hasMarketContext = (title: string) => MARKET_CONTEXT.some((t) => hasTerm(fold(title), t));

/**
 * Requêtes du jour : une par groupe de matières (ou une par matière, `perMaterial`, quand le fournisseur ne renvoie
 * que peu d'articles par requête), une « géopolitique », et les entreprises suivies par lots de 15.
 */
export function buildQueries(companyNames: string[], perMaterial = false): NewsQuery[] {
  const out: NewsQuery[] = perMaterial
    ? PRESS_GROUPS.flatMap((g) => g.materials.filter((m) => PRESS_TERMS[m]).map((m) => ({
        id: `matiere:${m}`,
        keywords: PRESS_TERMS[m],
        assign: (title: string) => (hasMarketContext(title) && relevantTitle(m, title) ? [m] : []),
      })))
    : PRESS_GROUPS.map((g) => ({
        id: `matieres:${g.id}`,
        keywords: [...new Set(g.materials.flatMap((m) => PRESS_TERMS[m] ?? []))],
        assign: (title: string) => (hasMarketContext(title) ? g.materials.filter((m) => relevantTitle(m, title)) : []),
      }));
  out.push({ id: "geo", keywords: GEO_TERMS, assign: (title: string) => (geoRelevant(title) ? [GEO] : []) });
  for (let i = 0; i < companyNames.length; i += 15) {
    out.push({ id: `entreprises:${i / 15}`, keywords: companyNames.slice(i, i + 15), assign: () => [COMPANY] });
  }
  return out;
}

/** Réponse de l'interface → articles rattachés (fonction pure, testée). */
export function parseErArticles(json: ErResponse, query: NewsQuery): PressArticle[] {
  const out: PressArticle[] = [];
  const seen = new Set<string>();
  for (const a of json.articles?.results ?? []) {
    if (!a.url || !/^https?:\/\//.test(a.url) || !a.title || a.isDuplicate) continue;
    const when = a.dateTime ?? (a.date ? `${a.date}T00:00:00Z` : null);
    if (!when || Number.isNaN(new Date(when).getTime())) continue;
    const title = clean(a.title);
    const key = fold(title).trim();
    if (seen.has(key) || NOISE.test(key)) continue;
    seen.add(key);
    for (const material_id of query.assign(title)) {
      out.push({ material_id, url: a.url, title, domain: a.source?.uri ?? null, language: LANG[a.lang ?? ""] ?? a.lang ?? null, source: "newsapi_ai", seen_at: new Date(when).toISOString() });
    }
  }
  return out;
}

export async function fetchNewsApi(query: NewsQuery, since: Date): Promise<PressArticle[]> {
  const apiKey = process.env.NEWSAPI_AI_KEY;
  if (!apiKey || !query.keywords.length) return [];
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      action: "getArticles",
      keyword: query.keywords,
      keywordOper: "or",
      keywordLoc: "title",
      lang: ["fra", "eng"],
      dateStart: since.toISOString().slice(0, 10),
      dataType: ["news"],
      isDuplicateFilter: "skipDuplicates",
      resultType: "articles",
      articlesSortBy: "date",
      articlesCount: 100,
      articleBodyLen: 0,
      apiKey,
    }),
    signal: AbortSignal.timeout(60_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`NewsAPI.ai : HTTP ${res.status}`);
  const json = (await res.json()) as ErResponse;
  if (json.error) throw new Error(`NewsAPI.ai : ${json.error}`);
  return parseErArticles(json, query);
}
