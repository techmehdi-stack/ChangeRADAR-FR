import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/security/cron-auth";
import { TASKS } from "@/lib/pipeline/tasks";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Point d'entrée unique du planificateur (Vercel Cron, 1 appel par jour) : enchaîne toutes les tâches.
 * Une tâche en échec n'empêche pas les suivantes. Avec n8n, préférez `/api/tasks/{tâche}`.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const out: Record<string, unknown> = {};
  let failed = false;
  for (const name of ["maintenance", "sources", "fournisseurs", "radar", "retards"] as const) {
    try {
      out[name] = await TASKS[name].run();
    } catch (e) {
      failed = true;
      console.error(`[cron ${name}]`, e);
      out[name] = { error: (e as Error).message };
    }
  }
  return NextResponse.json(out, { status: failed ? 500 : 200 });
}
