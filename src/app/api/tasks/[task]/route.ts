import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/security/cron-auth";
import { TASKS, isTaskName } from "@/lib/pipeline/tasks";
import { recordTaskRun } from "@/lib/freshness-store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Exécute une tâche planifiée (workflows n8n) : `POST /api/tasks/{radar|sources|fournisseurs|retards|maintenance}`
 * avec `Authorization: Bearer $CRON_SECRET`. Réponse JSON ; statut 500 en cas d'échec, pour que n8n le signale.
 */
async function handle(request: Request, { params }: { params: Promise<{ task: string }> }) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const { task } = await params;
  if (!isTaskName(task)) return NextResponse.json({ error: "Tâche inconnue", taches: Object.keys(TASKS) }, { status: 404 });
  const started = Date.now();
  try {
    const result = await TASKS[task].run();
    await recordTaskRun(task, true, Date.now() - started);
    return NextResponse.json({ task, ok: true, duration_ms: Date.now() - started, result });
  } catch (e) {
    console.error(`[tâche ${task}]`, e);
    await recordTaskRun(task, false, Date.now() - started);
    return NextResponse.json({ task, ok: false, duration_ms: Date.now() - started, error: (e as Error).message }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
