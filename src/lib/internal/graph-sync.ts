import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nameKey } from "@/lib/impact/csv";
import { inferThemes } from "@/lib/impact/analyze";

const CHUNK = 500;

/**
 * Alimente la cartographie des dépendances à partir des données internes importées, pour que les
 * fiches d'impact s'appuient sur elles : fournisseur → famille (catégorie d'article) → article,
 * article → site (stocks), fournisseur → site (achats). Les éléments existants ne sont pas écrasés.
 */
export async function syncGraphFromInternal(db: SupabaseClient, orgId: string): Promise<{ nodes: number; links: number }> {
  const [suppliers, products, sites, stocks, purchases] = await Promise.all([
    db.from("suppliers").select("id, name, siren, purchase_category").limit(20000),
    db.from("products").select("id, name, reference, category, primary_supplier_id, secondary_supplier_id").limit(50000),
    db.from("industrial_sites").select("id, name, activity").limit(5000),
    db.from("stock_records").select("product_id, site_id").not("site_id", "is", null).limit(50000),
    db.from("purchases").select("supplier_id, site_id").not("site_id", "is", null).limit(50000),
  ]);

  type N = { type: string; name: string; supplier_id?: string; siren?: string | null; keywords?: string[] };
  const nodes = new Map<string, N>();
  const add = (n: N) => {
    if (!n.name?.trim()) return null;
    const k = `${n.type}:${nameKey(n.name)}`;
    if (!nodes.has(k)) nodes.set(k, n);
    return k;
  };
  const links = new Set<string>();
  const link = (a: string | null, b: string | null, rel: string) => a && b && a !== b && links.add(`${a}>${b}>${rel}`);

  const supplierNode = new Map<string, string>();
  for (const s of suppliers.data ?? []) {
    const k = add({ type: "fournisseur", name: s.name, supplier_id: s.id, siren: s.siren });
    if (k) supplierNode.set(s.id, k);
    if (s.purchase_category) link(k, add({ type: "famille", name: s.purchase_category }), "fournit");
  }
  const productNode = new Map<string, string>();
  for (const p of products.data ?? []) {
    const k = add({ type: "produit", name: p.name, keywords: [p.reference] });
    if (!k) continue;
    productNode.set(p.id, k);
    const fam = p.category ? add({ type: "famille", name: p.category }) : null;
    if (fam) link(fam, k, "entre dans");
    for (const sid of [p.primary_supplier_id, p.secondary_supplier_id]) {
      if (sid && supplierNode.get(sid)) link(supplierNode.get(sid)!, fam ?? k, "fournit");
    }
  }
  const siteNode = new Map<string, string>();
  for (const s of sites.data ?? []) {
    const k = add({ type: "site", name: s.name });
    if (k) siteNode.set(s.id, k);
  }
  for (const r of stocks.data ?? []) link(productNode.get(r.product_id) ?? null, siteNode.get(r.site_id) ?? null, "stocké sur");
  for (const r of purchases.data ?? []) link(supplierNode.get(r.supplier_id) ?? null, siteNode.get(r.site_id) ?? null, "livre");

  const rows = [...nodes.values()].map((n) => ({
    organization_id: orgId, type: n.type, name: n.name, name_key: nameKey(n.name),
    themes: inferThemes(n.name, n.keywords ?? []),
    keywords: n.keywords ?? [],
    ...(n.siren ? { siren: n.siren } : {}),
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await db.from("dependency_nodes").upsert(rows.slice(i, i + CHUNK), { onConflict: "organization_id,type,name_key", ignoreDuplicates: true });
    if (error) throw error;
  }
  const { data: all, error } = await db.from("dependency_nodes").select("id, type, name_key, supplier_id").limit(50000);
  if (error) throw error;
  const idOf = new Map((all ?? []).map((n) => [`${n.type}:${n.name_key}`, n]));

  // Rattache les éléments « fournisseur » au référentiel (vigilance visible depuis la cartographie).
  for (const n of nodes.values()) {
    if (n.type !== "fournisseur" || !n.supplier_id) continue;
    const node = idOf.get(`fournisseur:${nameKey(n.name)}`);
    if (node && !node.supplier_id) await db.from("dependency_nodes").update({ supplier_id: n.supplier_id }).eq("id", node.id);
  }

  const linkRows = [...links].map((l) => {
    const [a, b, relation] = l.split(">");
    return { organization_id: orgId, from_node: idOf.get(a)?.id, to_node: idOf.get(b)?.id, relation };
  }).filter((l) => l.from_node && l.to_node && l.from_node !== l.to_node);
  for (let i = 0; i < linkRows.length; i += CHUNK) {
    const { error: e } = await db.from("dependency_links").upsert(linkRows.slice(i, i + CHUNK), { onConflict: "from_node,to_node,relation", ignoreDuplicates: true });
    if (e) throw e;
  }
  return { nodes: rows.length, links: linkRows.length };
}
