import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COUNTRY_LABEL } from "@/lib/labels";

export type Tab = "fournisseurs" | "articles" | "stocks" | "achats" | "sites" | "imports";
export const TABS: Array<{ id: Tab; label: string }> = [
  { id: "fournisseurs", label: "Fournisseurs" },
  { id: "articles", label: "Articles" },
  { id: "stocks", label: "Stocks" },
  { id: "achats", label: "Achats" },
  { id: "sites", label: "Sites" },
  { id: "imports", label: "Imports" },
];
export const isTab = (v: unknown): v is Tab => TABS.some((t) => t.id === v);

export type ColFormat = "text" | "money" | "number" | "date" | "datetime" | "country" | "criticality" | "badge";
export type Column = { key: string; label: string; format?: ColFormat; sort?: string };
export type Row = Record<string, string | number | boolean | null>;

export type TableQuery = { q?: string; sort?: string; dir?: "asc" | "desc"; criticality?: string; page?: number; all?: boolean };

const PAGE = 25;
/** Nettoie une recherche avant de l'insérer dans un filtre PostgREST (pas de virgule, parenthèse ni joker). */
const safe = (q: string) => q.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);

export const COLUMNS: Record<Tab, Column[]> = {
  fournisseurs: [
    { key: "external_reference", label: "Identifiant", sort: "external_reference" },
    { key: "name", label: "Raison sociale", sort: "name" },
    { key: "country", label: "Pays", format: "country", sort: "country" },
    { key: "purchase_category", label: "Catégorie d'achat", sort: "purchase_category" },
    { key: "annual_purchase_amount", label: "Montant annuel", format: "money", sort: "annual_purchase_amount" },
    { key: "lead_time_days", label: "Délai (j)", format: "number", sort: "lead_time_days" },
    { key: "criticality", label: "Criticité", format: "criticality", sort: "criticality" },
    { key: "strategic_status", label: "Statut", format: "badge", sort: "strategic_status" },
    { key: "siren", label: "SIREN" },
  ],
  articles: [
    { key: "reference", label: "Référence", sort: "reference" },
    { key: "name", label: "Désignation", sort: "name" },
    { key: "category", label: "Famille", sort: "category" },
    { key: "primary_supplier", label: "Fournisseur principal" },
    { key: "secondary_supplier", label: "Fournisseur secondaire" },
    { key: "country_of_origin", label: "Origine", format: "country", sort: "country_of_origin" },
    { key: "purchase_price", label: "Prix", format: "money", sort: "purchase_price" },
    { key: "unit", label: "Unité" },
    { key: "criticality", label: "Criticité", format: "criticality", sort: "criticality" },
  ],
  stocks: [
    { key: "reference", label: "Article" },
    { key: "product_name", label: "Désignation" },
    { key: "site", label: "Site" },
    { key: "available_quantity", label: "Disponible", format: "number", sort: "available_quantity" },
    { key: "safety_stock", label: "Sécurité", format: "number", sort: "safety_stock" },
    { key: "average_consumption", label: "Conso. mensuelle", format: "number", sort: "average_consumption" },
    { key: "coverage_months", label: "Couverture (mois)", format: "number" },
    { key: "lead_time_days", label: "Délai (j)", format: "number", sort: "lead_time_days" },
    { key: "snapshot_date", label: "Relevé du", format: "date", sort: "snapshot_date" },
    { key: "state", label: "État", format: "badge" },
  ],
  achats: [
    { key: "purchase_date", label: "Date", format: "date", sort: "purchase_date" },
    { key: "supplier", label: "Fournisseur" },
    { key: "reference", label: "Article" },
    { key: "site", label: "Site" },
    { key: "category", label: "Catégorie", sort: "category" },
    { key: "quantity", label: "Quantité", format: "number", sort: "quantity" },
    { key: "amount", label: "Montant", format: "money", sort: "amount" },
  ],
  sites: [
    { key: "external_reference", label: "Identifiant", sort: "external_reference" },
    { key: "name", label: "Nom", sort: "name" },
    { key: "country", label: "Pays", format: "country", sort: "country" },
    { key: "city", label: "Ville", sort: "city" },
    { key: "activity", label: "Activité", sort: "activity" },
    { key: "capacity", label: "Capacité" },
  ],
  imports: [
    { key: "created_at", label: "Date", format: "datetime", sort: "created_at" },
    { key: "data_type", label: "Type", sort: "data_type" },
    { key: "file_name", label: "Fichier" },
    { key: "status", label: "Statut", format: "badge", sort: "status" },
    { key: "rows_processed", label: "Lignes", format: "number" },
    { key: "rows_created", label: "Créées", format: "number" },
    { key: "rows_updated", label: "Mises à jour", format: "number" },
    { key: "rows_rejected", label: "Rejetées", format: "number" },
  ],
};

