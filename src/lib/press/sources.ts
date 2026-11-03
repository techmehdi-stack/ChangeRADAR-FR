import { fold, hasTerm } from "@/lib/impact/text";
import { EVENT_EXCLUDE } from "@/lib/prices/catalog";

/**
 * Onglet « Presse » et actualité des matières : uniquement des sources dont la RÉUTILISATION est autorisée
 * (conditions lues le 01/11/2026) :
 * - GDELT Project (presse mondiale, NON vérifiée) : réutilisation libre, y compris commerciale, avec citation ;
 *   débit très limité (refus fréquents) ;
 * - communiqués de la Commission européenne : licence CC BY 4.0 (citation obligatoire) ;
 * - « Today in Energy » de l'agence américaine de l'énergie (EIA) : domaine public.
 * Écartés : Recyclage Récupération (reproduction interdite sans autorisation écrite), Connaissance des Énergies
 * (dépêches AFP, usage commercial interdit), Plastics Today (conditions inaccessibles).
 * Seuls le titre, le média, la date et le lien sont conservés : jamais le contenu.
 */
const GDELT_URL = process.env.GDELT_DOC_URL || "https://api.gdeltproject.org/api/v2/doc/doc";

export type PressSource = "gdelt" | "commission_ue" | "eia" | "newsapi_ai" | "newsdata" | "bodacc";
export type PressArticle = { material_id: string; url: string; title: string; domain: string | null; language: string | null; source: PressSource; seen_at: string };
/** Élément de l'onglet « Presse » sans matière précise. */
export const GENERAL = "_general";

export const OFFICIAL_FEEDS: Array<{ source: "commission_ue" | "eia"; url: string; domain: string; language: string }> = [
  { source: "commission_ue", url: process.env.EC_PRESS_FEED || "https://ec.europa.eu/commission/presscorner/api/rss?language=fr", domain: "ec.europa.eu", language: "French" },
  { source: "eia", url: process.env.EIA_FEED || "https://www.eia.gov/rss/todayinenergy.xml", domain: "eia.gov", language: "English" },
];

/** Termes de recherche par matière (anglais et français), limités aux matières dont la presse parle. */
export const PRESS_TERMS: Record<string, string[]> = {
  plastiques_primaires: ["plastic resin", "plastics industry", "plasturgie"],
  pvc: ["polyvinyl chloride", "PVC", "polychlorure de vinyle"],
  pe: ["polyethylene", "polyéthylène"], pp: ["polypropylene", "polypropylène"],
  pet: ["PET resin", "polyethylene terephthalate", "PET recyclé"], styreniques: ["polystyrene", "polystyrène", "ABS resin"],
  acier: ["steel", "acier", "sidérurgie"], aluminium: ["aluminium", "aluminum"], cuivre: ["copper", "cuivre"],
  nickel: ["nickel"], zinc: ["zinc"], minerai_fer: ["iron ore", "minerai de fer"],
  brent: ["crude oil", "Brent", "pétrole brut"], gaz_naturel: ["natural gas", "LNG", "gaz naturel"],
  electricite_gaz: ["electricity prices", "power prices", "prix de l'électricité"],
  emballages_carton: ["containerboard", "corrugated packaging", "carton ondulé"], pate_papier: ["wood pulp", "pâte à papier"],
  bois_charpente: ["lumber", "sawmill", "scierie"], ciment: ["cement", "ciment"], caoutchouc_naturel: ["natural rubber", "caoutchouc naturel"],
  ble: ["wheat", "blé"], sucre: ["sugar", "sucre"], cacao: ["cocoa", "cacao"], cafe: ["coffee", "café"], coton: ["cotton", "coton"],
  composants_elec: ["semiconductor", "semi-conducteurs", "chip shortage"], piles_batteries: ["lithium", "battery materials"],
  // Élargi le 03/11/2026 aux matières qui n'avaient pas de presse (variantes de prix d'une même matière exceptées).
  plomb: ["plomb", "lead smelter"], etain: ["étain", "tin prices"], tubes_acier: ["tubes d'acier", "steel pipe"], fonderie: ["fonderie", "foundry"],
  pc: ["polycarbonate"], pa: ["polyamide", "nylon"], pom: ["polyoxymethylene", "polyacétal"], pu: ["polyurethane", "polyuréthane"], acryliques: ["acrylic resin", "résine acrylique"],
  epoxy: ["epoxy resin", "résine époxy"], silicones: ["silicone"], emballages_plastique: ["emballage plastique", "plastic packaging"], pieces_plastique: ["injection plastique", "plastic injection"],
  caoutchouc_synth: ["synthetic rubber", "caoutchouc synthétique"], chimie_organique: ["pétrochimie", "petrochemical"], peintures: ["peintures", "paint makers", "coatings"],
  pneumatiques: ["pneumatique", "tire maker", "tyre maker"], gazole: ["gazole", "diesel prices"], raffinage: ["raffinerie", "refinery"], papier_carton: ["papier carton", "paperboard"],
  panneaux_bois: ["panneaux de bois", "plywood"], verre_plat: ["verre plat", "float glass"], verre_creux: ["verrerie", "glass packaging"], structures_metal: ["charpente métallique", "structural steel"],
  cartes_elec: ["circuits imprimés", "printed circuit"], cables: ["câble électrique", "câbles électriques", "power cable"], moteurs_elec: ["moteurs électriques", "electric motors", "transformateur"],
  usinage: ["usinage", "machining"], outillage: ["outillage", "machine tools"], transmission: ["roulements", "bearings"], pieces_auto: ["équipementier automobile", "auto parts"],
  orge_fourragere: ["orge", "barley"], orge_brasserie: ["orge brassicole", "malting barley"], ble_dur: ["blé dur", "durum"], mais: ["maïs", "maize", "corn prices"], soja: ["soja", "soybeans"],
  viandes: ["viande", "meat prices", "abattoir"], lait: ["lait", "dairy"], farines: ["farine", "meunerie"], tissus: ["tissus", "textile fabric"],
};
/**
 * Requêtes GDELT GROUPÉES (constaté le 01/11/2026) : une requête par matière (27) est refusée par le débit de GDELT,
 * et une requête de près de 300 caractères est rejetée (« too short or too long »). Six requêtes courtes par jour,
 * 250 articles chacune, réparties ensuite entre les matières d'après le titre.
 */
