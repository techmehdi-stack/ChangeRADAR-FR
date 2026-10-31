import { fold, hasTerm, significantWords } from "@/lib/impact/text";
import { detectThemes } from "@/lib/impact/analyze";
import { COUNTRY_LABEL } from "@/lib/labels";
import type { Analysis, Criterion, Dimension, EventInput, Level, MatchLevel, MatchedEntity, OrgContext } from "./types";
import { PROFILE_RECOMMENDATION, hasProfileData, matchProfile } from "./profile";

/** Version du moteur : stockée avec chaque analyse pour pouvoir rejouer ou comparer les calculs. */
// v2 : plafond du score selon la qualité du rapprochement (SCORE_CAP).
// v3 : libellé de plusieurs mots évoqué seulement si deux mots significatifs au moins sont présents ;
//      « forte » pour un article décrit dans un texte qui vise le secteur de l'entreprise, dans sa zone.
// v4 : rapprochement par le profil de veille (thèmes suivis, effectif, convention collective, ICPE…).
// v5 : conventions collectives (KALI) et doctrine fiscale (BOFiP) rapprochées par le profil seulement ;
//      convention identifiée par son IDCC quand le texte le cite ; accord non étendu en « forte ».
// v6 : seuils d'effectif écrits en toutes lettres ; fichiers de l'administration exclus du droit des affaires.
export const ENGINE_VERSION = 6;

/** Sources dont l'applicabilité ne dépend que du profil (voir matchEntities). */
const PROFILE_ONLY_SOURCES = new Set(["kali", "bofip"]);

/** Pondérations du cahier des charges V1.0 (§5). */
export const WEIGHTS = { severity: 0.25, exposure: 0.3, urgency: 0.2, operational: 0.15, confidence: 0.1 } as const;

const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
const RANK: Record<MatchLevel, number> = { exacte: 3, forte: 2, potentielle: 1, non_etablie: 0 };
const LEVEL_POINTS: Record<MatchLevel, number> = { exacte: 100, forte: 70, potentielle: 35, non_etablie: 0 };
const CONFIDENCE_FACTOR: Record<MatchLevel, number> = { exacte: 1, forte: 0.85, potentielle: 0.6, non_etablie: 0.4 };
/** Score maximal selon la meilleure correspondance : « Faible » sans lien, « Modéré » avec un seul indice. */
export const SCORE_CAP: Record<MatchLevel, number> = { exacte: 100, forte: 100, potentielle: 49, non_etablie: 24 };
const CRIT_WEIGHT: Record<string, number> = { haute: 1, moyenne: 0.75, faible: 0.5 };
const STRAT_BONUS: Record<string, number> = { strategique: 0.25, important: 0.1, standard: 0 };

export function levelOf(score: number): Level {
  if (score >= 75) return "critique";
  if (score >= 50) return "eleve";
  if (score >= 25) return "modere";
  return "faible";
}
export const LEVEL_LABEL: Record<Level, string> = { faible: "Faible", modere: "Modéré", eleve: "Élevé", critique: "Critique" };

const countryName = (c: string) => (c === "EU" ? "l'Union européenne" : COUNTRY_LABEL[c] ?? c);
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * Pays TIERS cités par l'événement (hors UE et hors pays de l'entreprise) : seule une origine dans
 * ces pays est significative. Un texte européen qui cite la France ou l'Espagne (indication
 * géographique, nomination…) ne dit rien de l'origine des marchandises : sinon, faux positifs massifs
 * (constaté sur les données réelles EUR-Lex).
 */
function citedCountries(e: EventInput, orgCountry: string): Set<string> {
  return new Set(e.countries.filter((c) => c !== "EU" && !EU.has(c) && c !== orgCountry));
}

/**
 * Libellé (nom, catégorie) évoqué par le texte de l'événement : le libellé entier, ou — pour un libellé
 * de plusieurs mots — au moins deux de ses mots significatifs. Un mot isolé d'un long libellé
 * (« matière », « contact ») ne suffit pas : constaté sur données réelles, il rapprochait un article
 * « matière plastique au contact des denrées alimentaires » de décisions de politique étrangère.
 */
