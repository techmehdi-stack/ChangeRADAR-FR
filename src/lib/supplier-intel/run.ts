import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fold } from "@/lib/impact/text";
import { fetchFeed } from "./rss";
import { fetchDisclosures } from "./info-financiere";
import { edgarConfigured, fetchEdgarFilings } from "./edgar";
import { sourceAllowed } from "@/lib/sources/registry";
import { buildIndex, matchTitle, type MatchableSupplier } from "./match";
import { analyzeNews } from "./analyze";
import { analyzeTitle } from "./rules";
import { importanceOf, supplierRisk } from "./score";
import { searchSupplierNews } from "./providers";
import { analyzePendingWithAi } from "./ai";
import type { Exposure } from "./score";

/**
 * Supplier Intelligence, tâche « veille-fournisseurs » :
 * 1. flux RSS activés (titres et liens) et articles déjà collectés sous licence (presse, communiqués officiels)
 *    → table commune news_articles, dédoublonnée par lien et par titre ;
 * 2. rapprochement des articles récents avec TOUS les fournisseurs surveillés, en une passe (index des noms) :
 *    aucun appel externe par fournisseur ;
 * 3. analyse par règles, score selon l'exposition de chaque entreprise, risque du fournisseur mis à jour.
 * Idempotente : un article déjà rapproché d'un fournisseur ne l'est pas deux fois.
 */

const PAGE = 1000;
const RELIABILITY: Record<string, number> = { officiel: 90, presse: 60 };
const titleKey = (t: string) => fold(t).trim().slice(0, 200);

type ArticleRow = { id: string; title: string; url: string; source_kind: string; source_name: string; published_at: string; reliability?: number };
type SupplierRow = MatchableSupplier & { criticality: Exposure["criticality"]; strategic_status: Exposure["strategic_status"]; annual_purchase_amount: number | null; lead_time_days: number | null };

