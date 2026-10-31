import type { SupabaseClient } from "@supabase/supabase-js";
import { fold, hasTerm } from "@/lib/impact/text";
import { ALL_IDBANKS, MATERIALS, type Material } from "./catalog";
import { fetchInseeSeries } from "./insee";

/** Seuil d'alerte : variation sur 3 mois, en valeur absolue (signalée dans le résumé et à l'écran). */
export const ALERT_PCT = 10;

/**
 * Collecte des séries du catalogue (tâche « radar », une fois par jour au plus) : 37 mois d'historique,
 * mise à jour par période (une valeur révisée par l'INSEE remplace l'ancienne).
 */
export async function collectPrices(db: SupabaseClient, now = new Date()) {
  const { data: last } = await db.from("price_series").select("fetched_at").order("fetched_at", { ascending: false }).limit(1).maybeSingle();
  if (last && now.getTime() - new Date(last.fetched_at).getTime() < 20 * 3_600_000) return { skipped: true, series: 0, observations: 0 };
  const start = new Date(Date.UTC(now.getUTCFullYear() - 3, now.getUTCMonth(), 1)).toISOString().slice(0, 7);
  const series = await fetchInseeSeries(ALL_IDBANKS, start);
  let observations = 0;
  for (const s of series) {
    const latest = s.observations.at(-1);
    const { error } = await db.from("price_series").upsert({
      idbank: s.idbank, title: s.title, unit: s.unit, stopped: s.stopped, last_period: latest?.period ?? null, last_value: latest?.value ?? null,
      insee_updated_at: s.updatedAt, fetched_at: now.toISOString(),
    });
    if (error) throw new Error(error.message);
    if (s.observations.length) {
      const { error: e2 } = await db.from("price_observations").upsert(s.observations.map((o) => ({ idbank: s.idbank, period: o.period, value: o.value })));
      if (e2) throw new Error(e2.message);
      observations += s.observations.length;
    }
  }
  const missing = ALL_IDBANKS.filter((id) => !series.some((s) => s.idbank === id));
  return { skipped: false, series: series.length, observations, missing };
}

export type Variation = { pct3: number | null; pct12: number | null };

/** Variations sur 3 et 12 mois à partir de la série mensuelle triée (fonction pure, testée). */
export function variations(obs: Array<{ period: string; value: number }>): Variation {
  const last = obs.at(-1);
  if (!last) return { pct3: null, pct12: null };
  const back = (months: number) => {
    const d = new Date(`${last.period}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - months);
    const p = d.toISOString().slice(0, 10);
    return obs.find((o) => o.period === p);
  };
  const pct = (o?: { value: number }) => (o && o.value ? Math.round(((last.value - o.value) / o.value) * 1000) / 10 : null);
  return { pct3: pct(back(3)), pct12: pct(back(12)) };
}

export type MaterialMatch = { material: Material; reason: string; via: "achats" | "secteur" };

/**
 * Matières qui concernent l'entreprise (fonction pure, testée) : d'abord celles citées dans ses familles d'achats,
 * articles ou fournisseurs ; à défaut de données d'achats, celles de son secteur.
 */
export function matchMaterials(purchaseTerms: string[], industry: string | null): MaterialMatch[] {
  const out: MaterialMatch[] = [];
  const labels = purchaseTerms.map((t) => t.trim()).filter(Boolean);
  for (const m of MATERIALS) {
    const hit = labels.find((l) => m.keywords.some((k) => hasTerm(fold(l), k)));
    if (hit) out.push({ material: m, reason: `Lié à vos achats : « ${hit} »`, via: "achats" });
  }
  if (!out.length && industry) {
    for (const m of MATERIALS) if (m.sectors.includes(industry)) out.push({ material: m, reason: `Matière courante du secteur « ${industry} »`, via: "secteur" });
  }
  return out;
}

/** Libellés d'achats de l'organisation : familles, articles, catégories fournisseurs, éléments de cartographie. */
export async function purchaseTermsOf(db: SupabaseClient, orgId?: string): Promise<string[]> {
  // Client utilisateur : la sécurité au niveau des lignes limite déjà à l'organisation ; client service : filtre explicite.
  let sq = db.from("suppliers").select("purchase_category").limit(2000);
  let pq = db.from("products").select("name, category").limit(5000);
  let nq = db.from("dependency_nodes").select("name, type").in("type", ["famille", "produit"]).limit(2000);
  if (orgId) {
    sq = sq.eq("organization_id", orgId);
    pq = pq.eq("organization_id", orgId);
    nq = nq.eq("organization_id", orgId);
  }
  const [s, p, n] = await Promise.all([sq, pq, nq]);
  const terms = new Set<string>();
  (s.data ?? []).forEach((r) => r.purchase_category && terms.add(r.purchase_category));
  (p.data ?? []).forEach((r) => { if (r.category) terms.add(r.category); if (r.name) terms.add(r.name); });
  (n.data ?? []).forEach((r) => r.name && terms.add(r.name));
  return [...terms].slice(0, 3000);
}

export type MaterialView = MaterialMatch & { series: { title: string; unit: string | null; lastPeriod: string | null; lastValue: number | null; stopped: boolean; inseeUpdatedAt: string | null } | null; points: Array<{ period: string; value: number }>; variation: Variation };

/** Fortes variations publiées récemment par l'INSEE (résumé hebdomadaire : une seule fois par publication). */
export function recentStrongMoves(views: MaterialView[], since: string): Array<{ label: string; pct3: number; period: string }> {
  return views
    .filter((v) => v.variation.pct3 !== null && Math.abs(v.variation.pct3) >= ALERT_PCT && (v.series?.inseeUpdatedAt ?? "") >= since)
    .map((v) => ({ label: v.material.label, pct3: v.variation.pct3!, period: v.series!.lastPeriod ?? "" }));
}

/** Données d'affichage pour une liste de matières (24 derniers mois). */
export async function loadMaterialViews(db: SupabaseClient, matches: MaterialMatch[]): Promise<MaterialView[]> {
  const ids = [...new Set(matches.map((m) => m.material.idbank))];
  if (!ids.length) return [];
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - 26);
  const [{ data: series }, { data: obs }] = await Promise.all([
    db.from("price_series").select("idbank, title, unit, last_period, last_value, stopped, insee_updated_at").in("idbank", ids),
    db.from("price_observations").select("idbank, period, value").in("idbank", ids).gte("period", since.toISOString().slice(0, 10)).order("period").limit(5000),
  ]);
  return matches.map((m) => {
    const s = (series ?? []).find((x) => x.idbank === m.material.idbank);
    const points = (obs ?? []).filter((o) => o.idbank === m.material.idbank).map((o) => ({ period: o.period as string, value: Number(o.value) }));
    return {
      ...m,
      series: s ? { title: s.title, unit: s.unit, lastPeriod: s.last_period, lastValue: s.last_value == null ? null : Number(s.last_value), stopped: s.stopped, inseeUpdatedAt: s.insee_updated_at } : null,
      points,
      variation: variations(points),
    };
  });
}