export function termHit(folded: string, label: string | null): string | null {
  if (!label) return null;
  if (fold(label).trim().length >= 4 && hasTerm(folded, label)) return label;
  const words = [...new Set(significantWords(label).filter((w) => w.length >= 5))];
  const found = words.filter((w) => hasTerm(folded, w));
  if (words.length <= 1) return found[0] ?? null;
  // Au moins deux mots et au moins la moitié du libellé : « matière plastique » seuls ne désignent pas
  // « matière plastique au contact des denrées alimentaires » dans un texte sur le PVC.
  return found.length >= Math.max(2, Math.ceil(words.length / 2)) ? found.join(" + ") : null;
}

/**
 * Rapprochement d'un événement avec les données d'une organisation (CDC §6.3), règles explicites :
 *  - exacte : l'entité (raison sociale, référence article) est citée dans le texte ;
 *  - forte  : deux indices concordants (pays d'origine cité ET catégorie/famille citée) ;
 *  - potentielle : un seul indice (pays cité, terme de la catégorie, secteur de l'entreprise, thème) ;
 *  - non établie : aucun indice — rien n'est présenté comme concerné.
 */
export function matchEntities(e: EventInput, org: OrgContext): MatchedEntity[] {
  const text = [e.title, e.summary ?? "", e.description ?? "", e.subjects.join(" ")].join("\n");
  const folded = fold(text);
  const cited = citedCountries(e, org.country);
  const out = new Map<string, MatchedEntity>();
  const put = (m: MatchedEntity) => {
    const key = `${m.entity_type}:${m.entity_id}`;
    const prev = out.get(key);
    if (!prev || RANK[m.match_confidence] > RANK[prev.match_confidence]) out.set(key, m);
  };
  // Conventions collectives et doctrine fiscale : seul le profil les rend applicables. Un accord de branche
  // ne vise ni les fournisseurs, ni les articles, ni les processus (constaté : « emballage » rapproché d'un accord du sport).
  const profileOnly = PROFILE_ONLY_SOURCES.has(e.source_id);
  const suppliers = profileOnly ? [] : org.suppliers;
  const products = profileOnly ? [] : org.products;
  const sites = profileOnly ? [] : org.sites;
  const nodes = profileOnly ? [] : org.nodes;

  // Fournisseurs
  for (const s of suppliers) {
    const weight = (CRIT_WEIGHT[s.criticality] ?? 0.75) + (STRAT_BONUS[s.strategic_status] ?? 0);
    const base = { entity_type: "supplier" as const, entity_id: s.id, entity_label: s.name, weight };
    const nameHit = fold(s.name).trim().length >= 4 && hasTerm(folded, s.name);
    const catHit = termHit(folded, s.purchase_category);
    const countryHit = cited.has(s.country);
    if (nameHit) put({ ...base, match_method: "nom cité", match_confidence: "exacte", justification: `Raison sociale « ${s.name} » citée dans la publication.`, impact_dimensions: ["fournisseurs", "approvisionnement"] });
    else if (countryHit && catHit) put({ ...base, match_method: "pays + catégorie", match_confidence: "forte", justification: `Fournisseur situé en ${countryName(s.country)} (pays cité) et catégorie d'achat « ${s.purchase_category} » concernée (terme « ${catHit} »).`, impact_dimensions: ["fournisseurs", "approvisionnement", "financier", "geographique"] });
    else if (countryHit) put({ ...base, match_method: "pays", match_confidence: "potentielle", justification: `Fournisseur situé en ${countryName(s.country)}, pays cité par la publication ; lien avec les produits achetés non établi.`, impact_dimensions: ["fournisseurs", "geographique"] });
    else if (catHit) put({ ...base, match_method: "catégorie", match_confidence: "potentielle", justification: `Catégorie d'achat « ${s.purchase_category} » évoquée (terme « ${catHit} ») ; pays d'origine non concerné ou non précisé.`, impact_dimensions: ["fournisseurs", "approvisionnement"] });
  }

  // Secteur de l'entreprise visé par la publication, dans sa zone d'application (UE ou pays de l'entreprise).
  const sectorHit = !!org.industry && e.sectors.includes(org.industry);
  const inOrgZone = e.countries.includes(org.country) || (e.countries.includes("EU") && EU.has(org.country));

  // Articles
  const stockByProduct = new Map<string, OrgContext["stocks"]>();
  org.stocks.forEach((st) => stockByProduct.set(st.product_id, [...(stockByProduct.get(st.product_id) ?? []), st]));
  for (const p of products) {
    const weight = CRIT_WEIGHT[p.criticality] ?? 0.75;
    const base = { entity_type: "product" as const, entity_id: p.id, entity_label: `${p.reference} — ${p.name}`, weight };
    const refHit = p.reference.length >= 4 && fold(text).includes(` ${fold(p.reference).trim()} `);
    const nameHit = termHit(folded, p.name);
    const catHit = termHit(folded, p.category);
    const originHit = !!p.country_of_origin && cited.has(p.country_of_origin);
    const dims: Dimension[] = stockByProduct.has(p.id) ? ["approvisionnement", "stocks", "operationnel"] : ["approvisionnement", "operationnel"];
    if (refHit) put({ ...base, match_method: "référence citée", match_confidence: "exacte", justification: `Référence « ${p.reference} » citée dans la publication.`, impact_dimensions: dims });
    else if (originHit && (nameHit || catHit)) put({ ...base, match_method: "origine + produit", match_confidence: "forte", justification: `Origine ${countryName(p.country_of_origin!)} (pays cité) et produit évoqué (terme « ${nameHit ?? catHit} »).`, impact_dimensions: [...dims, "financier"] });
    else if ((nameHit || catHit) && sectorHit && inOrgZone) put({ ...base, match_method: "produit + secteur visé", match_confidence: "forte", justification: `Produit décrit par la publication (« ${nameHit ?? catHit} ») et secteur « ${org.industry} » visé, dans la zone d'application de l'entreprise.`, impact_dimensions: [...dims, "reglementaire"] });
    else if (originHit) put({ ...base, match_method: "origine", match_confidence: "potentielle", justification: `Article originaire de ${countryName(p.country_of_origin!)}, pays cité ; produit visé non établi.`, impact_dimensions: dims });
    else if (nameHit || catHit) put({ ...base, match_method: "produit évoqué", match_confidence: "potentielle", justification: `Terme « ${nameHit ?? catHit} » de l'article ou de sa famille présent dans la publication.`, impact_dimensions: dims });
  }

  // Sites : applicabilité géographique (texte français → sites en France ; texte UE → sites dans l'UE),
  // retenue seulement si le secteur de l'entreprise est visé ou si le pays du site est cité : sinon tout
  // texte européen désignerait tous les sites (bruit).
  for (const site of sites) {
    const inZone = (e.countries.includes("FR") && site.country === "FR") || (e.countries.includes("EU") && EU.has(site.country));
    const thirdCountry = cited.has(site.country);
    if ((inZone && sectorHit) || thirdCountry) {
      put({
        entity_type: "site", entity_id: site.id, entity_label: site.name, weight: 0.6,
        match_method: sectorHit ? "zone + secteur" : "pays tiers cité", match_confidence: "potentielle",
        justification: thirdCountry && !sectorHit
          ? `Site situé en ${countryName(site.country)}, pays cité par la publication. Effet à confirmer.`
          : `Site situé ${site.country === "FR" ? "en France" : `en ${countryName(site.country)}`}, dans la zone d'application du texte ; secteur « ${org.industry} » visé. Applicabilité à confirmer.`,
        impact_dimensions: ["reglementaire", "geographique"],
      });
    }
  }

  // Cartographie : processus et flux rapprochés par thème (moteur de la fiche d'impact).
  const themes = new Set(detectThemes(text).map((t) => t.id));
  for (const n of nodes.filter((x) => x.type === "processus" || x.type === "flux")) {
    const shared = n.themes.filter((t) => themes.has(t));
    const nameHit = termHit(folded, n.name);
    if (nameHit || shared.length) {
      put({
        entity_type: "node", entity_id: n.id, entity_label: n.name, weight: 0.6,
        match_method: nameHit ? "nom cité" : "thème", match_confidence: "potentielle",
        justification: nameHit ? `Terme « ${nameHit} » présent dans la publication.` : `Thème commun avec la publication (${shared.join(", ")}).`,
        impact_dimensions: ["operationnel"],
      });
    }
  }

  // Profil de l'entreprise : thèmes suivis, effectif, convention collective, ICPE, transport, fiscalité.
  for (const m of matchProfile(folded, e.themes ?? [], org.profile, inOrgZone, sectorHit)) put(m);

  return [...out.values()].sort((a, b) => RANK[b.match_confidence] - RANK[a.match_confidence] || b.weight - a.weight || a.entity_label.localeCompare(b.entity_label, "fr"));
}

