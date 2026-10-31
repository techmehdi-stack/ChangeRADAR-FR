import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LEGAL } from "@/lib/legal";

/**
 * Suppression définitive d'une organisation : fichiers d'import, données métier (cascade) et comptes
 * de ses membres (un utilisateur appartient à une seule organisation en V1.0). Clé service requise.
 */
export async function purgeOrganization(admin: SupabaseClient, orgId: string): Promise<{ members: number; files: number }> {
  const { data: members } = await admin.from("profiles").select("id").eq("organization_id", orgId);

  // Fichiers privés : <organisation>/<import>/<fichier>.
  const bucket = admin.storage.from("imports");
  const { data: folders } = await bucket.list(orgId, { limit: 1000 });
  const paths: string[] = [];
  for (const f of folders ?? []) {
    const { data: files } = await bucket.list(`${orgId}/${f.name}`, { limit: 1000 });
    (files ?? []).forEach((x) => paths.push(`${orgId}/${f.name}/${x.name}`));
  }
  for (let i = 0; i < paths.length; i += 100) await bucket.remove(paths.slice(i, i + 100));

  const { error } = await admin.from("organizations").delete().eq("id", orgId);
  if (error) throw new Error(error.message);
  for (const m of members ?? []) await admin.auth.admin.deleteUser(m.id);
  return { members: members?.length ?? 0, files: paths.length };
}

/**
 * Suppression des organisations dont l'essai a pris fin depuis plus de `retentionAfterTrialDays` jours
 * sans abonnement ni demande d'abonnement récente (durée annoncée dans les CGV et la politique de
 * confidentialité). Une trace est conservée dans le journal, hors organisation.
 */
export async function purgeExpiredTrials(admin: SupabaseClient, now = new Date()) {
  const limit = new Date(now.getTime() - LEGAL.retentionAfterTrialDays * 86_400_000).toISOString();
  const { data: orgs, error } = await admin.from("organizations").select("id").eq("subscription_status", "expire").lt("trial_ends_at", limit).limit(100);
  if (error) throw new Error(error.message);
  let purged = 0;
  for (const o of orgs ?? []) {
    // Une demande d'abonnement en cours suspend la suppression.
    const { count } = await admin.from("subscription_requests").select("id", { count: "exact", head: true }).eq("organization_id", o.id).eq("status", "nouvelle");
    if (count) continue;
    const r = await purgeOrganization(admin, o.id);
    await admin.from("audit_log").insert({ organization_id: null, user_id: null, action: "organization.purge_after_trial", target_type: "organization", target_id: o.id, details: { ...r, retention_days: LEGAL.retentionAfterTrialDays } });
    purged += 1;
  }
  return purged;
}
