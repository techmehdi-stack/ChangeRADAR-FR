import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyExisting, keyOf, type Existing, type PreviewRow } from "./validate";
import type { DataType } from "./schema";

const CHUNK = 500;

/** Charge ce qui existe déjà pour l'organisation (via le client utilisateur : RLS). */
export async function loadExisting(db: SupabaseClient): Promise<Existing & { ids: IdMaps }> {
  const ex = emptyExisting();
  const [suppliers, products, sites, stocks, purchases] = await Promise.all([
    db.from("suppliers").select("id, external_reference, name").limit(20000),
    db.from("products").select("id, reference").limit(50000),
    db.from("industrial_sites").select("id, name").limit(5000),
    db.from("stock_records").select("id, product_id, site_id, snapshot_date").limit(50000),
    db.from("purchases").select("supplier_id, product_id, purchase_date, amount").order("purchase_date", { ascending: false }).limit(50000),
  ]);
  const ids: IdMaps = { supplier: new Map(), product: new Map(), site: new Map(), stock: new Map() };
  const supplierKeys = new Map<string, string[]>();
  for (const s of suppliers.data ?? []) {
    const keys = [keyOf(s.name), ...(s.external_reference ? [keyOf(s.external_reference)] : [])];
    ex.supplierNames.add(keyOf(s.name));
    if (s.external_reference) ex.supplierRefs.add(keyOf(s.external_reference));
    keys.forEach((k) => ids.supplier.set(k, s.id));
    supplierKeys.set(s.id, keys);
  }
  const productRef = new Map<string, string>();
  for (const p of products.data ?? []) {
    ex.productRefs.add(keyOf(p.reference));
    ids.product.set(keyOf(p.reference), p.id);
    productRef.set(p.id, keyOf(p.reference));
  }
  const siteName = new Map<string, string>();
  for (const s of sites.data ?? []) {
    ex.siteNames.add(keyOf(s.name));
    ids.site.set(keyOf(s.name), s.id);
    siteName.set(s.id, keyOf(s.name));
  }
  for (const r of stocks.data ?? []) {
    const k = `${productRef.get(r.product_id) ?? ""}|${r.site_id ? siteName.get(r.site_id) ?? "" : ""}|${r.snapshot_date}`;
    ex.stockKeys.add(k);
    ids.stock.set(k, r.id);
  }
  for (const p of purchases.data ?? []) {
    for (const sk of supplierKeys.get(p.supplier_id) ?? []) {
      ex.purchaseKeys.add(`${sk}|${p.product_id ? productRef.get(p.product_id) ?? "" : ""}|${p.purchase_date}|${Number(p.amount)}`);
    }
  }
  return Object.assign(ex, { ids });
}

type IdMaps = { supplier: Map<string, string>; product: Map<string, string>; site: Map<string, string>; stock: Map<string, string> };

export type ApplyResult = { created: number; updated: number; rejected: number; errors: Array<{ line: number; message: string }> };

/** Retire les champs vides : une mise à jour n'efface jamais une donnée existante. */
const defined = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ""));

/** Insère par paquets ; en cas d'erreur, réessaie ligne par ligne pour isoler les lignes fautives. */
/** « a; b » → ["a", "b"] ; cellule vide → null (la valeur existante n'est pas écrasée). */
const listOf = (v: unknown) => (v == null ? null : String(v).split(";").map((x) => x.trim()).filter(Boolean));

async function insertRows(db: SupabaseClient, table: string, rows: Array<{ line: number; data: Record<string, unknown> }>, res: ApplyResult) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const { error } = await db.from(table).insert(chunk.map((r) => r.data));
    if (!error) {
      res.created += chunk.length;
      continue;
    }
    for (const r of chunk) {
      const { error: e } = await db.from(table).insert(r.data);
      if (e) {
        res.rejected += 1;
        res.errors.push({ line: r.line, message: e.code === "23505" ? "Valeur déjà utilisée par un autre enregistrement (doublon)" : e.message });
      } else res.created += 1;
    }
  }
}