function daysUntil(from: Date, iso: string) {
  return Math.round((new Date(iso).getTime() - from.getTime()) / 86_400_000);
}

/**
 * Score d'exposition déterministe (CDC §5) :
 * score = gravité × 0,25 + exposition × 0,30 + urgence × 0,20 + impact opérationnel × 0,15 + confiance × 0,10.
 * Si l'organisation n'a aucune donnée interne, l'analyse est « insuffisante » : aucun score n'est fabriqué.
 */
export function analyzeEvent(e: EventInput, org: OrgContext, now = new Date()): Analysis {
  const data_used = { fournisseurs: org.suppliers.length, articles: org.products.length, stocks: org.stocks.length, sites: org.sites.length, cartographie: org.nodes.length, profil: hasProfileData(org.profile) ? 1 : 0 };
  const uncertainties: string[] = [];
  const hasData = org.suppliers.length + org.products.length + org.sites.length + org.nodes.length > 0 || hasProfileData(org.profile);

  if (!hasData) {
    return {
      status: "insuffisante", score: null, level: null, severity_score: e.severity, exposure_score: null, urgency_score: null,
      operational_impact_score: null, confidence_score: null, match_level: "non_etablie", entities: [], criteria: [],
      explanation: "Analyse insuffisante : aucune donnée interne (fournisseurs, articles, sites, cartographie) n'est disponible pour mesurer l'exposition de l'entreprise.",
      uncertainties: ["Importez vos fournisseurs, articles et sites pour obtenir un score."], recommendations: [], data_used,
    };
  }

  const entities = matchEntities(e, org);
  const best: MatchLevel = entities[0]?.match_confidence ?? "non_etablie";

  // Exposition : meilleure correspondance pondérée par la criticité, + 5 par entité supplémentaire (plafond 100).
  const exposure = entities.length
    ? clamp(Math.max(...entities.map((m) => LEVEL_POINTS[m.match_confidence] * Math.min(1.25, m.weight))) + 5 * (entities.length - 1))
    : 0;

  // Urgence : délai avant la date d'effet.
  let urgency: number;
  let urgencyWhy: string;
  if (e.effective_at) {
    const d = daysUntil(now, e.effective_at);
    urgency = d <= 30 ? 100 : d <= 90 ? 70 : d <= 180 ? 50 : d <= 365 ? 30 : 15;
    urgencyWhy = d <= 0 ? `En vigueur depuis le ${e.effective_at}` : `Effet dans ${d} jour${d > 1 ? "s" : ""} (${e.effective_at})`;
  } else {
    urgency = 40;
    urgencyWhy = "Date d'effet inconnue : valeur prudente par défaut";
    uncertainties.push("Date d'effet non précisée : l'urgence est estimée.");
  }

  // Impact opérationnel : stocks tendus, articles critiques, fournisseurs stratégiques, part des achats.
  const operationalParts: Array<[number, string]> = [];
  const matchedProducts = new Set(entities.filter((m) => m.entity_type === "product" && m.match_confidence !== "non_etablie").map((m) => m.entity_id));
  for (const st of org.stocks.filter((s) => matchedProducts.has(s.product_id))) {
    const p = org.products.find((x) => x.id === st.product_id);
    const coverageDays = st.average_consumption && st.average_consumption > 0 ? (st.available_quantity / st.average_consumption) * 30 : null;
    if (st.safety_stock != null && st.available_quantity < st.safety_stock) operationalParts.push([90, `stock de ${p?.reference} sous le stock de sécurité`]);
    else if (coverageDays != null && st.lead_time_days != null && coverageDays < st.lead_time_days) operationalParts.push([80, `couverture de ${p?.reference} (${Math.round(coverageDays)} j) inférieure au délai (${st.lead_time_days} j)`]);
  }
  for (const m of entities.filter((x) => x.match_confidence !== "potentielle" || x.entity_type === "product")) {
    if (m.entity_type === "product") {
      const p = org.products.find((x) => x.id === m.entity_id);
      if (p?.criticality === "haute") operationalParts.push([m.match_confidence === "potentielle" ? 45 : 75, `article critique ${p.reference}`]);
    }
    if (m.entity_type === "supplier") {
      const s = org.suppliers.find((x) => x.id === m.entity_id);
      if (s?.strategic_status === "strategique") operationalParts.push([70, `fournisseur stratégique ${s.name}`]);
    }
  }
  const totalSpend = org.suppliers.reduce((sum, s) => sum + (s.annual_purchase_amount ?? 0), 0);
  // Un fournisseur seulement « potentiellement » concerné ne compte que pour moitié dans la part d'achats exposée.
  const exposedSpend = entities
    .filter((m) => m.entity_type === "supplier")
    .reduce((sum, m) => sum + (org.suppliers.find((s) => s.id === m.entity_id)?.annual_purchase_amount ?? 0) * (m.match_confidence === "potentielle" ? 0.5 : 1), 0);
  if (totalSpend > 0 && exposedSpend > 0) {
    const share = Math.round((exposedSpend / totalSpend) * 100);
    operationalParts.push([Math.min(100, share * 2), `${share} % du montant annuel d'achats concerné`]);
  } else if (entities.some((m) => m.entity_type === "supplier") && totalSpend === 0) {
    uncertainties.push("Montants d'achats non renseignés : l'impact financier n'est pas mesuré.");
  }
  if (!org.stocks.length && matchedProducts.size) uncertainties.push("Aucun relevé de stock : la tension d'approvisionnement n'est pas mesurée.");
  operationalParts.sort((a, b) => b[0] - a[0]);
  const operational = clamp(operationalParts[0]?.[0] ?? 0);

  const confidence = clamp(e.confidence * CONFIDENCE_FACTOR[best]);
  if (best === "potentielle") uncertainties.push("Correspondances seulement potentielles : à confirmer par l'équipe avant toute décision.");
  if (best === "non_etablie") uncertainties.push("Aucune correspondance établie avec vos données internes.");

  const criteria: Criterion[] = [
    { key: "severity", label: "Gravité de l'événement", value: e.severity, weight: WEIGHTS.severity, contribution: 0, justification: "Gravité issue de la classification de la publication (barème par nature d'acte)." },
    { key: "exposure", label: "Exposition de l'entreprise", value: exposure, weight: WEIGHTS.exposure, contribution: 0, justification: entities.length ? `${entities.length} élément(s) rapproché(s), meilleure correspondance : ${best}.` : "Aucun élément de l'entreprise rapproché." },
    { key: "urgency", label: "Urgence", value: urgency, weight: WEIGHTS.urgency, contribution: 0, justification: urgencyWhy + "." },
    { key: "operational", label: "Impact opérationnel", value: operational, weight: WEIGHTS.operational, contribution: 0, justification: operationalParts.length ? operationalParts.slice(0, 3).map((p) => p[1]).join(" ; ") + "." : "Aucun effet opérationnel mesurable avec les données disponibles." },
    { key: "confidence", label: "Confiance des informations", value: confidence, weight: WEIGHTS.confidence, contribution: 0, justification: `Confiance de la source (${e.confidence} %) × qualité du rapprochement (${best}).` },
  ];
  criteria.forEach((c) => (c.contribution = Math.round(c.value * c.weight * 10) / 10));
  const raw = clamp(criteria.reduce((s, c) => s + c.value * c.weight, 0));
  // Plafond selon la qualité du rapprochement : un lien non établi ou seulement potentiel (un seul indice,
  // ex. le pays) ne peut pas classer un événement « élevé » ou « critique » pour l'entreprise, même si la
  // publication est grave et urgente. Constaté sur données réelles : antidumping sur des agrumes chinois
  // classé critique pour un industriel ayant des fournisseurs de silicium en Chine.
  const cap = SCORE_CAP[best];
  const score = Math.min(raw, cap);
  const level = levelOf(score);
  if (score < raw) uncertainties.push(`Score plafonné à ${cap} (au lieu de ${raw}) : correspondance ${best === "potentielle" ? "seulement potentielle" : "non établie"} avec vos données. Confirmez le lien pour réévaluer.`);

  const byType = (t: string) => entities.filter((m) => m.entity_type === t).length;
  const capNote = score < raw ? ` Plafonné (calcul brut : ${raw}) faute de correspondance forte.` : "";
  const explanation = entities.length
    ? `Score ${score}/100 (${LEVEL_LABEL[level]}). Meilleure correspondance : ${best} — ${[byType("supplier") && `${byType("supplier")} fournisseur(s)`, byType("product") && `${byType("product")} article(s)`, byType("site") && `${byType("site")} site(s)`, byType("node") && `${byType("node")} processus ou flux`, byType("profil") && `${byType("profil")} critère(s) de votre profil`].filter(Boolean).join(", ")}.${capNote} Indicateur de priorisation, pas une probabilité.`
    : `Score ${score}/100 (${LEVEL_LABEL[level]}) : aucun élément de vos données n'est rapproché de cette publication.${capNote}`;

  return {
    status: "automatique", score, level, severity_score: e.severity, exposure_score: exposure, urgency_score: urgency,
    operational_impact_score: operational, confidence_score: confidence, match_level: best, entities, criteria, explanation,
    uncertainties, recommendations: recommend(e, entities, level, org), data_used,
  };
}

