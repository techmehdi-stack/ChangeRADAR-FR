import type { SupabaseClient } from "@supabase/supabase-js";
import { fold, hasTerm } from "@/lib/impact/text";
import { ALL_IDBANKS, DESTATIS_CODES, DRIVERS, EVENT_EXCLUDE, EVENT_TERMS, MATERIALS, MATERIAL_BY_ID, type Material } from "./catalog";
import { destatisConfigured, fetchDestatisSeries } from "./destatis";
import { EC_SERIES, fetchEcCereals } from "./agrifood";
import { fetchInseeSeries } from "./insee";
import { materialSector } from "@/lib/sector-profile";

/** Seuil d'alerte : variation sur 3 mois, en valeur absolue (signalée dans le résumé et à l'écran). */
export const ALERT_PCT = 10;

/**
 * Collecte des séries du catalogue (tâche « radar », une fois par jour au plus) : 37 mois d'historique,
 * mise à jour par période (une valeur révisée par l'INSEE remplace l'ancienne).
 */
export async function collectPrices(db: SupabaseClient, now = new Date()) {
  const { data: last } = await db.from("price_series").select("fetched_at").order("fetched_at", { ascending: false }).limit(1).maybeSingle();
  if (last && now.getTime() - new Date(last.fetched_at).getTime() < 20 * 3_600_000) {
    // Jeton Destatis ajouté depuis la dernière collecte (constaté en production le 01/11/2026) : collecte immédiate
    // plutôt que le lendemain, tant qu'aucune série Destatis n'est enregistrée.
    const { count } = destatisConfigured() ? await db.from("price_series").select("idbank", { count: "exact", head: true }).like("idbank", "destatis:%") : { count: 1 };
    if (count) return { skipped: true, series: 0, observations: 0 };
  }
  const start = new Date(Date.UTC(now.getUTCFullYear() - 3, now.getUTCMonth(), 1)).toISOString().slice(0, 7);
  const series = await fetchInseeSeries(ALL_IDBANKS, start);
  // Céréales (Commission européenne, hebdomadaire) : une erreur n'empêche pas les autres séries.
  let ecError: string | null = null;
  try {
    series.push(...(await fetchEcCereals(new Date(Date.UTC(now.getUTCFullYear() - 3, now.getUTCMonth(), 1)))));
  } catch (e) {
    ecError = (e as Error).message;
  }
  // Polymères détaillés (Destatis) : seulement si un jeton est configuré ; une erreur n'empêche pas les séries INSEE.
  let destatisError: string | null = null;
  if (destatisConfigured()) {
    try {
      const de = await fetchDestatisSeries(DESTATIS_CODES, now.getUTCFullYear() - 3);
      for (const s of de) s.title = MATERIALS.find((m) => m.idbank === s.idbank)?.label ?? s.title;
      series.push(...de);
    } catch (e) {
      destatisError = (e as Error).message;
    }
  }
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
  const expected = [...ALL_IDBANKS, ...EC_SERIES.map((s) => s.idbank), ...(destatisConfigured() ? DESTATIS_CODES.map((c) => `destatis:${c}`) : [])];
  const missing = expected.filter((id) => !series.some((s) => s.idbank === id));
  return { skipped: false, series: series.length, observations, missing, cereales: ecError ?? "ok", destatis: destatisConfigured() ? (destatisError ?? "ok") : "non configuré" };
}

export type Variation = { pct3: number | null; pct12: number | null };

