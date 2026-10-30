import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OPEN_STATUSES, isOverdue } from "@/lib/impact/labels";
import { delta, inRange, type Period, type Range } from "./period";

/**
 * Rapport périodique (CDC module 6) calculé à partir des données réelles de l'organisation,
 * lues sous la session de l'utilisateur (RLS). Aucun chiffre n'est estimé ni complété : une donnée
 * absente est signalée dans `notes`.
 */
export type Level = "critique" | "eleve" | "modere" | "faible";
export const LEVELS: Level[] = ["critique", "eleve", "modere", "faible"];
export const LEVEL_LABEL: Record<Level, string> = { critique: "Critique", eleve: "Élevé", modere: "Modéré", faible: "Faible" };

export type ReportEvent = { id: string; title: string; category: string; source: string; published_at: string; score: number; level: Level; match_level: string; status: string };
export type ReportSupplier = { id: string; name: string; country: string | null; criticality: string | null; annual: number | null; events: number; maxScore: number; maxLevel: Level; topEvent: string };
export type ReportAction = { id: string; title: string; status: string; priority: string; due_date: string | null; owner: string; completed_at: string | null; created_at: string };
export type ReportSignal = { supplier: string; title: string; severity: string; date: string };

export type Report = {
  period: Period;
  organization: string;
  generatedAt: string;
  kpis: {
    analysed: { value: number; prev: number; diff: number; pct: number | null };
    highCritical: { value: number; prev: number; diff: number; pct: number | null };
    exposedSuppliers: number;
    actionsCreated: { value: number; prev: number; diff: number; pct: number | null };
    actionsCompleted: { value: number; prev: number; diff: number; pct: number | null };
    openActions: number;
    overdueActions: number;
    newAlerts: { value: number; prev: number; diff: number; pct: number | null };
    supplierSignals: number;
  };
  levels: Record<Level, number>;
  categories: Array<{ category: string; count: number }>;
  evolution: Array<{ label: string; start: string } & Record<Level, number>>;
  events: ReportEvent[];
  suppliers: ReportSupplier[];
  overdue: ReportAction[];
  completed: ReportAction[];
  created: ReportAction[];
  signals: ReportSignal[];
  notes: string[];
};

const parisDate = (ts: string | null | undefined) => (ts ? new Date(ts).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) : null);
const RANK: Record<Level, number> = { faible: 0, modere: 1, eleve: 2, critique: 3 };

type AnalysisRow = { id: string; score: number; level: Level; match_level: string; status: string; event: { id: string; title: string; category: string; source_id: string; published_at: string | null } };

async function chunked<T>(ids: string[], fn: (part: string[]) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...((await fn(ids.slice(i, i + 100))).data ?? []));
  return out;
}