const TABLE: Record<Tab, { table: string; select: string; search: string[]; defaultSort: string; defaultDir: "asc" | "desc" }> = {
  fournisseurs: { table: "suppliers", select: "id, external_reference, name, siren, country, purchase_category, annual_purchase_amount, lead_time_days, criticality, strategic_status, monitored, vigilance", search: ["name", "external_reference", "purchase_category"], defaultSort: "name", defaultDir: "asc" },
  articles: { table: "products", select: "id, reference, name, category, country_of_origin, purchase_price, unit, criticality, primary:suppliers!products_primary_supplier_id_fkey(name), secondary:suppliers!products_secondary_supplier_id_fkey(name)", search: ["reference", "name", "category"], defaultSort: "reference", defaultDir: "asc" },
  stocks: { table: "stock_records", select: "id, available_quantity, safety_stock, average_consumption, lead_time_days, snapshot_date, products!inner(reference, name), industrial_sites(name)", search: ["products.reference", "products.name"], defaultSort: "snapshot_date", defaultDir: "desc" },
  achats: { table: "purchases", select: "id, purchase_date, amount, quantity, category, suppliers!inner(name), products(reference), industrial_sites(name)", search: ["category", "suppliers.name"], defaultSort: "purchase_date", defaultDir: "desc" },
  sites: { table: "industrial_sites", select: "id, external_reference, name, country, city, activity, capacity", search: ["name", "city", "activity"], defaultSort: "name", defaultDir: "asc" },
  imports: { table: "imports", select: "id, created_at, data_type, file_name, status, rows_processed, rows_created, rows_updated, rows_rejected", search: ["file_name"], defaultSort: "created_at", defaultDir: "desc" },
};

const one = <T,>(v: unknown) => (Array.isArray(v) ? (v[0] as T) : (v as T)) ?? null;

function flatten(tab: Tab, r: Record<string, unknown>): Row {
  switch (tab) {
    case "articles":
      return { ...r, primary_supplier: one<{ name: string }>(r.primary)?.name ?? null, secondary_supplier: one<{ name: string }>(r.secondary)?.name ?? null } as Row;
    case "stocks": {
      const avail = Number(r.available_quantity);
      const cons = r.average_consumption == null ? null : Number(r.average_consumption);
      const safety = r.safety_stock == null ? null : Number(r.safety_stock);
      const coverage = cons && cons > 0 ? Math.round((avail / cons) * 10) / 10 : null;
      const state = safety != null && avail < safety ? "Sous le stock de sécurité" : coverage != null && r.lead_time_days != null && coverage * 30 < Number(r.lead_time_days) ? "Couverture < délai" : "Normal";
      return {
        id: r.id as string, reference: one<{ reference: string }>(r.products)?.reference ?? null, product_name: one<{ name: string }>(r.products)?.name ?? null,
        site: one<{ name: string }>(r.industrial_sites)?.name ?? null, available_quantity: avail, safety_stock: safety, average_consumption: cons,
        coverage_months: coverage, lead_time_days: (r.lead_time_days as number) ?? null, snapshot_date: r.snapshot_date as string, state,
      };
    }
    case "achats":
      return {
        id: r.id as string, purchase_date: r.purchase_date as string, supplier: one<{ name: string }>(r.suppliers)?.name ?? null,
        reference: one<{ reference: string }>(r.products)?.reference ?? null, site: one<{ name: string }>(r.industrial_sites)?.name ?? null,
        category: (r.category as string) ?? null, quantity: r.quantity == null ? null : Number(r.quantity), amount: Number(r.amount),
      };
    default:
      return r as Row;
  }
}

/** Données d'un onglet (RLS : client utilisateur), avec recherche, tri, filtre et pagination. */
export async function fetchTable(db: SupabaseClient, tab: Tab, q: TableQuery): Promise<{ rows: Row[]; total: number; page: number; pages: number }> {
  const cfg = TABLE[tab];
  const sortable = new Set(COLUMNS[tab].map((c) => c.sort).filter(Boolean));
  const sort = q.sort && sortable.has(q.sort) ? q.sort : cfg.defaultSort;
  const dir = q.dir ?? (q.sort ? "asc" : cfg.defaultDir);
  let query = db.from(cfg.table).select(cfg.select, { count: "exact" });
  const term = q.q ? safe(q.q) : "";
  if (term) {
    const local = cfg.search.filter((s) => !s.includes("."));
    const foreign = cfg.search.filter((s) => s.includes("."));
    if (local.length) query = query.or(local.map((s) => `${s}.ilike.%${term}%`).join(","));
    else if (foreign.length) {
      const [table, col] = foreign[0].split(".");
      query = query.ilike(`${table}.${col}`, `%${term}%`);
    }
  }
  if (q.criticality && ["faible", "moyenne", "haute"].includes(q.criticality) && (tab === "fournisseurs" || tab === "articles")) query = query.eq("criticality", q.criticality);
  query = query.order(sort, { ascending: dir === "asc", nullsFirst: false });
  const page = Math.max(1, q.page ?? 1);
  if (q.all) query = query.limit(50000);
  else query = query.range((page - 1) * PAGE, page * PAGE - 1);
  const { data, count, error } = await query;
  if (error) throw error;
  const total = count ?? 0;
  return { rows: ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => flatten(tab, r)), total, page, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

const CRIT: Record<string, string> = { faible: "Faible", moyenne: "Moyenne", haute: "Haute" };
const STRAT: Record<string, string> = { strategique: "Stratégique", important: "Important", standard: "Standard" };
const IMPORT_STATUS: Record<string, string> = { mapping: "À associer", preview: "Prêt à valider", done: "Validé", failed: "Échec", cancelled: "Annulé" };

/** Valeur affichée (et exportée en CSV) pour une cellule. */
export function display(col: Column, v: Row[string]): string {
  if (v === null || v === undefined || v === "") return "";
  switch (col.format) {
    case "money": return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(Number(v));
    case "number": return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(Number(v));
    case "date": return new Date(String(v)).toLocaleDateString("fr-FR", { timeZone: "UTC" });
    case "datetime": return new Date(String(v)).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
    case "country": return COUNTRY_LABEL[String(v)] ?? String(v);
    case "criticality": return CRIT[String(v)] ?? String(v);
    case "badge": return STRAT[String(v)] ?? IMPORT_STATUS[String(v)] ?? String(v);
    default: return String(v);
  }
}