export const PRESS_GROUPS: Array<{ id: string; terms: string[]; materials: string[] }> = [
  { id: "plastiques", terms: ["PVC", "polyethylene", "polypropylene", "polystyrene", "plasturgie"], materials: ["pvc", "pe", "pp", "pet", "styreniques", "plastiques_primaires"] },
  { id: "metaux", terms: ["steel", "acier", "aluminium", "aluminum", "copper", "nickel", "iron ore"], materials: ["acier", "aluminium", "cuivre", "nickel", "zinc", "minerai_fer"] },
  { id: "energie", terms: ["crude oil", "natural gas", "LNG", "electricity prices", "power prices"], materials: ["brent", "gaz_naturel", "electricite_gaz"] },
  { id: "papier_bois", terms: ["containerboard", "wood pulp", "lumber", "cement", "carton ondulé"], materials: ["emballages_carton", "pate_papier", "bois_charpente", "ciment"] },
  { id: "agricole", terms: ["wheat", "sugar", "cocoa", "coffee", "cotton", "natural rubber"], materials: ["ble", "sucre", "cacao", "cafe", "coton", "caoutchouc_naturel"] },
  { id: "electronique", terms: ["semiconductor", "lithium", "chip shortage"], materials: ["composants_elec", "piles_batteries"] },
];
/** Ce qui fait bouger un prix (liste courte : la longueur des requêtes est limitée). */
const CONTEXT = ["price", "prices", "prix", "shortage", "tariff", "plant"];
export const MAX_QUERY_LENGTH = 200;
/**
 * Bruit constaté le 01/11/2026 : comptes rendus financiers et chroniques boursières (« Sensex falls », « FPIs withdraw »,
 * « Upcoming IPO GMP »), contenus de consommation (« toolbox rivals… for less »).
 */
const FINANCE_NOISE = /\b(earnings call|transcript|stock|stocks|shares|dividend|price target|morningstar|analyst rating|q[1-4] \d{4}|sensex|nifty|fpis?|equities|ipo|gmp|market triggers|stock market|investors? guide|toolbox|for less|best deals?|review)\b/;
/**
 * Pays des médias retenus (champ « sourcecountry » de GDELT) : Europe, Amérique du Nord et grands pays producteurs.
 * Constaté : la presse anglophone indienne domine les résultats avec des chroniques boursières locales.
 */
const COUNTRIES = new Set(["France", "Belgium", "Switzerland", "Luxembourg", "Canada", "United States", "United Kingdom", "Ireland", "Germany", "Netherlands", "Italy", "Spain", "Portugal", "Austria", "Sweden", "Norway", "Finland", "Denmark", "Poland", "Australia", "Chile", "Peru", "Brazil", "South Africa", "Japan", "Singapore"]);

