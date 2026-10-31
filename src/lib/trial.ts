import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Mailer } from "@/lib/email";
import { REMINDER_DAYS, subscriptionState } from "@/lib/subscription";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Maintenance quotidienne de l'essai gratuit : expiration des essais échus, puis rappel aux
 * administrateurs à J-7 et J-1. Une notification par administrateur et par échéance (clé de
 * déduplication) : relancer la tâche ne renvoie ni notification ni e-mail.
 */
export async function runTrialMaintenance(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000", now = new Date()) {
  const { data: expired, error } = await db.rpc("expire_trials");
  if (error) throw new Error(error.message);

  const { data: orgs, error: e2 } = await db.from("organizations").select("id, name, trial_ends_at").eq("subscription_status", "essai").not("trial_ends_at", "is", null).limit(10000);
  if (e2) throw new Error(e2.message);
  let notified = 0;
  let emailed = 0;
  for (const org of orgs ?? []) {
    const { daysLeft } = subscriptionState("essai", org.trial_ends_at, now);
    if (daysLeft == null || !(REMINDER_DAYS as readonly number[]).includes(daysLeft)) continue;
    const { data: admins } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", org.id).eq("role", "admin");
    const title = daysLeft === 1 ? "Votre essai gratuit se termine demain" : `Votre essai gratuit se termine dans ${daysLeft} jours`;
    const rows = (admins ?? []).map((a) => ({ organization_id: org.id, user_id: a.id, type: "trial_reminder", title, message: "Demandez l'activation de votre abonnement pour garder l'accès ; vos données sont conservées.", link: "/abonnement", ref_key: `${org.id}:J${daysLeft}` }));
    if (!rows.length) continue;
    const { data: created, error: e3 } = await db.from("notifications").upsert(rows, { onConflict: "user_id,type,ref_key", ignoreDuplicates: true }).select("user_id");
    if (e3) throw new Error(e3.message);
    notified += created?.length ?? 0;
    for (const c of created ?? []) {
      const a = (admins ?? []).find((x) => x.id === c.user_id);
      if (!a || a.notification_preferences?.email_alerts === false) continue;
      const url = `${appUrl}/abonnement`;
      try {
        await mailer({
          to: a.email,
          subject: `[ChangeRadar] ${title}`,
          text: `${title} (${org.name}).\n\nVos données sont conservées. Pour garder l'accès, demandez l'activation de votre abonnement :\n${url}\n\nAucun prélèvement n'est effectué sans votre accord.`,
          html: `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="font-size:18px">${esc(title)}</h2><p>Organisation : ${esc(org.name)}. Vos données sont conservées.</p><p><a href="${esc(url)}">Demander l'activation de l'abonnement</a></p><p style="color:#64748b;font-size:12px">Aucun prélèvement n'est effectué sans votre accord.</p></div>`,
        });
        emailed += 1;
      } catch (e) {
        console.error("[essai] e-mail impossible :", (e as Error).message);
      }
    }
  }
  return { expired: expired ?? 0, notified, emailed };
}