async function upsertArticles(db: SupabaseClient, rows: Array<Omit<ArticleRow, "id"> & { domain: string | null; language: string | null }>) {
  if (!rows.length) return 0;
  // Un lien et un titre ne sont gardés qu'une fois : la même dépêche reprise par plusieurs médias n'est pas dupliquée.
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const unique = rows
    .map(({ reliability: _r, ...r }) => ({ ...r, title_key: titleKey(r.title) }))
    .filter((r) => !seenUrl.has(r.url) && !seenTitle.has(r.title_key) && !!seenUrl.add(r.url) && !!seenTitle.add(r.title_key));
  const keys = [...seenTitle];
  const known = new Set<string>();
  for (let i = 0; i < keys.length; i += 200) {
    const { data } = await db.from("news_articles").select("title_key").in("title_key", keys.slice(i, i + 200));
    (data ?? []).forEach((a) => known.add(a.title_key));
  }
  const fresh = unique.filter((r) => !known.has(r.title_key));
  for (let i = 0; i < fresh.length; i += 500) {
    const { error } = await db.from("news_articles").upsert(fresh.slice(i, i + 500), { onConflict: "url", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return fresh.length;
}

/** 1. Collecte : flux RSS activés, puis articles de presse et communiqués des 30 derniers jours (déjà repris : ignorés). */
export async function collectNewsArticles(db: SupabaseClient) {
  const errors: string[] = [];
  let feeds = 0;
  const { data: active } = await db.from("news_feeds").select("id, name, url, domain, language").eq("active", true);
  const rows: Parameters<typeof upsertArticles>[1] = [];
  for (const f of active ?? []) {
    try {
      const items = await fetchFeed(f.url);
      items.forEach((it) => rows.push({ ...it, source_kind: "rss", source_name: f.name, domain: f.domain, language: f.language }));
      feeds += 1;
      await db.from("news_feeds").update({ last_fetched_at: new Date().toISOString(), last_status: "ok", last_error: null }).eq("id", f.id);
    } catch (e) {
      errors.push(`${f.id} : ${(e as Error).message}`);
      await db.from("news_feeds").update({ last_fetched_at: new Date().toISOString(), last_status: "error", last_error: (e as Error).message.slice(0, 300) }).eq("id", f.id);
    }
  }
  // Communiqués officiels des sociétés cotées (info-financiere.gouv.fr, Licence Ouverte) : 14 derniers jours.
  if (sourceAllowed("info_financiere").allowed) {
    try {
      for (const d of await fetchDisclosures(14)) rows.push({ ...d, source_kind: "officiel" });
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  // Dépôts officiels des sociétés cotées aux États-Unis (SEC EDGAR, domaine public) portant le nom d'un fournisseur ou
  // d'une entreprise suivie ; adresse de contact obligatoire (SEC_CONTACT_EMAIL).
  if (edgarConfigured() && sourceAllowed("sec_edgar").allowed) {
    try {
      const [{ data: sup }, { data: watched }] = await Promise.all([
        db.from("suppliers").select("name, aliases").eq("news_monitored", true).limit(20000),
        db.from("watched_companies").select("name").limit(20000),
      ]);
      const names = [...(sup ?? []).flatMap((x) => [x.name as string, ...((x.aliases as string[]) ?? [])]), ...(watched ?? []).map((x) => x.name as string)];
      const { articles } = await fetchEdgarFilings(names, 14);
      for (const a of articles) rows.push({ ...a, source_kind: "officiel" });
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: press } = await db.from("press_articles").select("title, url, domain, language, source, seen_at").gte("seen_at", since).limit(5000);
  for (const p of press ?? []) {
    const official = p.source === "commission_ue" || p.source === "eia";
    rows.push({ title: p.title, url: p.url, published_at: p.seen_at, source_kind: official ? "officiel" : "presse", source_name: official ? (p.source === "eia" ? "U.S. Energy Information Administration" : "Commission européenne") : (p.domain ?? "presse"), domain: p.domain, language: p.language });
  }
  const saved = await upsertArticles(db, rows);
  return { feeds, saved, errors };
}

async function loadSuppliers(db: SupabaseClient, ids?: string[]): Promise<SupplierRow[]> {
  const out: SupplierRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from("suppliers").select("id, organization_id, name, aliases, keywords, group_name, sector, purchase_category, criticality, strategic_status, annual_purchase_amount, lead_time_days").eq("news_monitored", true).order("id").range(from, from + PAGE - 1);
    if (ids?.length) q = q.in("id", ids);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as SupplierRow[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Exposition par fournisseur : part des achats et articles sans second fournisseur, par organisation. */
async function loadExposure(db: SupabaseClient, suppliers: SupplierRow[]) {
  const orgs = [...new Set(suppliers.map((s) => s.organization_id))];
  const totals = new Map<string, number>();
  const sole = new Map<string, number>();
  for (const org of orgs) {
    const [{ data: amounts }, { data: products }] = await Promise.all([
      db.from("suppliers").select("annual_purchase_amount").eq("organization_id", org).not("annual_purchase_amount", "is", null).limit(20000),
      db.from("products").select("primary_supplier_id").eq("organization_id", org).is("secondary_supplier_id", null).not("primary_supplier_id", "is", null).limit(20000),
    ]);
    totals.set(org, (amounts ?? []).reduce((a, r) => a + Number(r.annual_purchase_amount ?? 0), 0));
    (products ?? []).forEach((p) => sole.set(p.primary_supplier_id as string, (sole.get(p.primary_supplier_id as string) ?? 0) + 1));
  }
  return (s: SupplierRow): Exposure => {
    const total = totals.get(s.organization_id) ?? 0;
    return {
      criticality: s.criticality,
      strategic_status: s.strategic_status,
      spendShare: total > 0 && s.annual_purchase_amount != null ? Number(s.annual_purchase_amount) / total : null,
      soleSourceProducts: sole.get(s.id) ?? 0,
      lead_time_days: s.lead_time_days,
    };
  };
}

/**
 * Risque des fournisseurs : impact potentiel le plus élevé de leurs événements DÉFAVORABLES ou incertains non écartés
 * des 60 derniers jours (une actualité positive peut être importante sans constituer un risque).
 */
export async function refreshSupplierRisk(db: SupabaseClient, supplierIds: string[]) {
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
  for (let i = 0; i < supplierIds.length; i += 200) {
    const ids = supplierIds.slice(i, i + 200);
    const { data } = await db.from("supplier_news").select("supplier_id, score").in("supplier_id", ids).neq("user_status", "ecarte").in("signal", ["risque", "incertain", "les_deux"]).gte("created_at", since).limit(20000);
    for (const id of ids) {
      const r = supplierRisk((data ?? []).filter((n) => n.supplier_id === id).map((n) => n.score));
      await db.from("suppliers").update({ risk_score: r.score, risk_level: r.level, risk_updated_at: new Date().toISOString() }).eq("id", id);
    }
  }
}

/**
 * Événements déjà enregistrés dont l'analyse par règles a changé (règles enrichies, portée accrue) : mise à jour de
 * l'analyse, sans toucher au statut choisi par le client ni à une analyse faite par l'IA. Constaté le 03/11/2026 :
 * « Stellantis ferme cette usine » restait noté « mention » après l'ajout de la règle, faute de nouvelle analyse.
 */
async function rescoreExisting(db: SupabaseClient, rows: Array<Record<string, unknown>>): Promise<number> {
  if (!rows.length) return 0;
  const { data: existing } = await db.from("supplier_news").select("id, supplier_id, article_id, event_type, ai_analysis")
    .in("article_id", [...new Set(rows.map((r) => r.article_id as string))]).in("supplier_id", [...new Set(rows.map((r) => r.supplier_id as string))]);
  const fresh = new Map(rows.map((r) => [`${r.supplier_id}|${r.article_id}`, r]));
  let n = 0;
  for (const e of existing ?? []) {
    const r = fresh.get(`${e.supplier_id}|${e.article_id}`);
    // Seul un changement de qualification déclenche la mise à jour (l'importance varie chaque jour avec l'ancienneté).
    if (!r || e.ai_analysis || e.event_type === r.event_type) continue;
    const { organization_id: _o, supplier_id: _s, article_id: _a, ...analysis } = r;
    const { error } = await db.from("supplier_news").update(analysis).eq("id", e.id);
    if (!error) n += 1;
  }
  return n;
}

/**
 * 2 et 3. Rapprochement des articles des `sinceDays` derniers jours avec les fournisseurs surveillés (tous, ou
 * `supplierIds` juste après leur activation), analyse et score.
 */
export async function matchSupplierNews(db: SupabaseClient, opts: { sinceDays?: number; supplierIds?: string[] } = {}) {
  const suppliers = await loadSuppliers(db, opts.supplierIds);
  if (!suppliers.length) return { suppliers: 0, articles: 0, matches: 0 };
  const index = buildIndex(suppliers);
  const byId = new Map(suppliers.map((s) => [s.id, s]));
  const exposure = await loadExposure(db, suppliers);
  const { data: feeds } = await db.from("news_feeds").select("name, reliability");
  const feedReliability = new Map((feeds ?? []).map((f) => [f.name, f.reliability as number]));

  const since = new Date(Date.now() - (opts.sinceDays ?? 3) * 86_400_000).toISOString();
  const found: Array<{ a: ArticleRow; m: ReturnType<typeof matchTitle>[number]; reliability: number }> = [];
  let articles = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("news_articles").select("id, title, url, source_kind, source_name, published_at").gte("published_at", since).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    for (const a of (data ?? []) as ArticleRow[]) {
      articles += 1;
      for (const m of matchTitle(a.title, index)) {
        const reliability = a.source_kind === "rss" ? (feedReliability.get(a.source_name) ?? 70) : (RELIABILITY[a.source_kind] ?? 60);
        found.push({ a, m, reliability });
      }
    }
    if (!data || data.length < PAGE) break;
  }
  // Portée : un même type d'événement repris par plusieurs articles pour un fournisseur gagne en importance.
  const coverage = new Map<string, number>();
  const keyOf = (x: (typeof found)[number]) => `${x.m.supplierId}|${analyzeTitle(x.a.title).type}`;
  found.forEach((x) => coverage.set(keyOf(x), (coverage.get(keyOf(x)) ?? 0) + 1));
  const rows = found.map((x) => ({ organization_id: x.m.organizationId, supplier_id: x.m.supplierId, article_id: x.a.id, ...analyzeNews({ ...x.a, reliability: x.reliability }, x.m, exposure(byId.get(x.m.supplierId)!), new Date(), coverage.get(keyOf(x)) ?? 1) }));
  let rescored = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const { error } = await db.from("supplier_news").upsert(chunk, { onConflict: "supplier_id,article_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    rescored += await rescoreExisting(db, chunk);
  }
  const touched = [...new Set(rows.map((r) => r.supplier_id as string))];
  await refreshSupplierRisk(db, opts.supplierIds ?? touched);
  return { suppliers: suppliers.length, articles, matches: rows.length, rescored };
}

const SEVERITY_OF = { critique: "critique", eleve: "important", modere: "info", faible: "info" } as const;
const POLARITY_LABEL: Record<string, string> = { positif: "positif", neutre: "neutre", negatif: "négatif", incertain: "effet incertain" };

/**
 * Concurrents, clients et partenaires suivis : rapprochement des articles des `sinceDays` derniers jours avec leur nom,
 * qualification à 360° (domaine, sens, importance) et enregistrement dans leurs signaux. L'impact « pour vous » n'est
 * pas calculé (pas d'exposition d'achat) : seule l'importance de l'événement est notée.
 */
export async function matchWatchedCompanyNews(db: SupabaseClient, opts: { sinceDays?: number; companyIds?: string[] } = {}) {
  let q = db.from("watched_companies").select("id, organization_id, name, aliases, keywords, group_name").limit(20000);
  if (opts.companyIds?.length) q = q.in("id", opts.companyIds);
  const { data: companies } = await q;
  if (!companies?.length) return { companies: 0, matches: 0 };
  const index = buildIndex(companies.map((c) => ({ id: c.id as string, organization_id: c.organization_id as string, name: c.name as string, aliases: (c.aliases ?? []) as string[], keywords: (c.keywords ?? []) as string[], group_name: c.group_name as string | null, sector: null, purchase_category: null })));
  const { data: feeds } = await db.from("news_feeds").select("name, reliability");
  const feedReliability = new Map((feeds ?? []).map((x) => [x.name, x.reliability as number]));
  const since = new Date(Date.now() - (opts.sinceDays ?? 7) * 86_400_000).toISOString();
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("news_articles").select("id, title, url, source_kind, source_name, published_at").gte("published_at", since).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    for (const a of (data ?? []) as ArticleRow[]) {
      for (const m of matchTitle(a.title, index)) {
        const ev = analyzeTitle(a.title);
        const reliability = a.source_kind === "rss" ? (feedReliability.get(a.source_name) ?? 70) : (RELIABILITY[a.source_kind] ?? 60);
        const imp = importanceOf({ severity: ev.severity, reliability, ageDays: (Date.now() - new Date(a.published_at).getTime()) / 86_400_000, coverage: 1 });
        rows.push({
          organization_id: m.organizationId, company_id: m.supplierId, source: "presse", source_ref: a.url, kind: ev.type,
          severity: m.status === "a_verifier" ? "info" : SEVERITY_OF[imp.level], title: a.title,
          detail: `${ev.label} · ${POLARITY_LABEL[ev.polarity]} · ${a.source_name}${m.status === "a_verifier" ? " · rapprochement à vérifier (homonyme possible)" : ""}`,
          event_date: a.published_at.slice(0, 10), url: a.url,
          event_domain: ev.domain, polarity: ev.polarity, importance: imp.score, match_status: m.status,
        });
      }
    }
    if (!data || data.length < PAGE) break;
  }
  // Mise à jour (et non simple ajout) : un titre déjà relevé comme « citation » reçoit sa qualification.
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("company_signals").upsert(rows.slice(i, i + 500), { onConflict: "company_id,source,source_ref" });
    if (error) throw new Error(error.message);
  }
  return { companies: companies.length, matches: rows.length };
}

/**
 * Dépôts officiels SEC des 14 derniers jours pour des noms qui viennent d'être ajoutés, sans attendre la collecte de
 * nuit (la fiche se remplit dès l'ajout). Les communiqués AMF, eux, sont collectés pour toutes les sociétés cotées.
 */
async function officialFilingsNow(db: SupabaseClient, names: string[]) {
  if (!names.length || !edgarConfigured() || !sourceAllowed("sec_edgar").allowed) return 0;
  try {
    const { articles } = await fetchEdgarFilings(names, 14, 10);
    return await upsertArticles(db, articles.map((a) => ({ ...a, source_kind: "officiel" })));
  } catch (e) {
    console.error("[veille] SEC EDGAR à l'ajout :", (e as Error).message);
    return 0;
  }
}

/** Juste après l'ajout d'une entreprise suivie (concurrent, client…) : recherche par son nom, puis rapprochement des 30 derniers jours. */
export async function searchAndMatchWatchedNow(db: SupabaseClient, companyIds: string[]) {
  const searched = await searchSupplierNews(db, (rows) => upsertArticles(db, rows.map((r) => ({ ...r, source_kind: "presse" }))), 45_000, undefined, companyIds);
  const { data: companies } = await db.from("watched_companies").select("name").in("id", companyIds);
  const official = await officialFilingsNow(db, (companies ?? []).map((c) => c.name as string));
  const matched = await matchWatchedCompanyNews(db, { companyIds, sinceDays: 30 });
  return { searched, official, ...matched };
}

/** Juste après l'ajout de fournisseurs : recherche par leur nom (requêtes groupées), puis rapprochement des 30 derniers jours. */
export async function searchAndMatchNow(db: SupabaseClient, supplierIds: string[]) {
  const searched = supplierIds.length <= 50
    ? await searchSupplierNews(db, (rows) => upsertArticles(db, rows.map((r) => ({ ...r, source_kind: "presse" }))), 45_000, supplierIds)
    : null; // import massif : les recherches suivent l'échéancier quotidien, par ordre d'importance
  let official = 0;
  if (supplierIds.length <= 50) {
    const { data: sup } = await db.from("suppliers").select("name, aliases").in("id", supplierIds);
    official = await officialFilingsNow(db, (sup ?? []).flatMap((x) => [x.name as string, ...((x.aliases as string[]) ?? [])]));
  }
  const matched = await matchSupplierNews(db, { supplierIds, sinceDays: 30 });
  return { searched, official, ...matched };
}

export async function runSupplierIntelligence(db: SupabaseClient) {
  const collected = await collectNewsArticles(db);
  // Recherche par nom des fournisseurs dus (requêtes groupées, budget limité), puis rapprochement des 7 derniers jours.
  const searched = await searchSupplierNews(db, (rows) => upsertArticles(db, rows.map((r) => ({ ...r, source_kind: "presse" }))));
  const matched = await matchSupplierNews(db, { sinceDays: 7 });
  const watched = await matchWatchedCompanyNews(db, { sinceDays: 7 });
  // Puis qualification par IA des événements nouveaux, les plus importants d'abord (budget par passage).
  const ia = await analyzePendingWithAi(db);
  if (ia.analyzed) await refreshSupplierRisk(db, [...new Set(((await db.from("supplier_news").select("supplier_id").eq("analysis_method", "ia").gte("ai_attempted_at", new Date(Date.now() - 600_000).toISOString())).data ?? []).map((r) => r.supplier_id as string))]);
  // Articles de plus de 180 jours : supprimés (les rapprochements suivent par cascade).
  await db.from("news_articles").delete().lt("published_at", new Date(Date.now() - 180 * 86_400_000).toISOString());
  return { ...collected, recherche: searched, ...matched, entreprises_suivies: watched, ia };
}
