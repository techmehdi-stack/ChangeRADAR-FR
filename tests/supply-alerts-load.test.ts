import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MATERIAL_BY_ID } from "@/lib/prices/catalog";
import { loadSupplyAlerts, orgsWithStock } from "@/lib/supply-alerts/load";

/** Base en mémoire : filtres `eq`, `neq`, `in`, `gte`, `limit` et `range` ; suffisant pour la lecture des alertes. */
function fakeDb(tables: Record<string, Array<Record<string, unknown>>>) {
  const query = (rows: Array<Record<string, unknown>>) => {
    let out = rows;
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      range: (a: number, b: number) => { out = out.slice(a, b + 1); return q; },
      eq: (k: string, v: unknown) => { out = out.filter((r) => r[k] === undefined || r[k] === v); return q; },
      neq: (k: string, v: unknown) => { out = out.filter((r) => r[k] !== v); return q; },
      in: (k: string, v: unknown[]) => { out = out.filter((r) => v.includes(r[k])); return q; },
      gte: (k: string, v: string) => { out = out.filter((r) => String(r[k]) >= v); return q; },
      maybeSingle: () => Promise.resolve({ data: out[0] ?? null, error: null }),
      then: (f: (r: { data: unknown; error: null }) => unknown) => Promise.resolve({ data: out, error: null }).then(f),
    };
    return q;
  };
  return { from: (t: string) => query(tables[t] ?? []) } as unknown as SupabaseClient;
}

const ORG = "org-1";
const today = new Date().toISOString().slice(0, 10);
const monthsAgo = (n: number) => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
};
const series = (id: string, values: number[]) => values.map((value, i) => ({ idbank: MATERIAL_BY_ID[id].idbank, period: monthsAgo(values.length - 1 - i), value }));
const seriesRow = (id: string) => ({ idbank: MATERIAL_BY_ID[id].idbank, title: id, unit: null, last_period: monthsAgo(0), last_value: 1, stopped: false, insee_updated_at: null });
const base = {
  organizations: [{ id: ORG, industry: "Chimie et plasturgie", subscription_status: "actif", is_demo: false }],
  suppliers: [{ id: "s1", organization_id: ORG, name: "Polymères fictifs", risk_level: null, purchase_category: null }],
  products: [
    { id: "p1", organization_id: ORG, name: "Granulés PP copolymère", category: null, unit: "t", criticality: "haute", purchase_price: 1000, primary_supplier_id: "s1" },
    { id: "p2", organization_id: ORG, name: "Caisses carton", category: null, unit: "u", criticality: "moyenne", purchase_price: 2, primary_supplier_id: null },
  ],
  stock_records: [{ organization_id: ORG, product_id: "p1", site_id: null, available_quantity: 30, safety_stock: 10, average_consumption: 30, lead_time_days: 45, snapshot_date: today }],
};

describe("alertes achats : lecture des données", () => {
  it("relie le stock d'un article à son indice, et traite à part la matière sans stock", async () => {
    const db = fakeDb({
      ...base,
      price_series: [seriesRow("pp"), seriesRow("emballages_carton")],
      price_observations: [...series("pp", [100, 100, 100, 112]), ...series("emballages_carton", [100, 100, 100, 115])],
    });
    const { alerts, products, withStock } = await loadSupplyAlerts(db, ORG);
    expect({ products, withStock }).toEqual({ products: 2, withStock: 1 });
    const pp = alerts.find((a) => a.productId === "p1")!;
    expect(pp).toMatchObject({ level: "critique", type: "securiser" });
    expect(pp.market?.materialId).toBe("pp");
    expect(pp.action).toContain("Polymères fictifs");
    expect(alerts.find((a) => a.market?.materialId === "emballages_carton")).toMatchObject({ type: "completer", productId: null });
    expect(alerts[0].productId).toBe("p1");
  });
  it("sans série pour le polypropylène, l'indice des plastiques de base prend le relais", async () => {
    const db = fakeDb({ ...base, price_series: [seriesRow("plastiques_primaires")], price_observations: series("plastiques_primaires", [100, 100, 100, 111]) });
    const { alerts } = await loadSupplyAlerts(db, ORG);
    expect(alerts.find((a) => a.productId === "p1")?.market?.materialId).toBe("plastiques_primaires");
  });
  it("une série arrêtée n'alimente aucune hausse", async () => {
    const db = fakeDb({ ...base, price_series: [{ ...seriesRow("pp"), stopped: true }], price_observations: series("pp", [100, 100, 100, 150]) });
    const { alerts } = await loadSupplyAlerts(db, ORG);
    expect(alerts.find((a) => a.productId === "p1")?.level).toBe("eleve");
  });
  it("un espace de démonstration ne reçoit ni e-mail ni analyse IA", async () => {
    const stock = [{ organization_id: "demo" }, { organization_id: ORG }];
    const db = fakeDb({ stock_records: stock, organizations: [{ id: "demo", subscription_status: "actif", is_demo: true }, { id: ORG, subscription_status: "actif", is_demo: false }] });
    expect(await orgsWithStock(db)).toEqual([ORG]);
  });
});
