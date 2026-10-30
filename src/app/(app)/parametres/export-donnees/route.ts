import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Tables exportées : toutes les données métier de l'organisation (droit à la portabilité). */
const TABLES = [
  "organizations", "profiles", "industrial_sites", "suppliers", "supplier_events", "products", "supplier_products", "stock_records", "purchases",
  "imports", "dependency_nodes", "dependency_links", "sources", "document_versions", "check_runs", "alerts", "alert_comments", "impact_assessments",
  "impact_analyses", "impact_entities", "recommendations", "action_plans", "action_comments", "action_history", "notifications",
  "assistant_conversations", "assistant_messages", "audit_log",
] as const;
const PAGE = 1000;

/**
 * Export complet des données de l'organisation au format JSON (administrateurs). Lecture avec la
 * session de l'administrateur : la RLS garantit qu'aucune donnée d'une autre organisation n'est incluse.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("organization_id, role, email").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin") return new Response("Réservé aux administrateurs", { status: 403 });
  if (!(await allow("write", user.id))) return new Response("Trop de demandes", { status: 429 });

  const data: Record<string, unknown[]> = {};
  const errors: Record<string, string> = {};
  for (const table of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data: page, error } = await supabase.from(table).select("*").range(from, from + PAGE - 1);
      if (error) { errors[table] = error.message; break; }
      rows.push(...(page ?? []));
      if (!page || page.length < PAGE) break;
    }
    data[table] = rows;
  }
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "organization.export", details: { tables: TABLES.length, errors: Object.keys(errors) } });

  const body = JSON.stringify({
    format: "changeradar-export",
    version: 1,
    exported_at: new Date().toISOString(),
    organization_id: profile.organization_id,
    notes: [
      "Export des données de l'organisation (droit d'accès et de portabilité).",
      "Les conversations de l'assistant sont personnelles : seules celles de l'administrateur qui exporte sont incluses.",
      "Les événements externes (textes officiels) sont publics et partagés : seuls ceux analysés sont référencés via impact_analyses.event_id.",
    ],
    errors,
    data,
  }, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="changeradar-export-${stamp}.json"`, "Cache-Control": "no-store" },
  });
}