/** Variations sur 3 et 12 mois à partir de la série mensuelle triée (fonction pure, testée). */
export function variations(obs: Array<{ period: string; value: number }>): Variation {
  const last = obs.at(-1);
  if (!last) return { pct3: null, pct12: null };
  // Valeur à la même date N mois plus tôt, ou la plus proche à 10 jours près (séries hebdomadaires des céréales :
  // la semaine cotée peut commencer juste avant ou juste après) ; sinon pas de variation plutôt qu'une comparaison faussée.
  const back = (months: number) => {
    const d = new Date(`${last.period}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - months);
    const target = d.getTime();
    let best: { period: string; value: number } | undefined;
    for (const o of obs) {
      const gap = Math.abs(new Date(`${o.period}T00:00:00Z`).getTime() - target);
      if (gap <= 10 * 86_400_000 && (!best || gap < Math.abs(new Date(`${best.period}T00:00:00Z`).getTime() - target))) best = o;
    }
    return best;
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
    for (const m of MATERIALS) if (m.sectors.includes(materialSector(industry) as string)) out.push({ material: m, reason: `Matière courante du secteur « ${industry} »`, via: "secteur" });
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

export type RelatedEvent = { id: string; title: string; published_at: string | null; category: string; source_id?: string };
export type MaterialView = MaterialMatch & {
  series: { title: string; unit: string | null; lastPeriod: string | null; lastValue: number | null; stopped: boolean; inseeUpdatedAt: string | null } | null;
  points: Array<{ period: string; value: number }>;
  variation: Variation;
  /** Coûts amont (énergie, matières) et leur variation. */
  drivers: Array<{ id: string; label: string; variation: Variation }>;
  /** Textes récents du Radar qui citent la matière (antidumping, sanctions, réglementation). */
  events: RelatedEvent[];
};

const EVENT_PRIORITY: Record<string, number> = { commercial: 0, geopolitical: 1, economic: 2, regulatory: 3 };
/**
 * Textes sans effet sur un prix, constatés sur les données réelles (01/11/2026) : homologations de pesticides
 * (« phosphure d'aluminium »), conventions collectives (« cafés », « industrie du ciment »), décisions individuelles
 * (autorisation de fourniture de gaz, permis minier), catalogues de variétés de semences (blé, soja).
 */
const NO_PRICE_EFFECT = /\b(substances? actives?|phytopharmaceutiques?|limites maximales applicables aux residus|convention collective|conventions collectives|accord interbranche|avenant|autorisant l exercice|autorisant la societe|indication geographique|appellation d origine|octroi|permis exclusif|concession|varietes|catalogue officiel des especes|portant agrement|portant nomination)\b/;

/**
 * Événements du Radar qui citent une matière (fonction pure, testée) : termes précis cherchés dans le titre,
 * mesures commerciales et sanctions d'abord, puis les plus récents ; 3 au plus.
 */
export function relatedEvents(materialId: string, events: RelatedEvent[], limit = 3): RelatedEvent[] {
  const terms = EVENT_TERMS[materialId];
  if (!terms?.length) return [];
  const exclude = EVENT_EXCLUDE[materialId] ?? [];
  return events
    .filter((e) => {
      const t = fold(e.title);
      return e.category in EVENT_PRIORITY && !NO_PRICE_EFFECT.test(t) && terms.some((x) => hasTerm(t, x)) && !exclude.some((x) => hasTerm(t, x));
    })
    .sort((a, b) => EVENT_PRIORITY[a.category] - EVENT_PRIORITY[b.category] || (b.published_at ?? "").localeCompare(a.published_at ?? ""))
    .slice(0, limit);
}

/** Fortes variations publiées récemment par l'INSEE (résumé hebdomadaire : une seule fois par publication). */
export function recentStrongMoves(views: MaterialView[], since: string): Array<{ label: string; pct3: number; period: string }> {
  return views
    .filter((v) => v.variation.pct3 !== null && Math.abs(v.variation.pct3) >= ALERT_PCT && (v.series?.inseeUpdatedAt ?? "") >= since)
    .map((v) => ({ label: v.material.label, pct3: v.variation.pct3!, period: v.series!.lastPeriod ?? "" }));
}

/**
 * Relevés de prix depuis `since`, page par page : l'API Supabase en ligne renvoie au plus 1 000 lignes par réponse
 * (une seule requête limitée à 10 000 ne recevait que les relevés les plus anciens ; audit SEO du 12/11/2026).
 */
async function allObservations(db: SupabaseClient, ids: string[], since: string): Promise<{ data: Array<{ idbank: string; period: string; value: number | string }> }> {
  const PAGE = 1000;
  const rows: Array<{ idbank: string; period: string; value: number | string }> = [];
  for (let from = 0; from < 200_000; from += PAGE) {
    const { data, error } = await db.from("price_observations").select("idbank, period, value").in("idbank", ids).gte("period", since)
      .order("idbank").order("period").range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows };
}

/**
 * Données d'affichage pour une liste de matières (24 derniers mois). `context` ajoute les coûts amont et les
 * événements du Radar des 90 derniers jours (écran des matières ; inutile pour le résumé hebdomadaire).
 */
export async function loadMaterialViews(db: SupabaseClient, matches: MaterialMatch[], context = false): Promise<MaterialView[]> {
  if (!matches.length) return [];
  const driverIds = context ? [...new Set(matches.flatMap((m) => DRIVERS[m.material.id] ?? []))] : [];
  const ids = [...new Set([...matches.map((m) => m.material.idbank), ...driverIds.map((d) => MATERIAL_BY_ID[d]?.idbank).filter(Boolean)])];
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - 26);
  const recent = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: series }, { data: obs }, { data: evs }] = await Promise.all([
    db.from("price_series").select("idbank, title, unit, last_period, last_value, stopped, insee_updated_at").in("idbank", ids),
    allObservations(db, ids, since.toISOString().slice(0, 10)),
    context
      ? db.from("external_events").select("id, title, published_at, category, source_id").gte("published_at", recent).in("category", Object.keys(EVENT_PRIORITY)).order("published_at", { ascending: false }).limit(8000)
      : Promise.resolve({ data: [] as RelatedEvent[] }),
  ]);
  const pointsOf = (idbank: string) => (obs ?? []).filter((o) => o.idbank === idbank).map((o) => ({ period: o.period as string, value: Number(o.value) }));
  return matches.map((m) => {
    const s = (series ?? []).find((x) => x.idbank === m.material.idbank);
    const points = pointsOf(m.material.idbank);
    return {
      ...m,
      series: s ? { title: s.title, unit: s.unit, lastPeriod: s.last_period, lastValue: s.last_value == null ? null : Number(s.last_value), stopped: s.stopped, inseeUpdatedAt: s.insee_updated_at } : null,
      points,
      variation: variations(points),
      drivers: context ? (DRIVERS[m.material.id] ?? []).map((d) => MATERIAL_BY_ID[d]).filter(Boolean).map((d) => ({ id: d.id, label: d.label, variation: variations(pointsOf(d.idbank)) })) : [],
      events: context ? relatedEvents(m.material.id, (evs ?? []) as RelatedEvent[]) : [],
    };
  });
}