const PRIORITY: Record<Level, "basse" | "moyenne" | "haute" | "critique"> = { faible: "basse", modere: "moyenne", eleve: "haute", critique: "critique" };

/** Recommandations déterministes, chacune justifiée par un rapprochement. Aucune action engageante : ce sont des vérifications. */
function recommend(e: EventInput, entities: MatchedEntity[], level: Level, org: OrgContext): Analysis["recommendations"] {
  const recos: Analysis["recommendations"] = [];
  const prio = PRIORITY[level];
  const suppliers = entities.filter((m) => m.entity_type === "supplier" && m.match_confidence !== "potentielle");
  const potentialSuppliers = entities.filter((m) => m.entity_type === "supplier" && m.match_confidence === "potentielle");
  const products = entities.filter((m) => m.entity_type === "product");
  const sites = entities.filter((m) => m.entity_type === "site");

  if (suppliers.length) {
    recos.push({
      title: `Interroger ${suppliers.slice(0, 3).map((s) => s.entity_label).join(", ")}${suppliers.length > 3 ? "…" : ""}`,
      description: `Vérifier avec ces fournisseurs l'effet de la publication sur les produits livrés (prix, délais, conformité, origine).`,
      priority: prio,
      rationale: suppliers.map((s) => s.justification).slice(0, 3).join(" "),
    });
  }
  if (potentialSuppliers.length && e.category === "commercial") {
    recos.push({
      title: "Vérifier l'origine des produits achetés",
      description: `Confirmer si des produits achetés à ${potentialSuppliers.slice(0, 3).map((s) => s.entity_label).join(", ")} relèvent des marchandises visées (code douanier, origine).`,
      priority: prio === "critique" ? "haute" : prio,
      rationale: "Fournisseurs situés dans un pays cité ; produits visés non établis.",
    });
  }
  const tense = products.filter((p) => org.stocks.some((s) => s.product_id === p.entity_id && s.safety_stock != null && s.available_quantity < s.safety_stock));
  if (tense.length) {
    recos.push({
      title: `Sécuriser le stock de ${tense.slice(0, 3).map((p) => p.entity_label.split(" — ")[0]).join(", ")}`,
      description: "Le stock est déjà sous le seuil de sécurité : anticiper un réapprovisionnement ou une source alternative.",
      priority: level === "faible" ? "moyenne" : "haute",
      rationale: "Article rapproché de la publication et stock disponible inférieur au stock de sécurité.",
    });
  } else if (products.length) {
    recos.push({
      title: `Évaluer l'effet sur ${products.length} article(s)`,
      description: `Vérifier si ${products.slice(0, 3).map((p) => p.entity_label.split(" — ")[0]).join(", ")} ${products.length > 1 ? "sont visés" : "est visé"} et chiffrer l'éventuel surcoût.`,
      priority: prio,
      rationale: products.slice(0, 2).map((p) => p.justification).join(" "),
    });
  }
  if (sites.length && (e.category === "regulatory" || e.category === "geopolitical")) {
    recos.push({
      title: "Confirmer l'applicabilité aux sites",
      description: `Faire vérifier par la fonction concernée si le texte s'applique à ${sites.slice(0, 3).map((s) => s.entity_label).join(", ")}.`,
      priority: prio === "critique" ? "haute" : prio,
      rationale: "Sites situés dans la zone d'application du texte ; applicabilité non établie automatiquement.",
    });
  }
  // Vérifications propres aux thèmes rapprochés par le profil (une par thème).
  for (const m of entities.filter((x) => x.entity_type === "profil")) {
    const theme = m.entity_id.split(":")[0];
    const r = PROFILE_RECOMMENDATION[theme];
    if (r && !recos.some((x) => x.title === r.title)) recos.push({ ...r, priority: m.match_confidence === "potentielle" && prio === "critique" ? "haute" : prio, rationale: m.justification });
  }
  recos.push({
    title: "Lire le texte officiel et qualifier l'analyse",
    description: "Confirmer ou écarter cette analyse pour l'entreprise ; une analyse confirmée peut donner lieu à des actions suivies.",
    priority: entities.length ? prio : "basse",
    rationale: "Toute analyse automatique doit être validée par une personne avant décision.",
  });
  return recos.slice(0, 6);
}
