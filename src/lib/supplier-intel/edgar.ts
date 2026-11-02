import { fold } from "@/lib/impact/text";
import { isAmbiguous } from "./match";

/**
 * Dépôts officiels des sociétés cotées aux États-Unis : SEC EDGAR (domaine public américain). Règles d'accès de la
 * SEC (« fair access ») : déclarer un nom et une adresse de contact dans l'en-tête User-Agent, 10 requêtes par seconde
 * au plus. Sans adresse (SEC_CONTACT_EMAIL), le connecteur ne tourne pas (constaté : requête anonyme refusée, HTTP 403).
 * Seuls les dépôts utiles à un acheteur sont retenus : 8-K (événements importants, par rubrique), 10-K et 10-Q
 * (rapports annuels et trimestriels), 6-K (sociétés étrangères cotées aux États-Unis).
 */
const SEC = "https://www.sec.gov";
const DATA = "https://data.sec.gov";
export const EDGAR_SOURCE = "SEC EDGAR (États-Unis)";
export const edgarConfigured = () => !!process.env.SEC_CONTACT_EMAIL;
const userAgent = () => `ChangeRadar veille-fournisseurs ${process.env.SEC_CONTACT_EMAIL}`;

/** Rubriques des formulaires 8-K, traduites (les plus utiles à un acheteur). */
export const ITEM_8K: Record<string, string> = {
  "1.01": "accord important signé",
  "1.02": "fin d'un accord important",
  "1.03": "faillite ou mise sous administration",
  "1.05": "incident de cybersécurité",
  "2.01": "acquisition ou cession réalisée",
  "2.02": "résultats et situation financière",
  "2.03": "nouvelle dette importante",
  "2.04": "accélération d'une dette",
  "2.05": "coûts de sortie ou de restructuration",
  "2.06": "dépréciations importantes",
  "3.01": "radiation ou non-respect des règles de cotation",
  "5.01": "changement de contrôle",
  "5.02": "départ ou nomination de dirigeants",
  "7.01": "communication financière",
  "8.01": "autres événements",
};
const FORMS: Record<string, string> = { "10-K": "rapport annuel", "10-Q": "rapport trimestriel", "6-K": "communiqué (société étrangère)", "20-F": "rapport annuel (société étrangère)" };

export type CompanyTicker = { cik_str: number; ticker: string; title: string };

/** Nom normalisé sans lettres isolées (« N.V. » devient « n v » une fois normalisé). */
const SUFFIXES = new Set(["inc", "corp", "corporation", "company", "co", "ltd", "limited", "llc", "plc", "nv", "sa", "se", "ag", "the", "holdings", "holding", "group", "groupe", "de", "cv"]);
const keyOf = (name: string) => fold(name.replace(/\([^)]*\)/g, " ")).trim().split(" ").filter((w) => w.length > 1 && !SUFFIXES.has(w)).join(" ") || null;

/**
 * Sociétés de la liste SEC portant le nom d'un fournisseur ou d'une entreprise suivie (fonction pure, testée) : nom
 * identique, ou nom SEC qui commence par le nom saisi (« LyondellBasell » → « LyondellBasell Industries N.V. »),
 * sauf pour un nom trop court ou trop courant, qui doit être identique.
 */
export function matchCiks(tickers: CompanyTicker[], names: string[]): Map<number, string> {
  const pairs = names.map((n) => [keyOf(n), n.trim()] as const).filter((p): p is readonly [string, string] => !!p[0]);
  const wanted = pairs.map((p) => p[0]);
  const askedBy = new Map(pairs.map(([k, n]) => [k.replace(/ /g, ""), n]));
  // Comparaison aussi sans espaces (constaté le 02/11/2026 : « Exxon Mobil » saisi, « ExxonMobil Holdings Corp » à la SEC).
  const compact = (k: string) => k.replace(/ /g, "");
  const exact = new Set(wanted.map(compact));
  const prefixes = wanted.filter((k) => !isAmbiguous(k) && compact(k).length >= 6).map(compact);
  const out = new Map<number, string>();
  for (const t of tickers) {
    const key = keyOf(t.title);
    if (!key || out.has(t.cik_str)) continue;
    const c = compact(key);
    const hit = exact.has(c) ? c : prefixes.find((p) => c.startsWith(p));
    if (!hit) continue;
    // Le nom saisi par le client est repris s'il diffère du nom SEC : le rapprochement des titres se fait sur lui.
    const asked = askedBy.get(hit);
    out.set(t.cik_str, asked && keyOf(asked) !== key ? `${t.title} (${asked})` : t.title);
  }
  return out;
}

type Recent = { accessionNumber: string[]; filingDate: string[]; form: string[]; primaryDocument: string[]; items?: string[]; primaryDocDescription?: string[] };
export type EdgarArticle = { title: string; url: string; published_at: string; domain: string; language: string; source_name: string };

/** Dépôts récents d'une société → articles (fonction pure, testée) : nom de la société en tête, rubriques traduites. */
export function parseSubmissions(cik: number, name: string, recent: Recent, sinceIso: string): EdgarArticle[] {
  const out: EdgarArticle[] = [];
  for (let i = 0; i < recent.form.length; i++) {
    const form = recent.form[i];
    const date = recent.filingDate[i];
    if (!date || date < sinceIso.slice(0, 10)) continue;
    let what: string | null = null;
    if (form === "8-K") {
      const items = (recent.items?.[i] ?? "").split(",").map((x) => x.trim()).filter((x) => ITEM_8K[x] && x !== "9.01");
      if (!items.length) continue;
      what = `événement important (8-K) : ${items.map((x) => ITEM_8K[x]).join(", ")}`;
    } else if (FORMS[form]) what = `${FORMS[form]} (${form})`;
    if (!what) continue;
    const acc = recent.accessionNumber[i].replace(/-/g, "");
    out.push({
      title: `${name} : ${what}`.slice(0, 400),
      url: `${SEC}/Archives/edgar/data/${cik}/${acc}/${recent.primaryDocument[i]}`,
      published_at: `${date}T12:00:00Z`,
      domain: "sec.gov",
      language: "English",
      source_name: EDGAR_SOURCE,
    });
  }
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Dépôts des `days` derniers jours des sociétés cotées aux États-Unis portant le nom d'un fournisseur ou d'une entreprise suivie. */
export async function fetchEdgarFilings(names: string[], days = 14, maxCompanies = 60): Promise<{ articles: EdgarArticle[]; companies: number }> {
  if (!edgarConfigured() || !names.length) return { articles: [], companies: 0 };
  const headers = { "User-Agent": userAgent(), Accept: "application/json" };
  const res = await fetch(`${SEC}/files/company_tickers.json`, { headers, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`SEC EDGAR : HTTP ${res.status}`);
  const ciks = matchCiks(Object.values((await res.json()) as Record<string, CompanyTicker>), names);
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const articles: EdgarArticle[] = [];
  let n = 0;
  for (const [cik, title] of ciks) {
    if (n++ >= maxCompanies) break;
    await sleep(150); // bien en deçà de 10 requêtes par seconde
    const r = await fetch(`${DATA}/submissions/CIK${String(cik).padStart(10, "0")}.json`, { headers, signal: AbortSignal.timeout(30_000), cache: "no-store" });
    if (!r.ok) continue;
    const json = (await r.json()) as { filings?: { recent?: Recent } };
    if (json.filings?.recent) articles.push(...parseSubmissions(cik, title, json.filings.recent, since));
  }
  return { articles, companies: ciks.size };
}
