import { fold, hasTerm } from "@/lib/impact/text";
import { MATERIALS, MATERIAL_BY_ID, type Material } from "@/lib/prices/catalog";

/**
 * Alertes achats (fonctions pures, testées) : croise le stock et les délais de l'entreprise avec les signaux du marché.
 * Chaque alerte est calculée par des règles lisibles, sans IA : couverture en jours, délai, indice de prix, textes
 * officiels, risque du fournisseur. La presse n'est pas vérifiée : seule, elle ne fait jamais dépasser le niveau « modéré ».
 */
export type AlertLevel = "faible" | "modere" | "eleve" | "critique";
export type AlertType = "securiser" | "anticiper" | "negocier" | "completer";

/** Variation sur 3 mois à partir de laquelle un indice compte comme un signal (même seuil que l'écran des matières). */
export const PRICE_PCT = 10;
/** Marge visée au-delà du délai de réapprovisionnement. */
export const BUFFER_DAYS = 30;
/** Marge sous laquelle un signal de marché justifie d'anticiper. */
const WATCH_DAYS = 60;
/** Relevé de stock trop ancien pour conclure à une urgence. */
export const STALE_DAYS = 45;
const PRESS_DAYS = 21;
const DAY = 86_400_000;

export type StockRecord = { product_id: string; site_id: string | null; available_quantity: number | null; safety_stock: number | null; average_consumption: number | null; lead_time_days: number | null; snapshot_date: string };
export type StockPosition = { available: number; safety: number | null; monthly: number | null; leadDays: number | null; snapshotDate: string };
export type ProductInput = { id: string; name: string; category: string | null; unit: string | null; criticality: "faible" | "moyenne" | "haute"; purchasePrice: number | null; supplier: { name: string; riskLevel: string | null } | null };
export type MarketItem = { title: string; url: string; domain: string | null; seen_at: string };
export type MarketSignal = { materialId: string; label: string; pct3: number | null; period: string | null; official: Array<{ id: string; title: string }>; press: MarketItem[] };
export type Alert = {
  key: string; type: AlertType; level: AlertLevel; title: string; subject: string; productId: string | null;
  coverageDays: number | null; leadDays: number | null; orderBy: string | null; stockoutOn: string | null;
  toSecure: { quantity: number; unit: string | null; amount: number | null } | null; monthlyImpact: number | null;
  facts: string[]; action: string; caveats: string[]; market: MarketSignal | null;
};

/** Dernier relevé de chaque site, additionné par article : stock et consommation s'ajoutent, le délai retenu est le plus long. */
export function aggregateStock(records: StockRecord[]): Map<string, StockPosition> {
  const latest = new Map<string, StockRecord>();
  for (const r of records) {
    const k = `${r.product_id}|${r.site_id ?? ""}`;
    const cur = latest.get(k);
    if (!cur || r.snapshot_date > cur.snapshot_date) latest.set(k, r);
  }
  const add = (a: number | null, b: number | null) => (b == null ? a : (a ?? 0) + Number(b));
  const out = new Map<string, StockPosition>();
  for (const r of latest.values()) {
    const p = out.get(r.product_id) ?? { available: 0, safety: null, monthly: null, leadDays: null, snapshotDate: r.snapshot_date };
    p.available += Number(r.available_quantity ?? 0);
    p.safety = add(p.safety, r.safety_stock);
    p.monthly = add(p.monthly, r.average_consumption);
    if (r.lead_time_days != null) p.leadDays = Math.max(p.leadDays ?? 0, r.lead_time_days);
    if (r.snapshot_date < p.snapshotDate) p.snapshotDate = r.snapshot_date;
    out.set(r.product_id, p);
  }
  return out;
}

/** Couverture en jours : la consommation enregistrée est mensuelle. */
export const coverageDays = (available: number, monthly: number | null) => (monthly && monthly > 0 ? Math.round((available / (monthly / 30)) * 10) / 10 : null);

