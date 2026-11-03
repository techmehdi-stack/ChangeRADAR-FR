import { fold, hasTerm } from "@/lib/impact/text";
import { SECTORS } from "@/lib/labels";
import { analyzeTitle } from "@/lib/supplier-intel/rules";
import { PRESS_TERMS, relevantTitle } from "./sources";
import type { NewsQuery } from "./newsapi-ai";

/**
 * Actualité du secteur d'activité : une recherche par secteur (français et anglais, dans le titre), pour chacun des
 * secteurs de ChangeRadar. Seuls les secteurs des espaces existants sont interrogés (budget de requêtes). Termes
 * choisis pour viser l'actualité économique du métier, pas les produits (« carmakers » plutôt que « cars »).
 */
export const SECTOR_NEWS: Record<string, string[]> = {
  "Automobile": ["industrie automobile", "équipementier automobile", "automotive industry", "carmakers", "auto suppliers"],
  "Aéronautique et défense": ["aéronautique", "industrie de défense", "aerospace industry", "defence industry", "defense contractors"],
  "Agroalimentaire": ["agroalimentaire", "filière céréalière", "coopératives agricoles", "food industry", "food manufacturers"],
  // Élargi le 03/11/2026 : sur 48 heures, les seules expressions « plasturgie », « industrie chimique » ne ramenaient
  // qu'un article (indien, donc écarté). Objectif : tout ce qui touche au plastique (innovations, projets, marchés).
  "Chimie et plasturgie": ["plasturgie", "plasturgiste", "plastique", "plastiques", "bioplastique", "polymères", "polypropylène", "polyéthylène", "thermoplastique", "industrie chimique", "emballage plastique", "chemical industry", "plastics industry", "bioplastics", "petrochemical"],
  "Métallurgie et mécanique": ["métallurgie", "sidérurgie", "fonderie", "steelmakers", "metalworking"],
  "Équipements industriels": ["machines-outils", "biens d'équipement", "industrial machinery", "machine tools", "capital goods"],
  "Électronique et électrique": ["semi-conducteurs", "composants électroniques", "semiconductor industry", "chipmakers", "electronics makers"],
  "Textile": ["industrie textile", "filière textile", "textile industry", "apparel makers", "garment industry"],
  "Matériaux et construction": ["BTP", "matériaux de construction", "construction industry", "building materials", "housing starts"],
  "Énergie": ["secteur de l'énergie", "prix de l'énergie", "fournisseurs d'énergie", "energy sector", "energy crisis"],
  "Pharmacie et santé": ["industrie pharmaceutique", "dispositifs médicaux", "pénurie de médicaments", "pharmaceutical industry", "drugmakers"],
  "Logistique et transport": ["transport routier", "logistique", "fret", "freight rates", "shipping lines", "trucking"],
  "Autre industrie": ["industrie française", "réindustrialisation", "manufacturing PMI", "factory output", "industrial production"],
};

/**
 * Rubriques de l'onglet « Votre secteur » (fonction pure, testée), d'après la source et le titre. Par défaut : marchés
 * et matières (prix, capacités, tendances).
 */
export const SECTOR_CATEGORIES = { innovation: "Innovation", projets: "Projets et investissements", marches: "Marchés et matières", difficultes: "Difficultés et fermetures" } as const;
export type SectorCategory = keyof typeof SECTOR_CATEGORIES;
const INNOVATION_TERMS = ["innovation", "innove", "innovant", "brevet", "recherche", "biosource", "bioplastique", "recyclage", "recycle", "recyclable", "start up", "startup", "nouveau materiau", "nouvelle technologie", "breakthrough", "patent", "bioplastics", "recycling"];

export function sectorCategory(a: { title: string; source: string }): SectorCategory {
  if (a.source === "epo") return "innovation";
  if (a.source === "bodacc") return "difficultes";
  const r = analyzeTitle(a.title);
  if (["procedure_collective", "fermeture_site", "difficultes", "social", "sinistre"].includes(r.type)) return "difficultes";
  const t = ` ${fold(a.title)} `;
  if (r.domain === "technologie_innovation" || INNOVATION_TERMS.some((x) => hasTerm(t, x))) return "innovation";
  if (["investissements", "fusions_acquisitions", "clients_contrats"].includes(r.domain)) return "projets";
  return "marches";
}

/** Identifiant de rattachement d'un article au secteur (`press_articles.material_id`). */
export const sectorKey = (sector: string) => `_sector:${fold(sector).trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
/** Secteur de la liste ; un secteur saisi hors liste (anciens espaces : « Industrie manufacturière ») → « Autre industrie ». */
export const sectorOf = (industry: string | null | undefined): string | null =>
  !industry?.trim() ? null : SECTORS.includes(industry) && SECTOR_NEWS[industry] ? industry : "Autre industrie";

export function sectorQueries(industries: Array<string | null>): NewsQuery[] {
  const sectors = [...new Set(industries.map(sectorOf).filter((s): s is string => !!s))];
  return sectors.map((s) => ({ id: `secteur:${sectorKey(s).slice(8)}`, keywords: SECTOR_NEWS[s], assign: () => [sectorKey(s)] }));
}

/**
 * Géopolitique → matières dont le prix ou l'approvisionnement peut en être affecté. Deux règles, valables pour tous
 * les secteurs : une zone ou une organisation connue (mer Noire → blé ; OPEP → pétrole et plastiques, qui en sont
 * issus), et toute matière citée dans le titre (« droits de douane sur l'acier » → acier).
 */
export const GEO_LINKS: Array<{ terms: string[]; materials: string[] }> = [
  { terms: ["mer Noire", "Black Sea", "corridor céréalier", "grain corridor"], materials: ["ble"] },
  { terms: ["OPEP", "OPEC", "OPEC+"], materials: ["brent", "plastiques_primaires", "pe", "pp"] },
  { terms: ["détroit d'Ormuz", "Strait of Hormuz", "Hormuz"], materials: ["brent", "gaz_naturel"] },
  { terms: ["mer Rouge", "Red Sea", "Houthi", "Houthis", "canal de Suez", "Suez Canal"], materials: ["brent"] },
  { terms: ["terres rares", "rare earths", "rare earth", "gallium", "germanium", "graphite"], materials: ["composants_elec", "piles_batteries"] },
  { terms: ["gaz russe", "Russian gas", "Gazprom"], materials: ["gaz_naturel", "electricite_gaz"] },
  { terms: ["diesel", "gazole", "gasoil", "carburants", "fuel exports"], materials: ["brent"] },
];

/**
 * Faux sens des termes géopolitiques, constatés sur la collecte du 01/11/2026 : « sanctions » d'un juge dans un procès
 * en diffamation, « tariffs » dans la chronique d'une boucherie.
 */
const GEO_NOISE = /\b(lawsuit|defamation|judge|court|jury|butcher|cheeses?|recipe|restaurant)\b/;
export const geoRelevant = (title: string) => !GEO_NOISE.test(fold(title));

export function geoMaterials(title: string): string[] {
  const t = fold(title);
  const out = new Set<string>();
  for (const l of GEO_LINKS) if (l.terms.some((x) => hasTerm(t, x))) l.materials.forEach((m) => out.add(m));
  for (const m of Object.keys(PRESS_TERMS)) if (relevantTitle(m, title)) out.add(m);
  return [...out];
}