const quote = (t: string) => (/\s|-|'/.test(t) ? `"${t.replace(/"/g, "")}"` : t);
export function gdeltQuery(groupId: string): string | null {
  const g = PRESS_GROUPS.find((x) => x.id === groupId);
  if (!g) return null;
  return `(${g.terms.map(quote).join(" OR ")}) (${CONTEXT.map(quote).join(" OR ")}) (sourcelang:english OR sourcelang:french)`;
}

/** Garde un article si son TITRE cite la matière (et pas un terme d'exclusion) et n'est pas un contenu financier. */
export function relevantTitle(materialId: string, title: string): boolean {
  const t = fold(title);
  const terms = PRESS_TERMS[materialId] ?? [];
  return terms.some((x) => hasTerm(t, x)) && !(EVENT_EXCLUDE[materialId] ?? []).some((x) => hasTerm(t, x)) && !FINANCE_NOISE.test(t);
}

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/\s([,:;!?.])/g, "$1").trim().slice(0, 400);
const gdeltDate = (s: string | undefined) => {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(s ?? "");
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : null;
};

type GdeltArticle = { url?: string; title?: string; seendate?: string; domain?: string; language?: string; sourcecountry?: string };

/** Réponse GDELT → articles retenus, répartis entre les matières du groupe d'après le titre (fonction pure, testée). */
export function parseGdelt(materialIds: string[], json: { articles?: GdeltArticle[] }): PressArticle[] {
  const out: PressArticle[] = [];
  const seenTitles = new Set<string>();
  for (const a of json.articles ?? []) {
    const seen = gdeltDate(a.seendate);
    if (!a.url || !/^https?:\/\//.test(a.url) || !a.title || !seen) continue;
    if (a.language && !/^(english|french)$/i.test(a.language)) continue;
    if (a.sourcecountry && !COUNTRIES.has(a.sourcecountry)) continue;
    const title = clean(a.title);
    const key = fold(title).trim();
    if (seenTitles.has(key)) continue; // même dépêche reprise par plusieurs sites
    seenTitles.add(key);
    for (const materialId of materialIds) {
      if (relevantTitle(materialId, title)) out.push({ material_id: materialId, url: a.url, title, domain: a.domain ?? null, language: a.language ?? null, source: "gdelt", seen_at: seen });
    }
  }
  return out;
}

export class RateLimited extends Error {}

export async function fetchGdelt(groupId: string): Promise<PressArticle[]> {
  const q = gdeltQuery(groupId);
  const g = PRESS_GROUPS.find((x) => x.id === groupId);
  if (!q || !g) return [];
  const params = new URLSearchParams({ query: q, mode: "artlist", maxrecords: "250", format: "json", timespan: "7d", sort: "datedesc" });
  // 90 s : une réponse de 250 articles dépasse parfois 40 s (constaté : « fetch failed »).
  const res = await fetch(`${GDELT_URL}?${params}`, { headers: { "User-Agent": "ChangeRadar/1.0 (veille industrielle)" }, signal: AbortSignal.timeout(90_000), cache: "no-store" });
  if (res.status === 429) throw new RateLimited("GDELT : trop de requêtes, nouvel essai plus tard.");
  if (!res.ok) throw new Error(`GDELT : HTTP ${res.status}`);
  const text = await res.text();
  // GDELT répond parfois en texte (requête trop courte, mot vide) : aucun article plutôt qu'une erreur.
  if (!text.trim().startsWith("{")) {
    if (/too short or too long/i.test(text)) throw new Error(`GDELT : requête rejetée (${q.length} caractères).`);
    return [];
  }
  return parseGdelt(g.materials, JSON.parse(text));
}

/**
 * Actualité d'un secteur sur GDELT, en complément de NewsData.io : 30 jours d'historique, gratuit et autorisé en usage
 * commercial, là où l'offre gratuite de NewsData.io s'arrête à 48 heures. Filtres : langue, pays, contenu financier ;
 * le titre doit citer un terme du secteur (GDELT cherche aussi dans le corps des articles).
 */
export function gdeltSectorQuery(keywords: string[]): string {
  const terms: string[] = [];
  for (const k of keywords) if ([...terms, quote(k)].join(" OR ").length <= MAX_QUERY_LENGTH - 60) terms.push(quote(k));
  return `(${terms.join(" OR ")}) (sourcelang:english OR sourcelang:french)`;
}

export function parseGdeltSector(sectorId: string, keywords: string[], json: { articles?: GdeltArticle[] }): PressArticle[] {
  const out: PressArticle[] = [];
  const seen = new Set<string>();
  for (const a of json.articles ?? []) {
    const when = gdeltDate(a.seendate);
    if (!a.url || !/^https?:\/\//.test(a.url) || !a.title || !when) continue;
    if (a.language && !/^(english|french)$/i.test(a.language)) continue;
    if (a.sourcecountry && !COUNTRIES.has(a.sourcecountry)) continue;
    const title = clean(a.title);
    const key = fold(title).trim();
    if (seen.has(key) || FINANCE_NOISE.test(key) || /arts plastiques|chirurgie|market (size|share|report|research)/.test(key)) continue;
    if (!keywords.some((k) => hasTerm(` ${key} `, k))) continue;
    seen.add(key);
    out.push({ material_id: sectorId, url: a.url, title, domain: a.domain ?? null, language: a.language ?? null, source: "gdelt", seen_at: when });
  }
  return out;
}

export async function fetchGdeltSector(sectorId: string, keywords: string[]): Promise<PressArticle[]> {
  const params = new URLSearchParams({ query: gdeltSectorQuery(keywords), mode: "artlist", maxrecords: "150", format: "json", timespan: "30d", sort: "datedesc" });
  const res = await fetch(`${GDELT_URL}?${params}`, { headers: { "User-Agent": "ChangeRadar/1.0 (veille industrielle)" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
  if (res.status === 429) throw new RateLimited("GDELT : trop de requêtes, nouvel essai plus tard.");
  if (!res.ok) throw new Error(`GDELT : HTTP ${res.status}`);
  const text = await res.text();
  return text.trim().startsWith("{") ? parseGdeltSector(sectorId, keywords, JSON.parse(text)) : [];
}

const tag = (item: string, name: string) => {
  const m = new RegExp(`<${name}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`).exec(item);
  return m ? m[1].replace(/&amp;/g, "&").replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim() : null;
};

/**
 * Communiqués de la Commission retenus pour une PME industrielle (constaté le 01/11/2026 : la plupart portent sur des
 * sommets ou la santé) : commerce, industrie, énergie, matières, concurrence et réglementation des entreprises.
 */
const EC_INDUSTRY = ["commerce", "commercial", "trade", "droits de douane", "tariff", "antidumping", "anti dumping", "sanctions", "industrie", "industrial", "industry",
  "energie", "energy", "electricite", "gaz", "acier", "steel", "aluminium", "chimique", "chemicals", "matieres premieres", "raw materials", "emballages", "packaging",
  "aides d etat", "state aid", "concurrence", "competition", "entreprises", "pme", "smes", "marche interieur", "single market", "carbone", "cbam", "decarbonation", "batteries", "semi conducteurs", "chips"];

/**
 * Flux RSS officiel → un élément « général » pour l'onglet Presse, plus un élément par matière citée dans le titre
 * (fonction pure, testée).
 */
export function parseFeed(xml: string, feed: (typeof OFFICIAL_FEEDS)[number]): PressArticle[] {
  const out: PressArticle[] = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const raw = tag(m[0], "title");
    const link = tag(m[0], "link");
    const date = tag(m[0], "pubDate") ?? tag(m[0], "dc:date");
    const seen = date ? new Date(date.replace(/\s+/g, " ").replace(/ (EST|EDT)$/, (z) => (z === " EST" ? " -0500" : " -0400"))) : null;
    if (!raw || !link || !/^https?:\/\//.test(link) || !seen || Number.isNaN(seen.getTime())) continue;
    const title = clean(raw);
    const base = { url: link, title, domain: feed.domain, language: feed.language, source: feed.source, seen_at: seen.toISOString() };
    const materials = Object.keys(PRESS_TERMS).filter((materialId) => relevantTitle(materialId, title));
    const folded = fold(title);
    if (feed.source === "commission_ue" && !materials.length && !EC_INDUSTRY.some((t) => hasTerm(folded, t))) continue;
    out.push({ ...base, material_id: GENERAL });
    for (const materialId of materials) out.push({ ...base, material_id: materialId });
  }
  return out;
}

export async function fetchOfficialFeeds(): Promise<{ articles: PressArticle[]; errors: string[] }> {
  const articles: PressArticle[] = [];
  const errors: string[] = [];
  for (const feed of OFFICIAL_FEEDS) {
    try {
      const res = await fetch(feed.url, { headers: { "User-Agent": "ChangeRadar/1.0 (veille industrielle)" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      articles.push(...parseFeed(await res.text(), feed));
    } catch (e) {
      errors.push(`${feed.source} : ${(e as Error).message}`);
    }
  }
  return { articles, errors };
}
