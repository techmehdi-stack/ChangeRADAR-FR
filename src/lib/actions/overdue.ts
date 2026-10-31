import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Mailer } from "@/lib/email";

/** Date du jour à Paris, au format AAAA-MM-JJ. */
const todayParis = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * Notifie chaque responsable de ses actions en retard (planifié, quotidien). Une notification par
 * action et par échéance (clé de déduplication) : changer l'échéance relance l'alerte, pas le cron.
 * E-mail uniquement pour les nouvelles notifications et si l'utilisateur accepte les e-mails.
 */
export async function notifyOverdueActions(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000") {
  const today = todayParis();
  const { data: actions, error } = await db
    .from("action_plans")
    .select("id, organization_id, title, owner_id, due_date, organization:organizations!inner(subscription_status)")
    .in("status", ["a_traiter", "en_cours", "en_attente"])
    .neq("organization.subscription_status", "expire")
    .lt("due_date", today)
    .not("owner_id", "is", null)
    .limit(5000);
  if (error) throw error;
  if (!actions?.length) return { overdue: 0, notified: 0, emailed: 0 };

  const rows = actions.map((a) => ({
    organization_id: a.organization_id, user_id: a.owner_id, type: "action_overdue", title: "Action en retard",
    message: `${a.title} — échéance du ${new Date(a.due_date).toLocaleDateString("fr-FR", { timeZone: "UTC" })}`, link: `/actions/${a.id}`, ref_key: `${a.id}:${a.due_date}`,
  }));
  const { data: created, error: e2 } = await db.from("notifications").upsert(rows, { onConflict: "user_id,type,ref_key", ignoreDuplicates: true }).select("user_id, message, link");
  if (e2) throw e2;

  // Un seul e-mail récapitulatif par personne pour les nouveaux retards.
  const byUser = new Map<string, Array<{ message: string | null; link: string | null }>>();
  (created ?? []).forEach((n) => byUser.set(n.user_id, [...(byUser.get(n.user_id) ?? []), n]));
  let emailed = 0;
  if (byUser.size) {
    const { data: profiles } = await db.from("profiles").select("id, email, notification_preferences").in("id", [...byUser.keys()]);
    for (const p of profiles ?? []) {
      if (p.notification_preferences?.email_alerts === false) continue;
      const items = byUser.get(p.id) ?? [];
      const text = `Vous avez ${items.length} action(s) en retard :\n\n${items.map((i) => `• ${i.message}\n  ${appUrl}${i.link}`).join("\n")}\n\nCentre d'actions : ${appUrl}/actions?vue=retard`;
      const html = `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="font-size:18px">Actions en retard</h2><ul>${items.map((i) => `<li><a href="${escapeHtml(appUrl + i.link)}">${escapeHtml(i.message ?? "")}</a></li>`).join("")}</ul><p><a href="${escapeHtml(appUrl)}/actions?vue=retard">Ouvrir le centre d'actions</a></p></div>`;
      try {
        await mailer({ to: p.email, subject: `[ChangeRadar] ${items.length} action(s) en retard`, text, html });
        emailed += 1;
      } catch (e) {
        console.error("[retards] e-mail impossible :", (e as Error).message);
      }
    }
  }
  return { overdue: actions.length, notified: created?.length ?? 0, emailed };
}
