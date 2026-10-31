import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ENGINE_VERSION, WEIGHTS, analyzeEvent } from "./engine";
import type { EventInput, OrgContext } from "./types";
import { parseIdcc } from "./profile";

const EVENT_COLUMNS = "id, title, summary, description, category, sectors, countries, severity, confidence, published_at, effective_at, metadata, source_id, themes";

/** Contexte interne d'une organisation (client service role, filtré explicitement par organisation). */
export async function loadOrgContext(db: SupabaseClient, orgId: string): Promise<OrgContext> {
  const [org, sites, suppliers, products, stocks, nodes] = await Promise.all([
    db.from("organizations").select("industry, country, employee_count, watched_themes, idcc, tax_regime, icpe, hazardous_substances, transport_activity").eq("id", orgId).single(),
    db.from("industrial_sites").select("id, name, country, city").eq("organization_id", orgId).limit(5000),
    db.from("suppliers").select("id, name, country, purchase_category, annual_purchase_amount, criticality, strategic_status, lead_time_days, siren").eq("organization_id", orgId).limit(20000),
    db.from("products").select("id, reference, name, category, country_of_origin, criticality, primary_supplier_id, secondary_supplier_id").eq("organization_id", orgId).limit(50000),
    // Dernier relevé connu par article et par site.
    db.from("stock_records").select("product_id, site_id, available_quantity, safety_stock, average_consumption, lead_time_days, snapshot_date").eq("organization_id", orgId).order("snapshot_date", { ascending: false }).limit(50000),
    db.from("dependency_nodes").select("id, type, name, keywords, themes").eq("organization_id", orgId).in("type", ["processus", "flux"]).limit(5000),
  ]);
  const latest = new Map<string, NonNullable<typeof stocks.data>[number]>();
  for (const s of stocks.data ?? []) {
    const k = `${s.product_id}|${s.site_id ?? ""}`;
    if (!latest.has(k)) latest.set(k, s);
  }
  return {
    industry: org.data?.industry ?? null,
    country: org.data?.country ?? "FR",
    sites: sites.data ?? [],
    suppliers: (suppliers.data ?? []).map((s) => ({ ...s, annual_purchase_amount: s.annual_purchase_amount == null ? null : Number(s.annual_purchase_amount) })),
    products: products.data ?? [],
    stocks: [...latest.values()].map((s) => ({
      product_id: s.product_id, site_id: s.site_id, available_quantity: Number(s.available_quantity),
      safety_stock: s.safety_stock == null ? null : Number(s.safety_stock), average_consumption: s.average_consumption == null ? null : Number(s.average_consumption),
      lead_time_days: s.lead_time_days,
    })),
    nodes: nodes.data ?? [],
    profile: org.data ? {
      watchedThemes: org.data.watched_themes ?? [],
      employeeCount: org.data.employee_count ?? null,
      idcc: parseIdcc(org.data.idcc),
      taxRegime: org.data.tax_regime === "is" || org.data.tax_regime === "ir" ? org.data.tax_regime : null,
      icpe: !!org.data.icpe,
      hazardous: !!org.data.hazardous_substances,
      transport: org.data.transport_activity === "compte_propre" || org.data.transport_activity === "compte_autrui" ? org.data.transport_activity : "aucune",
    } : undefined,
  };
}

type EventRow = { id: string; title: string; summary: string | null; description: string | null; category: string; sectors: string[]; countries: string[]; severity: number; confidence: number; published_at: string | null; effective_at: string | null; metadata: { subjects?: string[] } | null; source_id: string; themes?: string[] | null };

export function toEventInput(r: EventRow): EventInput {
  return { ...r, subjects: r.metadata?.subjects ?? [], themes: r.themes ?? [] };
}

/**
 * Calcule et enregistre les analyses d'une organisation pour une liste d'événements. Les décisions
 * humaines (confirmée / écartée) sont conservées lors d'un recalcul.
 */