export async function buildReport(db: SupabaseClient, orgId: string, period: Period, today: string): Promise<Report> {
  const history: Range = { start: period.buckets[0].start, end: period.end };
  const [{ data: org }, analysesRes, actionsRes, alertsRes, signalsRes] = await Promise.all([
    db.from("organizations").select("name").eq("id", orgId).single(),
    db
      .from("impact_analyses")
      .select("id, score, level, match_level, status, event:external_events!inner(id, title, category, source_id, published_at)")
      .eq("organization_id", orgId)
      .neq("status", "ecartee")
      .gte("event.published_at", history.start < period.prev.start ? history.start : period.prev.start)
      .lt("event.published_at", period.end)
      .limit(10000),
    db.from("action_plans").select("id, title, status, priority, due_date, owner_id, created_at, completed_at").eq("organization_id", orgId).limit(10000),
    db.from("alerts").select("created_at").eq("organization_id", orgId).gte("created_at", `${period.prev.start}T00:00:00Z`).limit(10000),
    db
      .from("supplier_events")
      .select("title, severity, event_date, supplier:suppliers(name)")
      .eq("organization_id", orgId).eq("is_baseline", false)
      .gte("event_date", period.start).lt("event_date", period.end)
      .order("event_date", { ascending: false }).limit(200),
  ]);
  for (const r of [analysesRes, actionsRes, alertsRes, signalsRes]) if (r.error) throw new Error(r.error.message);

  const analyses = (analysesRes.data ?? []) as unknown as AnalysisRow[];
  const current = analyses.filter((a) => inRange(a.event.published_at, period));
  const previous = analyses.filter((a) => inRange(a.event.published_at, period.prev));
  const high = (rows: AnalysisRow[]) => rows.filter((a) => a.level === "critique" || a.level === "eleve").length;

  const levels = Object.fromEntries(LEVELS.map((l) => [l, current.filter((a) => a.level === l).length])) as Record<Level, number>;
  const catMap = new Map<string, number>();
  current.forEach((a) => catMap.set(a.event.category, (catMap.get(a.event.category) ?? 0) + 1));
  const evolution = period.buckets.map((b) => {
    const rows = analyses.filter((a) => inRange(a.event.published_at, b));
    return { label: b.label, start: b.start, ...(Object.fromEntries(LEVELS.map((l) => [l, rows.filter((a) => a.level === l).length])) as Record<Level, number>) };
  });

  const events: ReportEvent[] = current
    .map((a) => ({ id: a.event.id, title: a.event.title, category: a.event.category, source: a.event.source_id, published_at: a.event.published_at!, score: a.score, level: a.level, match_level: a.match_level, status: a.status }))
    .sort((x, y) => y.score - x.score || y.published_at.localeCompare(x.published_at));

  // Fournisseurs exposés : rapprochés (correspondance établie) d'un événement de la période de niveau modéré ou plus.
  const relevant = current.filter((a) => RANK[a.level] >= RANK.modere);
  const entities = await chunked(relevant.map((a) => a.id), (part) =>
    db.from("impact_entities").select("analysis_id, entity_id, match_confidence").eq("organization_id", orgId).eq("entity_type", "supplier").neq("match_confidence", "non_etablie").in("analysis_id", part),
  );
  const bySupplier = new Map<string, AnalysisRow[]>();
  for (const e of entities as Array<{ analysis_id: string; entity_id: string }>) {
    const a = relevant.find((x) => x.id === e.analysis_id);
    if (a) bySupplier.set(e.entity_id, [...(bySupplier.get(e.entity_id) ?? []), a]);
  }
  const supplierIds = [...bySupplier.keys()].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const supplierRows = await chunked(supplierIds, (part) =>
    db.from("suppliers").select("id, name, country, criticality, annual_purchase_amount").eq("organization_id", orgId).in("id", part),
  ) as Array<{ id: string; name: string; country: string | null; criticality: string | null; annual_purchase_amount: number | null }>;
  const suppliers: ReportSupplier[] = supplierRows.map((s) => {
    const rows = bySupplier.get(s.id)!.sort((x, y) => y.score - x.score);
    return { id: s.id, name: s.name, country: s.country, criticality: s.criticality, annual: s.annual_purchase_amount == null ? null : Number(s.annual_purchase_amount), events: new Set(rows.map((r) => r.event.id)).size, maxScore: rows[0].score, maxLevel: rows[0].level, topEvent: rows[0].event.title };
  }).sort((x, y) => y.maxScore - x.maxScore || y.events - x.events);

  const actionRows = actionsRes.data ?? [];
  const ownerIds = [...new Set(actionRows.map((a) => a.owner_id).filter(Boolean))] as string[];
  const { data: people } = ownerIds.length ? await db.from("profiles").select("id, full_name, email").in("id", ownerIds) : { data: [] };
  const toAction = (a: (typeof actionRows)[number]): ReportAction => {
    const p = (people ?? []).find((x) => x.id === a.owner_id);
    return { id: a.id, title: a.title, status: a.status, priority: a.priority, due_date: a.due_date, owner: p ? p.full_name || p.email : "Non attribuée", completed_at: parisDate(a.completed_at), created_at: parisDate(a.created_at)! };
  };
  const created = actionRows.filter((a) => inRange(parisDate(a.created_at), period));
  const createdPrev = actionRows.filter((a) => inRange(parisDate(a.created_at), period.prev));
  const completed = actionRows.filter((a) => a.status === "termine" && inRange(parisDate(a.completed_at), period));
  const completedPrev = actionRows.filter((a) => a.status === "termine" && inRange(parisDate(a.completed_at), period.prev));
  const overdue = actionRows.filter((a) => isOverdue(a.due_date, a.status, today)).sort((x, y) => (x.due_date ?? "").localeCompare(y.due_date ?? ""));
  const alertDates = (alertsRes.data ?? []).map((a) => parisDate(a.created_at));
  const newAlerts = alertDates.filter((d) => inRange(d, period)).length;
  const prevAlerts = alertDates.filter((d) => inRange(d, period.prev)).length;

  const signals: ReportSignal[] = (signalsRes.data ?? []).map((s) => ({ supplier: (s.supplier as unknown as { name: string } | null)?.name ?? "—", title: s.title, severity: s.severity, date: s.event_date }));

  const notes: string[] = [];
  if (period.end > today) notes.push("Période en cours : les chiffres évolueront jusqu'à sa fin.");
  if (!analyses.length) notes.push("Aucun événement analysé pour votre organisation sur l'historique affiché : vérifiez la collecte du Radar et vos données internes.");
  if (!current.length && analyses.length) notes.push("Aucun événement publié sur la période n'a été analysé pour votre organisation.");
  if (relevant.length && !suppliers.length) notes.push("Aucun fournisseur n'est rapproché des événements de la période : complétez pays, secteurs et articles fournis pour améliorer le rapprochement.");
  notes.push("Les niveaux d'impact sont ceux de l'analyse en vigueur à la date du rapport ; les événements écartés manuellement ne sont pas comptés.");
  notes.push("Les événements sont rattachés à la période selon leur date de publication officielle.");

  const d = (v: number, p: number) => ({ value: v, prev: p, ...delta(v, p) });
  return {
    period,
    organization: org?.name ?? "",
    generatedAt: new Date().toISOString(),
    kpis: {
      analysed: d(current.length, previous.length),
      highCritical: d(high(current), high(previous)),
      exposedSuppliers: suppliers.length,
      actionsCreated: d(created.length, createdPrev.length),
      actionsCompleted: d(completed.length, completedPrev.length),
      openActions: actionRows.filter((a) => (OPEN_STATUSES as readonly string[]).includes(a.status)).length,
      overdueActions: overdue.length,
      newAlerts: d(newAlerts, prevAlerts),
      supplierSignals: signals.length,
    },
    levels,
    categories: [...catMap.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    evolution,
    events,
    suppliers,
    overdue: overdue.map(toAction),
    completed: completed.map(toAction),
    created: created.map(toAction),
    signals,
    notes,
  };
}