/** Sigles écrits en capitales dans les articles (« Granulés PP copo ») : trop courts pour la recherche par mots. */
const ACRONYMS: Array<[RegExp, string]> = [[/\bPP\b/, "pp"], [/\b(PE|PEHD|PEBD|PELBD)\b/, "pe"], [/\bPVC\b/, "pvc"], [/\bPET\b/, "pet"], [/\bABS\b/, "styreniques"], [/\bPA ?6{1,2}\b/, "pa"], [/\bPOM\b/, "pom"]];

/** Matières d'un article, la plus précise d'abord : le polypropylène passe avant les « plastiques de base ». */
export function materialsOfProduct(name: string, category: string | null): Material[] {
  const raw = `${name} ${category ?? ""}`;
  const text = fold(raw);
  const found = new Map<string, Material>();
  for (const [re, id] of ACRONYMS) if (re.test(raw) && MATERIAL_BY_ID[id]) found.set(id, MATERIAL_BY_ID[id]);
  for (const m of MATERIALS) if (m.keywords.some((k) => hasTerm(text, k))) found.set(m.id, m);
  return [...found.values()].sort((a, b) => (a.parent ? 0 : 1) - (b.parent ? 0 : 1));
}

/**
 * Texte officiel qui peut peser sur un approvisionnement en France (constaté sur les données réelles, 05/11/2026) : une
 * mesure américaine ne touche pas un acheteur français, et une abrogation ou une clôture allège au lieu de tendre.
 */
const NO_SUPPLY_EFFECT = /(abrogation|abrogeant|cl[oô]ture|expiration|rescission|revocation|termination)/i;
export const affectsSupply = (e: { category: string; source_id?: string; title: string }) =>
  (e.category === "commercial" || e.category === "geopolitical") && e.source_id !== "federal_register" && !NO_SUPPLY_EFFECT.test(e.title);

/** Titres qui signalent une tension sur l'approvisionnement ou une hausse (français et anglais). */
const TENSION = /\b(penuries?|ruptures? d approvisionnement|force majeure|tensions? sur|arrets? (d usine|de production|de l usine)|fermetures? d usine|greves?|flambee|envolee|hausses? des? prix|hausse de prix|shortages?|supply crunch|plant (outage|shutdown|closure)|strike|price (hike|surge|increase)s?)\b/;
const NOT_TENSION = /\b(fin de la penurie|apaisement|detente|baisse des prix|price (drop|fall|cut)s?)\b/;
export const isTension = (title: string) => {
  const t = fold(title).replace(/\s+/g, " ").trim();
  return TENSION.test(t) && !NOT_TENSION.test(t);
};

/** Articles récents qui signalent une tension sur cette matière. */
export const tensionPress = (items: MarketItem[], now = new Date()) => items.filter((a) => isTension(a.title) && now.getTime() - new Date(a.seen_at).getTime() <= PRESS_DAYS * DAY);
/** La presse ne compte qu'à partir de deux médias différents. */
const corroborated = (items: MarketItem[]) => new Set(items.map((a) => a.domain ?? a.url)).size >= 2;

