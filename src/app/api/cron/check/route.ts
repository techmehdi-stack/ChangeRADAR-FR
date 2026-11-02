import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/security/cron-auth";
import { TASKS } from "@/lib/pipeline/tasks";
import { recordTaskRun } from "@/lib/freshness-store";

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
  // Le résumé hebdomadaire part au premier passage du lundi (une fois par semaine ISO, voir lib/digest).
  const names = ["maintenance", "sources", "fournisseurs", "radar", "retards", ...(new Date().getUTCDay() === 1 ? (["resume"] as const) : [])] as const;
  for (const name of names) {
    const started = Date.now();
    try {
      out[name] = await TASKS[name].run();
      await recordTaskRun(name, true, Date.now() - started);
    } catch (e) {
      failed = true;
      await recordTaskRun(name, false, Date.now() - started);
      console.error(`[cron ${name}]`, e);
      out[name] = { error: (e as Error).message };
    }
  }
  return NextResponse.json(out, { status: failed ? 500 : 200 });
}
