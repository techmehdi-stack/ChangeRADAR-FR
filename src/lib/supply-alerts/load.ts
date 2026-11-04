import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MATERIAL_BY_ID, type Material } from "@/lib/prices/catalog";
import { loadMaterialViews, matchMaterials, purchaseTermsOf, type MaterialMatch, type MaterialView } from "@/lib/prices/store";
import { aggregateStock, materialAlert, materialsOfProduct, productAlert, sortAlerts, type Alert, type MarketItem, type MarketSignal, type StockRecord } from "./engine";

const MAX_MATERIAL_ALERTS = 8;
/** Textes qui agissent sur un approvisionnement ou un prix (antidumping, sanctions) ; les autres restent dans le Radar. */
const SUPPLY_CATEGORIES = new Set(["commercial", "geopolitical"]);

type ProductRow = { id: string; name: string; category: string | null; unit: string | null; criticality: "faible" | "moyenne" | "haute"; purchase_price: number | null; primary_supplier_id: string | null };
export type SupplyAlerts = { alerts: Alert[]; products: number; withStock: number };

/** Presse des 21 derniers jours par matière (`loadPress` n'en garde que 3, pas forcément celles qui parlent de tension). */
async function pressByMaterial(db: SupabaseClient, ids: string[]): Promise<Map<string, MarketItem[]>> {
  const out = new Map<string, MarketItem[]>();
  if (!ids.length) return out;
  const since = new Date(Date.now() - 21 * 86_400_000).toISOString();
  const { data } = await db.from("press_articles").select("material_id, title, url, domain, seen_at").in("material_id", ids).gte("seen_at", since).order("seen_at", { ascending: false }).limit(ids.length * 60);
  for (const a of data ?? []) out.set(a.material_id as string, [...(out.get(a.material_id as string) ?? []), a as MarketItem]);
  return out;
}

function signalOf(v: MaterialView, press: Map<string, MarketItem[]>, parent?: MaterialView): MarketSignal {
  const events = [...v.events, ...(parent?.events ?? [])].filter((e) => SUPPLY_CATEGORIES.has(e.category));
  return {
    materialId: v.material.id,
    label: v.material.label,
    // Série arrêtée : plus de variation à interpréter.
    pct3: v.series?.stopped ? null : v.variation.pct3,
    period: v.series?.lastPeriod ?? null,
    official: [...new Map(events.map((e) => [e.id, { id: e.id, title: e.title }])).values()],
    press: [...(press.get(v.material.id) ?? []), ...(parent ? press.get(parent.material.id) ?? [] : [])],
  };
}

/**
 * Matière retenue pour un article : la plus précise qui a des données, et parmi celles de même précision, celle qui bouge
 * le plus (« carton » renvoie à deux indices). Si le polypropylène n'a pas de série, les plastiques de base prennent le relais.
 */
function bestView(materials: Material[], views: Map<string, MaterialView>): MaterialView | null {
  const usable = materials.map((m) => views.get(m.id)).filter((v): v is MaterialView => !!v && v.points.length > 0);
  const precise = usable.filter((v) => v.material.parent);
  const pool = precise.length ? precise : usable;
  return [...pool].sort((a, b) => Math.abs(b.variation.pct3 ?? 0) - Math.abs(a.variation.pct3 ?? 0))[0] ?? null;
}

/** Alertes achats d'une organisation, calculées à la lecture à partir de ses données et des signaux du marché. */
export async function loadSupplyAlerts(db: SupabaseClient, orgId: string): Promise<SupplyAlerts> {
  const [{ data: products }, { data: stock }, { data: suppliers }, { data: org }, terms] = await Promise.all([
    db.from("products").select("id, name, category, unit, criticality, purchase_price, primary_supplier_id").eq("organization_id", orgId).limit(5000),
    db.from("stock_records").select("product_id, site_id, available_quantity, safety_stock, average_consumption, lead_time_days, snapshot_date").eq("organization_id", orgId).order("snapshot_date", { ascending: false }).limit(20000),
    db.from("suppliers").select("id, name, risk_level").eq("organization_id", orgId).limit(5000),
    db.from("organizations").select("industry").eq("id", orgId).maybeSingle(),
    purchaseTermsOf(db, orgId),
  ]);
  const rows = (products ?? []) as ProductRow[];
  const positions = aggregateStock((stock ?? []) as StockRecord[]);
  const supplierById = new Map((suppliers ?? []).map((s) => [s.id as string, { name: s.name as string, riskLevel: s.risk_level as string | null }]));
  const materialsOf = new Map(rows.map((p) => [p.id, materialsOfProduct(p.name, p.category)]));

  // Matières à charger : celles des articles, leurs familles, et celles liées aux achats ou au secteur.
  const general = matchMaterials(terms, (org?.industry as string | null) ?? null);
  const needed = new Map<string, MaterialMatch>(general.map((m) => [m.material.id, m]));
  for (const list of materialsOf.values()) {
    for (const m of list) {
      for (const x of [m, m.parent ? MATERIAL_BY_ID[m.parent] : null]) {
        if (x && !needed.has(x.id)) needed.set(x.id, { material: x, reason: "Article suivi", via: "achats" });
      }
    }
  }
  const views = new Map((await loadMaterialViews(db, [...needed.values()], true)).map((v) => [v.material.id, v]));
  const press = await pressByMaterial(db, [...views.keys()]);

  const alerts: Alert[] = [];
  const covered = new Set<string>();
  for (const p of rows) {
    const stockOf = positions.get(p.id);
    if (!stockOf) continue;
    const view = bestView(materialsOf.get(p.id) ?? [], views);
    if (view) {
      covered.add(view.material.id);
      if (view.material.parent) covered.add(view.material.parent);
    }
    const parent = view?.material.parent ? views.get(view.material.parent) : undefined;
    const product = { id: p.id, name: p.name, category: p.category, unit: p.unit, criticality: p.criticality, purchasePrice: p.purchase_price == null ? null : Number(p.purchase_price), supplier: p.primary_supplier_id ? supplierById.get(p.primary_supplier_id) ?? null : null };
    const alert = productAlert(product, stockOf, view ? signalOf(view, press, parent) : null);
    if (alert) alerts.push(alert);
  }
  const withoutStock = [...views.values()]
    .filter((v) => !covered.has(v.material.id) && v.points.length > 0)
    .map((v) => materialAlert(signalOf(v, press), v.via))
    .filter((a): a is Alert => !!a);
  return { alerts: sortAlerts([...alerts, ...sortAlerts(withoutStock).slice(0, MAX_MATERIAL_ALERTS)]), products: rows.length, withStock: positions.size };
}

/** Organisations actives (hors démonstrations) qui ont renseigné un stock : les seules à recevoir des alertes par e-mail ou une analyse IA. */
export async function orgsWithStock(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.from("stock_records").select("organization_id").limit(50000);
  const ids = [...new Set((data ?? []).map((r) => r.organization_id as string))];
  if (!ids.length) return [];
  const { data: orgs } = await db.from("organizations").select("id").in("id", ids).neq("subscription_status", "expire").eq("is_demo", false);
  return (orgs ?? []).map((o) => o.id as string);
}