const addDays = (now: Date, n: number) => new Date(now.getTime() + n * DAY).toISOString().slice(0, 10);
const frDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("fr-FR")} %`;
const round = (n: number) => Math.round(n).toLocaleString("fr-FR");
const LEVELS: AlertLevel[] = ["faible", "modere", "eleve", "critique"];
const atMost = (l: AlertLevel, max: AlertLevel) => LEVELS[Math.min(LEVELS.indexOf(l), LEVELS.indexOf(max))];
const INDEX_CAVEAT = "L'indice est une moyenne de marché, pas votre prix d'achat.";

function marketFacts(m: MarketSignal | null, press: MarketItem[]): string[] {
  if (!m) return [];
  return [
    ...(m.pct3 != null && Math.abs(m.pct3) >= PRICE_PCT ? [`Indice « ${m.label} » : ${signed(m.pct3)} sur 3 mois${m.period ? ` (dernier relevé ${frDate(m.period)})` : ""}.`] : []),
    ...m.official.slice(0, 2).map((e) => `Texte officiel : ${e.title}.`),
    ...(press.length ? [`Presse, non vérifiée : ${press.length} article${press.length > 1 ? "s" : ""} récent${press.length > 1 ? "s" : ""} sur une tension (« ${press[0].title} »).`] : []),
  ];
}

/** Alerte d'un article suivi en stock ; `null` si rien ne justifie de vous déranger. */
export function productAlert(p: ProductInput, stock: StockPosition, market: MarketSignal | null, now = new Date()): Alert | null {
  const month = now.toISOString().slice(0, 7);
  const coverage = coverageDays(stock.available, stock.monthly);
  const lead = stock.leadDays;
  const press = market ? tensionPress(market.press, now) : [];
  const rising = (market?.pct3 ?? 0) >= PRICE_PCT;
  const falling = (market?.pct3 ?? 0) <= -PRICE_PCT;
  const supplierRisk = p.supplier?.riskLevel === "eleve" || p.supplier?.riskLevel === "critique";
  // Signal fiable : indice publié, texte officiel, ou risque établi sur le fournisseur de l'article.
  const hard = rising || !!market?.official.length || supplierRisk;
  const soft = corroborated(press);
  const margin = coverage != null && lead != null ? coverage - lead : null;
  const short = margin != null && margin < 0;
  const belowSafety = stock.safety != null && stock.available < stock.safety;
  const stale = (now.getTime() - new Date(`${stock.snapshotDate}T00:00:00Z`).getTime()) / DAY > STALE_DAYS;

  let level: AlertLevel | null = null;
  if (short) level = hard && p.criticality !== "faible" ? "critique" : "eleve";
  else if (hard && margin != null && margin < BUFFER_DAYS) level = "eleve";
  else if (hard && margin != null && margin < WATCH_DAYS) level = "modere";
  else if (belowSafety) level = "modere";
  else if (soft && margin != null && margin < WATCH_DAYS) level = "modere";
  else if (hard || soft) level = "faible";

  const base = { productId: p.id, subject: p.name, coverageDays: coverage, leadDays: lead, market };
  if (level === null) {
    if (!falling) return null;
    // Baisse nette et stock suffisant : le moment de négocier, pas de stocker dans l'urgence.
    return {
      ...base, key: `produit:${p.id}:negocier:${month}`, type: "negocier", level: p.criticality === "haute" ? "modere" : "faible", title: `Renégocier : ${p.name}`,
      orderBy: null, stockoutOn: null, toSecure: null, monthlyImpact: null, facts: marketFacts(market, []),
      action: `Demander un point de prix${p.supplier ? ` à ${p.supplier.name}` : ""} : l'indice de la matière baisse.`,
      caveats: [INDEX_CAVEAT],
    };
  }

  const daily = stock.monthly && stock.monthly > 0 ? stock.monthly / 30 : null;
  const target = daily && lead != null ? Math.max((lead + BUFFER_DAYS) * daily, (stock.safety ?? 0) + lead * daily) : null;
  const quantity = target != null ? Math.ceil(target - stock.available) : 0;
  const toSecure = quantity > 0 ? { quantity, unit: p.unit, amount: p.purchasePrice != null ? Math.round(quantity * p.purchasePrice) : null } : null;
  const monthlyImpact = rising && stock.monthly && p.purchasePrice != null ? Math.round(stock.monthly * p.purchasePrice * (market!.pct3! / 100)) : null;
  const stockoutOn = coverage != null ? addDays(now, Math.floor(coverage)) : null;
  // Une date limite n'a de sens que s'il y a quelque chose à commander.
  const orderBy = toSecure && margin != null && margin >= 0 ? addDays(now, Math.floor(margin)) : null;
  const unit = p.unit ? ` ${p.unit}` : "";

  const facts = [
    coverage != null ? `Stock de ${round(stock.available)}${unit} : ${round(coverage)} jours de couverture${lead != null ? ` pour ${lead} jours de délai` : ""}.` : `Stock de ${round(stock.available)}${unit} ; consommation non renseignée.`,
    ...(belowSafety ? [`Sous le stock de sécurité (${round(stock.safety!)}${unit}).`] : []),
    ...marketFacts(market, press),
    ...(supplierRisk ? [`Risque ${p.supplier!.riskLevel === "critique" ? "critique" : "élevé"} sur le fournisseur ${p.supplier!.name}.`] : []),
    ...(p.criticality === "haute" ? ["Article déclaré critique."] : []),
  ];
  const caveats = [
    ...(rising ? [INDEX_CAVEAT] : []),
    ...(stale ? [`Relevé de stock du ${frDate(stock.snapshotDate)} : à actualiser avant de décider.`] : []),
    ...(lead == null || coverage == null ? ["Délai ou consommation manquant : renseignez-les pour une alerte complète."] : []),
    ...(press.length && !hard ? ["Signal de presse non vérifié : à confirmer auprès de votre fournisseur."] : []),
  ];
  const qty = toSecure ? `${round(toSecure.quantity)}${unit}${toSecure.amount != null ? ` (environ ${round(toSecure.amount)} €)` : ""}` : null;
  const who = p.supplier ? ` auprès de ${p.supplier.name}` : "";
  const action = short
    ? `Commander dès maintenant${qty ? ` ${qty}` : ""}${who} : le stock pourrait s'épuiser avant la prochaine livraison.`
    : qty ? `Commander${orderBy ? ` avant le ${frDate(orderBy)}` : ""} ${qty}${who} pour garder ${BUFFER_DAYS} jours de marge au-delà du délai.`
    : margin == null ? "Renseignez le délai et la consommation de cet article pour savoir s'il est couvert."
    : "Votre couverture est suffisante : suivre l'évolution, sans commande à passer pour l'instant.";
  const urgent = level === "critique" || level === "eleve";
  return {
    ...base, key: `produit:${p.id}:securiser:${month}`, type: urgent ? "securiser" : "anticiper",
    // Relevé ancien : le stock réel a pu changer, pas d'alerte critique (ni d'e-mail) sur cette base.
    level: stale ? atMost(level, "eleve") : level, title: urgent ? `Sécuriser le stock : ${p.name}` : `Anticiper : ${p.name}`,
    orderBy, stockoutOn, toSecure, monthlyImpact, facts, action, caveats,
  };
}