export async function analyzeForOrg(db: SupabaseClient, orgId: string, events: EventRow[], ctx?: OrgContext): Promise<{ analyzed: number; concerned: number }> {
  if (!events.length) return { analyzed: 0, concerned: 0 };
  const context = ctx ?? (await loadOrgContext(db, orgId));
  // Par lots : une liste de plusieurs centaines d'identifiants dépasse la longueur d'URL acceptée par l'API.
  const existing: Array<{ id: string; event_id: string; status: string }> = [];
  for (let i = 0; i < events.length; i += 200) {
    const { data, error } = await db.from("impact_analyses").select("id, event_id, status").eq("organization_id", orgId).in("event_id", events.slice(i, i + 200).map((e) => e.id));
    if (error) throw error;
    existing.push(...(data ?? []));
  }
  const human = new Map(existing.filter((x) => x.status === "confirmee" || x.status === "ecartee").map((x) => [x.event_id, x.status]));
  let concerned = 0;
  const now = new Date();

  for (const ev of events) {
    const a = analyzeEvent(toEventInput(ev), context, now);
    if (a.entities.length) concerned += 1;
    const status = a.status === "insuffisante" ? "insuffisante" : human.get(ev.id) ?? "automatique";
    const { data: row, error } = await db
      .from("impact_analyses")
      .upsert({
        organization_id: orgId, event_id: ev.id, score: a.score, level: a.level, severity_score: a.severity_score,
        exposure_score: a.exposure_score, urgency_score: a.urgency_score, operational_impact_score: a.operational_impact_score,
        confidence_score: a.confidence_score, match_level: a.match_level, explanation: a.explanation, uncertainties: a.uncertainties,
        calculation: { weights: WEIGHTS, criteria: a.criteria, data_used: a.data_used, formula: "gravité×0,25 + exposition×0,30 + urgence×0,20 + impact opérationnel×0,15 + confiance×0,10" },
        status, engine_version: ENGINE_VERSION, computed_at: now.toISOString(),
      }, { onConflict: "organization_id,event_id" })
      .select("id")
      .single();
    if (error) throw error;
    await db.from("impact_entities").delete().eq("analysis_id", row.id);
    // Les recommandations déjà transformées en action sont conservées (sinon le lien serait perdu et
    // l'action pourrait être recréée en double) ; les autres sont remplacées par le nouveau calcul.
    const { data: used } = await db.from("action_plans").select("recommendation_id").eq("analysis_id", row.id).not("recommendation_id", "is", null);
    const keep = new Set((used ?? []).map((u) => u.recommendation_id as string));
    const { data: oldRecos } = await db.from("recommendations").select("id, title").eq("analysis_id", row.id);
    const toDelete = (oldRecos ?? []).filter((r) => !keep.has(r.id)).map((r) => r.id);
    if (toDelete.length) await db.from("recommendations").delete().in("id", toDelete);
    const keptTitles = new Set((oldRecos ?? []).filter((r) => keep.has(r.id)).map((r) => r.title));
    a.recommendations = a.recommendations.filter((r) => !keptTitles.has(r.title));
    if (a.entities.length) {
      await db.from("impact_entities").insert(a.entities.slice(0, 60).map((m) => ({
        organization_id: orgId, analysis_id: row.id, entity_type: m.entity_type, entity_id: m.entity_id, entity_label: m.entity_label,
        match_method: m.match_method, match_confidence: m.match_confidence, justification: m.justification, impact_dimensions: m.impact_dimensions,
      })));
    }
    if (a.recommendations.length) {
      await db.from("recommendations").insert(a.recommendations.map((r) => ({ organization_id: orgId, analysis_id: row.id, ...r })));
    }
  }
  return { analyzed: events.length, concerned };
}

/** Analyse, pour une organisation, les événements récents (après un import ou à la demande). */
export async function analyzeRecentForOrg(db: SupabaseClient, orgId: string, days = 90) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  // Lecture paginée : l'API renvoie au plus 1 000 lignes par requête (≈ 1 300 événements sur 90 jours
  // depuis l'ajout de Légifrance).
  const events: EventRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await db.from("external_events").select(EVENT_COLUMNS).gte("published_at", since).order("published_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw error;
    events.push(...((data ?? []) as EventRow[]));
    if (!data || data.length < 1000) break;
  }
  return analyzeForOrg(db, orgId, events);
}

/** Recalcule, pour une organisation, les analyses d'événements donnés (ex. après une évolution du moteur). */
export async function reanalyzeEvents(db: SupabaseClient, orgId: string, eventIds: string[]) {
  const events: EventRow[] = [];
  for (let i = 0; i < eventIds.length; i += 200) {
    const { data, error } = await db.from("external_events").select(EVENT_COLUMNS).in("id", eventIds.slice(i, i + 200));
    if (error) throw error;
    events.push(...((data ?? []) as EventRow[]));
  }
  return analyzeForOrg(db, orgId, events);
}

/** Analyse de nouveaux événements pour toutes les organisations (après une collecte). */
export async function analyzeEventsForAllOrgs(db: SupabaseClient, eventIds: string[]) {
  if (!eventIds.length) return { organizations: 0 };
  const events: EventRow[] = [];
  for (let i = 0; i < eventIds.length; i += 200) {
    const { data, error } = await db.from("external_events").select(EVENT_COLUMNS).in("id", eventIds.slice(i, i + 200));
    if (error) throw error;
    events.push(...((data ?? []) as EventRow[]));
  }
  const { data: orgs } = await db.from("organizations").select("id").neq("subscription_status", "expire").limit(10000);
  for (const o of orgs ?? []) {
    try {
      await analyzeForOrg(db, o.id, (events ?? []) as EventRow[]);
    } catch (e) {
      console.error(`[scoring] organisation ${o.id} :`, (e as Error).message);
    }
  }
  return { organizations: orgs?.length ?? 0 };
}
