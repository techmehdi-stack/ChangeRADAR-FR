import { NextResponse } from "next/server";
import { defaultMailer } from "@/lib/email";
import { LEGAL } from "@/lib/legal";
import { cleanRunUrl, cleanTasks, failureEmail } from "@/lib/pipeline/failure-alert";
import { isCronAuthorized } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic";

/** Prévient l'exploitant quand une tâche planifiée échoue (appelé par le planificateur, même secret que les tâches). */
export async function POST(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { tasks?: unknown; url?: unknown } | null;
  const to = process.env.DEMO_NOTIFY_EMAIL || LEGAL.editor.email;
  await defaultMailer(failureEmail({ to, tasks: cleanTasks(body?.tasks), url: cleanRunUrl(body?.url) }));
  return NextResponse.json({ ok: true });
}
