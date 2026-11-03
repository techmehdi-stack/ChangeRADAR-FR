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
  "Automobile": ["industrie automobile", "constructeur automobile", "équipementier automobile", "véhicules électriques", "gigafactory", "automotive industry", "carmakers", "auto suppliers", "electric vehicles"],
  "Aéronautique et défense": ["aéronautique", "aérospatial", "sous-traitant aéronautique", "industrie de défense", "armement", "aerospace industry", "defence industry", "defense contractors"],
  "Agroalimentaire": ["agroalimentaire", "industrie alimentaire", "céréales", "moisson", "meunerie", "filière laitière", "filière viande", "sucrerie", "coopératives agricoles", "food industry", "food manufacturers", "grain market"],
  // Élargi le 03/11/2026 : sur 48 heures, les seules expressions « plasturgie », « industrie chimique » ne ramenaient
  // qu'un article (indien, donc écarté). Objectif : tout ce qui touche au plastique (innovations, projets, marchés).
  "Chimie et plasturgie": ["plasturgie", "plasturgiste", "plastique", "plastiques", "bioplastique", "polymères", "polypropylène", "polyéthylène", "thermoplastique", "industrie chimique", "emballage plastique", "chemical industry", "plastics industry", "bioplastics", "petrochemical"],
  // Métaux stratégiques (cobalt, lithium, terres rares…) : pas de série de prix officielle gratuite dans le catalogue,
  // suivis ici par la presse du secteur.
  "Métallurgie et mécanique": ["métallurgie", "sidérurgie", "fonderie", "aciérie", "usinage", "cobalt", "lithium", "terres rares", "titane", "métaux critiques", "steelmakers", "metalworking", "critical minerals"],
  "Équipements industriels": ["machines-outils", "biens d'équipement", "robotique industrielle", "automatisme", "maintenance industrielle", "industrial machinery", "machine tools", "capital goods", "industrial automation"],
  "Électronique et électrique": ["semi-conducteurs", "composants électroniques", "câbles électriques", "câblerie", "transformateurs", "cobalt", "lithium", "semiconductor industry", "chipmakers", "electronics makers", "power cables"],
  "Textile": ["industrie textile", "filière textile", "habillement", "textile technique", "textile recyclé", "textile industry", "apparel makers", "garment industry"],
  "Matériaux et construction": ["BTP", "bâtiment", "travaux publics", "matériaux de construction", "ciment", "béton", "logements neufs", "rénovation énergétique", "construction industry", "building materials", "housing starts"],
  "Énergie": ["secteur de l'énergie", "prix de l'énergie", "fournisseurs d'énergie", "éolien", "photovoltaïque", "hydrogène", "raffinerie", "energy sector", "energy crisis", "renewable energy"],
  "Pharmacie et santé": ["industrie pharmaceutique", "dispositifs médicaux", "pénurie de médicaments", "biotechnologie", "pharmaceutical industry", "drugmakers", "medical devices"],
  "Logistique et transport": ["transport routier", "logistique", "fret", "entrepôt", "transporteur", "transport maritime", "transport ferroviaire", "freight rates", "shipping lines", "trucking", "supply chain"],
  "Autre industrie": ["industrie française", "réindustrialisation", "relocalisation", "usine", "manufacturing PMI", "factory output", "industrial production"],
  "Environnement, eau et déchets": ["gestion des déchets", "recyclage", "traitement de l'eau", "assainissement", "dépollution", "économie circulaire", "waste management", "water utilities"],
  "Agriculture et pêche": ["agriculteurs", "exploitants agricoles", "éleveurs", "viticulture", "maraîchers", "pêcheurs", "aquaculture", "filière bois", "semences", "engrais", "farmers", "fisheries"],
  "Commerce et distribution": ["grande distribution", "commerce de détail", "enseignes", "commerce de gros", "e-commerce", "centrale d'achat", "pouvoir d'achat", "retailers", "wholesale"],
  "Hôtellerie, restauration et tourisme": ["hôtellerie", "restauration", "restaurateurs", "hôteliers", "boulangerie", "tourisme", "fréquentation touristique", "hospitality industry", "restaurant industry"],
  "Numérique et télécoms": ["éditeur de logiciels", "cybersécurité", "intelligence artificielle", "cloud", "ESN", "télécoms", "fibre optique", "data center", "software industry", "cybersecurity"],
  "Conseil et services aux entreprises": ["cabinet de conseil", "experts-comptables", "cabinets d'avocats", "intérim", "recrutement", "services aux entreprises", "ingénierie", "consulting industry"],
  "Finance et assurance": ["assureurs", "courtiers", "banques françaises", "fintech", "gestion d'actifs", "crédit aux entreprises", "insurance industry", "asset managers"],
  "Immobilier": ["marché immobilier", "promoteurs immobiliers", "agences immobilières", "syndics", "copropriété", "immobilier d'entreprise", "taux immobiliers", "real estate market"],
  "Santé et action sociale": ["hôpitaux", "cliniques privées", "Ehpad", "médecins libéraux", "pharmaciens", "aide à domicile", "crèches", "healthcare providers", "nursing homes"],
  "Éducation et formation": ["formation professionnelle", "apprentissage", "Qualiopi", "enseignement supérieur privé", "écoles privées", "CPF", "edtech", "vocational training"],
  "Communication et médias": ["agences de communication", "marché publicitaire", "publicité", "médias", "audiovisuel", "influenceurs", "événementiel", "advertising industry"],
  "Culture, sport et loisirs": ["spectacle vivant", "cinéma français", "industrie musicale", "parcs de loisirs", "salles de sport", "jeux vidéo", "billetterie", "video game industry"],
  "Services et artisanat de proximité": ["artisans", "artisanat", "CMA", "coiffeurs", "garagistes", "petits commerces", "métiers d'art", "pressing", "fleuristes"],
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

/** Recherche d'un secteur : une fois par jour (plusieurs requêtes par secteur, pour trois passages quotidiens). */
export const sectorSearchDue = (lastIso: string | undefined, now = new Date()) => !lastIso || now.getTime() - new Date(lastIso).getTime() > 20 * 3_600_000;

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