/** Matière liée aux achats sans stock renseigné : le signal reste utile, mais ne dit pas si vous êtes couvert. */
export function materialAlert(m: MarketSignal, via: "achats" | "secteur", now = new Date()): Alert | null {
  const month = now.toISOString().slice(0, 7);
  const press = tensionPress(m.press, now);
  const rising = (m.pct3 ?? 0) >= PRICE_PCT;
  const falling = (m.pct3 ?? 0) <= -PRICE_PCT;
  const signal = rising || m.official.length > 0;
  if (!signal && !falling && !corroborated(press)) return null;
  const base = { productId: null, subject: m.label, coverageDays: null, leadDays: null, orderBy: null, stockoutOn: null, toSecure: null, monthlyImpact: null, market: m };
  if (falling && !signal) {
    return { ...base, key: `matiere:${m.materialId}:negocier:${month}`, type: "negocier", level: "faible", title: `Prix en baisse : ${m.label}`, facts: marketFacts(m, []), action: "Un bon moment pour demander un point de prix à vos fournisseurs.", caveats: [INDEX_CAVEAT] };
  }
  return {
    ...base, key: `matiere:${m.materialId}:completer:${month}`, type: "completer", level: signal && via === "achats" ? "modere" : "faible", title: `Signal marché : ${m.label}`,
    facts: marketFacts(m, press),
    action: "Vérifier votre stock et vos délais sur cette matière : importez-les pour savoir si vous êtes couvert.",
    caveats: [...(via === "secteur" ? ["Matière courante de votre secteur : elle n'est pas forcément dans vos achats."] : []), ...(signal ? [] : ["Signal de presse non vérifié."])],
  };
}

/** Les plus urgentes d'abord, puis celles dont la marge est la plus courte. */
export function sortAlerts(alerts: Alert[]): Alert[] {
  const margin = (a: Alert) => (a.coverageDays != null && a.leadDays != null ? a.coverageDays - a.leadDays : Infinity);
  return [...alerts].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || (margin(a) === margin(b) ? 0 : margin(a) - margin(b)) || a.title.localeCompare(b.title, "fr"));
}