async function ensureSites(db: SupabaseClient, orgId: string, names: string[], ids: IdMaps) {
  const missing = [...new Set(names.filter((n) => n && !ids.site.has(keyOf(n))))];
  if (!missing.length) return;
  const { data } = await db.from("industrial_sites").insert(missing.map((name) => ({ organization_id: orgId, name }))).select("id, name");
  (data ?? []).forEach((s) => ids.site.set(keyOf(s.name), s.id));
}

/**
 * Applique un import validé. Seules les lignes « create » et « update » de la prévisualisation
 * sont écrites ; les lignes ignorées ou rejetées ne touchent à rien.
 */
export async function applyImport(db: SupabaseClient, orgId: string, type: DataType, rows: PreviewRow[], importId: string): Promise<ApplyResult> {
  const res: ApplyResult = { created: 0, updated: 0, rejected: 0, errors: [] };
  const existing = await loadExisting(db);
  const { ids } = existing;
  const todo = rows.filter((r) => r.action === "create" || r.action === "update");
  const v = (r: PreviewRow, k: string) => r.values[k] ?? null;
  const str = (r: PreviewRow, k: string) => (r.values[k] == null ? "" : String(r.values[k]));

  const update = async (table: string, id: string | undefined, line: number, data: Record<string, unknown>) => {
    if (!id) return void (res.rejected += 1, res.errors.push({ line, message: "Enregistrement existant introuvable au moment de la validation" }));
    const { error } = await db.from(table).update({ ...defined(data), updated_at: new Date().toISOString() }).eq("id", id);
    if (error) {
      res.rejected += 1;
      res.errors.push({ line, message: error.code === "23505" ? "Valeur déjà utilisée par un autre enregistrement (doublon)" : error.message });
    } else res.updated += 1;
  };

  switch (type) {
    case "fournisseurs": {
      const inserts = [];
      for (const r of todo) {
        const data = {
          name: v(r, "name"), external_reference: v(r, "external_reference"), siren: v(r, "siren"), country: v(r, "country"),
          sector: v(r, "sector"), purchase_category: v(r, "purchase_category"), annual_purchase_amount: v(r, "annual_purchase_amount"),
          lead_time_days: v(r, "lead_time_days"), criticality: v(r, "criticality"), strategic_status: v(r, "strategic_status"),
          aliases: listOf(v(r, "aliases")), keywords: listOf(v(r, "keywords")), group_name: v(r, "group_name"), website: v(r, "website"),
          news_monitored: v(r, "news_monitored") == null ? null : v(r, "news_monitored") === "oui",
        };
        if (r.action === "update") {
          const id = str(r, "external_reference") ? ids.supplier.get(keyOf(str(r, "external_reference"))) : ids.supplier.get(keyOf(str(r, "name")));
          await update("suppliers", id, r.line, data);
        } else inserts.push({ line: r.line, data: { organization_id: orgId, ...defined(data) } });
      }
      await insertRows(db, "suppliers", inserts, res);
      break;
    }
    case "sites": {
      const inserts = [];
      for (const r of todo) {
        const data = { name: v(r, "name"), external_reference: v(r, "external_reference"), country: v(r, "country"), city: v(r, "city"), activity: v(r, "activity"), capacity: v(r, "capacity") };
        if (r.action === "update") await update("industrial_sites", ids.site.get(keyOf(str(r, "name"))), r.line, data);
        else inserts.push({ line: r.line, data: { organization_id: orgId, ...defined(data) } });
      }
      await insertRows(db, "industrial_sites", inserts, res);
      break;
    }
    case "articles": {
      const inserts = [];
      const links: Array<{ ref: string; supplier: string; rel: "principal" | "secondaire" }> = [];
      for (const r of todo) {
        const primary = str(r, "primary_supplier") ? ids.supplier.get(keyOf(str(r, "primary_supplier"))) ?? null : null;
        const secondary = str(r, "secondary_supplier") ? ids.supplier.get(keyOf(str(r, "secondary_supplier"))) ?? null : null;
        const data = {
          reference: v(r, "reference"), name: v(r, "name"), category: v(r, "category"), primary_supplier_id: primary, secondary_supplier_id: secondary,
          country_of_origin: v(r, "country_of_origin"), purchase_price: v(r, "purchase_price"), unit: v(r, "unit"), criticality: v(r, "criticality"),
        };
        if (primary) links.push({ ref: str(r, "reference"), supplier: primary, rel: "principal" });
        if (secondary) links.push({ ref: str(r, "reference"), supplier: secondary, rel: "secondaire" });
        if (r.action === "update") await update("products", ids.product.get(keyOf(str(r, "reference"))), r.line, data);
        else inserts.push({ line: r.line, data: { organization_id: orgId, ...defined(data) } });
      }
      await insertRows(db, "products", inserts, res);
      if (links.length) {
        const { data: prods } = await db.from("products").select("id, reference").in("reference", [...new Set(links.map((l) => l.ref))]);
        const pid = new Map((prods ?? []).map((p) => [keyOf(p.reference), p.id]));
        const rowsSp = links.filter((l) => pid.get(keyOf(l.ref))).map((l) => ({ organization_id: orgId, supplier_id: l.supplier, product_id: pid.get(keyOf(l.ref)), relationship_type: l.rel }));
        for (let i = 0; i < rowsSp.length; i += CHUNK) {
          await db.from("supplier_products").upsert(rowsSp.slice(i, i + CHUNK), { onConflict: "supplier_id,product_id,relationship_type", ignoreDuplicates: true });
        }
      }
      break;
    }
    case "stocks": {
      await ensureSites(db, orgId, todo.map((r) => str(r, "site")), ids);
      const inserts = [];
      for (const r of todo) {
        const productId = ids.product.get(keyOf(str(r, "reference")));
        if (!productId) {
          res.rejected += 1;
          res.errors.push({ line: r.line, message: `Article « ${str(r, "reference")} » introuvable` });
          continue;
        }
        const data = {
          product_id: productId, site_id: str(r, "site") ? ids.site.get(keyOf(str(r, "site"))) ?? null : null,
          available_quantity: v(r, "available_quantity"), safety_stock: v(r, "safety_stock"), average_consumption: v(r, "average_consumption"),
          lead_time_days: v(r, "lead_time_days"), snapshot_date: v(r, "snapshot_date"),
        };
        if (r.action === "update") {
          const id = ids.stock.get(`${keyOf(str(r, "reference"))}|${keyOf(str(r, "site"))}|${str(r, "snapshot_date")}`);
          if (!id) { res.rejected += 1; res.errors.push({ line: r.line, message: "Relevé existant introuvable" }); continue; }
          const { error } = await db.from("stock_records").update(defined(data)).eq("id", id);
          if (error) { res.rejected += 1; res.errors.push({ line: r.line, message: error.message }); } else res.updated += 1;
        } else inserts.push({ line: r.line, data: { organization_id: orgId, ...defined(data) } });
      }
      await insertRows(db, "stock_records", inserts, res);
      break;
    }
    case "achats": {
      await ensureSites(db, orgId, todo.map((r) => str(r, "site")), ids);
      const inserts = [];
      for (const r of todo) {
        const supplierId = ids.supplier.get(keyOf(str(r, "supplier")));
        if (!supplierId) {
          res.rejected += 1;
          res.errors.push({ line: r.line, message: `Fournisseur « ${str(r, "supplier")} » introuvable` });
          continue;
        }
        inserts.push({
          line: r.line,
          data: defined({
            organization_id: orgId, supplier_id: supplierId, product_id: str(r, "reference") ? ids.product.get(keyOf(str(r, "reference"))) ?? null : null,
            site_id: str(r, "site") ? ids.site.get(keyOf(str(r, "site"))) ?? null : null, quantity: v(r, "quantity"), amount: v(r, "amount"),
            purchase_date: v(r, "purchase_date"), category: v(r, "category"), import_id: importId,
          }),
        });
      }
      await insertRows(db, "purchases", inserts, res);
      break;
    }
  }
  return res;
}
