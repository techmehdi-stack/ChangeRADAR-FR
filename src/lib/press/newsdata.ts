import { fold } from "@/lib/impact/text";
import type { NewsQuery } from "./newsapi-ai";
import type { PressArticle } from "./sources";

/**
 * Actualité : NewsData.io (vérifié le 01/11/2026 sur le site et la bibliothèque officielle newsdataapi/python-client).
 * GET https://newsdata.io/api/1/latest?apikey=…, recherche dans le titre (qInTitle), langues, doublons supprimés
 * (removeduplicate=1), 10 articles par requête en offre gratuite (50 en offre payante).
 * Offre gratuite : « tests et projets personnels », 12 h de retard ; usage commercial = offre payante.
 * Conditions : mention de NewsData.io obligatoire à côté de l'affichage ; titres et liens uniquement.
 */
const API = process.env.NEWSDATA_API_URL || "https://newsdata.io/api/1/latest";
export const newsDataConfigured = () => !!process.env.NEWSDATA_API_KEY;
/** Longueur maximale prudente d'une recherche (offre gratuite). */
export const MAX_Q = 100;

type NdArticle = { title?: string; link?: string; pubDate?: string; source_id?: string; source_url?: string; source_name?: string; language?: string; duplicate?: boolean; country?: string[] };
type NdResponse = { status?: string; results?: NdArticle[] | { message?: string }; nextPage?: string | null };

/**
 * Bruit constaté sur la première requête réelle (01/11/2026) : produits financiers (« Teucrium Wheat ETF
 * (NYSEARCA:WEAT)… Short Interest… Still a Buy? »), consommation (« Wheat Breads To Buy And 5 To Skip »).
 */
const NOISE = /\b(earnings call|transcript|stocks?|shares|dividend|price target|analyst rating|sensex|nifty|ipo|horoscope|recette|bon plan|promo|etf|nysearca|nasdaq|otcmkts|short interest|still a buy|time to sell|to buy|to skip|fund|earnings|eps|deal for|free shipping|arts plastiques|chirurgie|plasticien|plasticienne)\b/;
/**
 * Pays des médias retenus (champ « country » de NewsData.io) : Europe, Amérique du Nord, grands pays producteurs.
 * Constaté : actualité agricole locale du Pakistan et de l'Inde (campagnes de sensibilisation, semis par district).
 */
const COUNTRIES = new Set(["france", "belgium", "switzerland", "luxembourg", "monaco", "canada", "united states of america", "united kingdom", "ireland", "germany", "netherlands",
  "italy", "spain", "portugal", "austria", "sweden", "norway", "finland", "denmark", "poland", "czech republic", "australia", "chile", "peru", "brazil", "argentina", "south africa", "japan", "singapore", "world"]);
const quote = (t: string) => (/\s|'|-/.test(t) ? `"${t.replace(/"/g, "")}"` : t);

/** Découpe une liste de mots-clés en recherches « a OR b OR … » de moins de 100 caractères (fonction pure, testée). */
export function chunkKeywords(keywords: string[], max = MAX_Q): string[] {
  const out: string[] = [];
  let cur = "";
  for (const k of keywords.map(quote)) {
    if (k.length > max) continue;
    const next = cur ? `${cur} OR ${k}` : k;
    if (next.length > max) {
      out.push(cur);
      cur = k;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

const domainOf = (url?: string) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
};

/** Réponse → articles rattachés selon la requête (fonction pure, testée). Dates « AAAA-MM-JJ hh:mm:ss » en UTC. */
export function parseNewsData(json: NdResponse, query: NewsQuery): PressArticle[] {
  const out: PressArticle[] = [];
  const seen = new Set<string>();
  const results = Array.isArray(json.results) ? json.results : [];
  for (const a of results) {
    if (!a.link || !/^https?:\/\//.test(a.link) || !a.title || a.duplicate) continue;
    if (a.country?.length && !a.country.some((c) => COUNTRIES.has(c.toLowerCase()))) continue;
    const when = a.pubDate ? new Date(`${a.pubDate.replace(" ", "T")}Z`) : null;
    if (!when || Number.isNaN(when.getTime())) continue;
    const title = a.title.replace(/\s+/g, " ").trim().slice(0, 400);
    const key = fold(title).trim();
    if (seen.has(key) || NOISE.test(key)) continue;
    seen.add(key);
    const language = a.language === "french" ? "French" : a.language === "english" ? "English" : (a.language ?? null);
    for (const material_id of query.assign(title)) {
      out.push({ material_id, url: a.link, title, domain: domainOf(a.source_url) ?? domainOf(a.link) ?? a.source_id ?? null, language, source: "newsdata", seen_at: when.toISOString() });
    }
  }
  return out;
}

/** Limite de débit atteinte (constaté : HTTP 429 au bout d'environ 25 requêtes rapprochées en offre gratuite). */
export class NewsDataRateLimited extends Error {}

export async function fetchNewsData(query: NewsQuery): Promise<PressArticle[]> {
  const apikey = process.env.NEWSDATA_API_KEY;
  if (!apikey) return [];
  const out: PressArticle[] = [];
  for (const q of chunkKeywords(query.keywords)) {
    const params = new URLSearchParams({ apikey, qInTitle: q, language: "fr,en", removeduplicate: "1", size: process.env.NEWSDATA_PAGE_SIZE || "10" });
    const res = await fetch(`${API}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(45_000), cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as NdResponse;
    if (res.status === 429) throw new NewsDataRateLimited("NewsData.io : limite de débit atteinte, suite au prochain passage.");
    if (!res.ok || json.status !== "success") {
      const msg = !Array.isArray(json.results) ? json.results?.message : undefined;
      throw new Error(`NewsData.io : HTTP ${res.status}${msg ? ` — ${msg}` : ""}`);
    }
    out.push(...parseNewsData(json, query));
  }
  return out;
}
