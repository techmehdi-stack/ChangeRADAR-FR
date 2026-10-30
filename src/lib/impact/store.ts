import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { analyzeImpact, inferThemes } from "./analyze";
import { nameKey, type PlannedLink, type PlannedNode } from "./csv";
import type { ImpactAnalysis, MapLink, MapNode } from "./types";
import type { DiffPart } from "@/lib/core/diff";

const CHUNK = 500;

/**
 * Enregistre une cartographie importée (client utilisateur : RLS → administrateur uniquement).
 * Les éléments existants sont conservés et complétés ; les liens en double sont ignorés.
 */
export async function saveImport(db: SupabaseClient, organizationId: string, plan: { nodes: PlannedNode[]; links: PlannedLink[] }) {
  const { data: suppliers } = await db.from("suppliers").select("id, siren");
  const supplierBySiren = new Map((suppliers ?? []).map((s) => [s.siren, s.id]));

  const rows = plan.nodes.map((n) => ({
    organization_id: organizationId,
    type: n.type,
    name: n.name,
    name_key: nameKey(n.name),
    themes: inferThemes(n.name),
    ...(n.owner ? { owner: n.owner } : {}),
    ...(n.siren ? { siren: n.siren, supplier_id: supplierBySiren.get(n.siren) ?? null } : {}),
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    // ignoreDuplicates : un élément déjà présent (modifié à la main) n'est pas écrasé.
    const { error } = await db.from("dependency_nodes").upsert(rows.slice(i, i + CHUNK), { onConflict: "organization_id,type,name_key", ignoreDuplicates: true });
    if (error) throw error;
  }

  const { data: all, error: e2 } = await db.from("dependency_nodes").select("id, type, name_key");
  if (e2) throw e2;
  const idOf = new Map((all ?? []).map((n) => [`${n.type}:${n.name_key}`, n.id as string]));
  const linkRows = plan.links
    .map((l) => ({
      organization_id: organizationId,
      from_node: idOf.get(`${l.from.type}:${nameKey(l.from.name)}`),
      to_node: idOf.get(`${l.to.type}:${nameKey(l.to.name)}`),
      relation: l.relation,
    }))
    .filter((l) => l.from_node && l.to_node && l.from_node !== l.to_node);
  for (let i = 0; i < linkRows.length; i += CHUNK) {
    const { error } = await db.from("dependency_links").upsert(linkRows.slice(i, i + CHUNK), { onConflict: "from_node,to_node,relation", ignoreDuplicates: true });
    if (error) throw error;
  }
  return { nodes: rows.length, links: linkRows.length };
}

export async function loadMap(db: SupabaseClient, organizationId: string): Promise<{ nodes: MapNode[]; links: MapLink[] }> {
  const [{ data: nodes, error }, { data: links, error: e2 }] = await Promise.all([
    db.from("dependency_nodes").select("id, type, name, keywords, themes, owner").eq("organization_id", organizationId).limit(5000),
    db.from("dependency_links").select("from_node, to_node, relation").eq("organization_id", organizationId).limit(20000),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  return { nodes: (nodes ?? []) as MapNode[], links: (links ?? []) as MapLink[] };
}

/** Texte soumis à l'analyse : lignes ajoutées et retirées + résumé (pas le document entier, pour rester ciblé). */
export function changeTextOf(alert: { title: string; summary: { changes?: string[] } | null; diff: DiffPart[] | null }): string {
  const diff = (alert.diff ?? []).filter((p) => p.type !== "context").map((p) => p.text.split("\n").map((l) => `${p.type === "added" ? "+" : "-"} ${l}`).join("\n"));
  // Les lignes de la comparaison passent en premier : la preuve citée est alors le texte officiel lui-même.
  return [...diff, alert.title, ...(alert.summary?.changes ?? [])].join("\n");
}

/**
 * (Re)génère la fiche d'impact d'une alerte avec le client service role (pipeline, cron) ou
 * après contrôle d'accès (action utilisateur). Les champs saisis par l'équipe (statut,
 * responsable, échéance, commentaire, actions) sont conservés ; seules les actions suggérées
 * nouvelles sont ajoutées.
 */
export async function generateImpact(admin: SupabaseClient, alertId: string): Promise<{ id: string; analysis: ImpactAnalysis }> {
  const { data: alert, error } = await admin.from("alerts").select("id, organization_id, title, summary, diff").eq("id", alertId).single();
  if (error) throw error;
  const map = await loadMap(admin, alert.organization_id);
  const analysis = analyzeImpact(changeTextOf(alert), map.nodes, map.links);

  const { data: assessment, error: e2 } = await admin
    .from("impact_assessments")
    .upsert({ organization_id: alert.organization_id, alert_id: alertId, analysis, generated_at: new Date().toISOString() }, { onConflict: "alert_id" })
    .select("id")
    .single();
  if (e2) throw e2;

  // Actions suggérées : versées au centre d'actions, rattachées à l'alerte (sans doublon de libellé).
  const { data: existing } = await admin.from("action_plans").select("title").eq("alert_id", alertId);
  const known = new Set((existing ?? []).map((a) => a.title));
  const fresh = analysis.actions.filter((a) => !known.has(a.label));
  if (fresh.length) {
    const { error: e3 } = await admin.from("action_plans").insert(
      fresh.map((a) => ({
        organization_id: alert.organization_id, title: a.label.slice(0, 300), source: "alerte", suggested: true,
        alert_id: alertId, node_id: a.node_id, priority: "moyenne",
      })),
    );
    if (e3) throw e3;
  }
  return { id: assessment.id, analysis };
}

/** Variante qui n'échoue jamais : l'absence de fiche ne doit pas bloquer la création d'une alerte. */
export async function generateImpactSafely(admin: SupabaseClient, alertId: string) {
  try {
    return await generateImpact(admin, alertId);
  } catch (e) {
    console.error("[impact] génération impossible :", (e as Error).message);
    return null;
  }
}
