import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Dernière exécution d'une tâche planifiée (date de fraîcheur des pages). Une erreur d'écriture n'échoue pas la tâche. */
export async function recordTaskRun(task: string, ok: boolean, durationMs: number) {
  try {
    const { error } = await createAdminClient().from("task_runs").upsert({ task, ok, duration_ms: durationMs, finished_at: new Date().toISOString() });
    if (error) console.error("[fraîcheur]", error.message);
  } catch (e) {
    console.error("[fraîcheur]", (e as Error).message);
  }
}
