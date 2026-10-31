"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";

const P = "/parametres";

/**
 * Suppression définitive de l'organisation et de toutes ses données (droit à l'effacement) :
 * fichiers d'import, données métier (suppression en cascade) et comptes de ses membres.
 * Confirmation explicite : nom exact de l'organisation et case cochée.
 */
export async function deleteOrganization(formData: FormData) {
  const { supabase, user, profile } = await requireAdmin({ allowInactive: true });
  if (!(await allow("write", profile.id))) back(P, "erreur", TOO_MANY);
  const { data: org } = await supabase.from("organizations").select("id, name").single();
  if (!org) back(P, "erreur", "Organisation introuvable.");
  if (formData.get("confirm_name") !== org.name || formData.get("confirm_irreversible") !== "on") {
    back(P, "erreur", "Suppression non confirmée : saisissez le nom exact de l'organisation et cochez la case.");
  }

  const admin = createAdminClient();
  const { data: members } = await admin.from("profiles").select("id").eq("organization_id", org.id);

  // 1. Fichiers d'import privés : <organisation>/<import>/<fichier>.
  const bucket = admin.storage.from("imports");
  const { data: folders } = await bucket.list(org.id, { limit: 1000 });
  const paths: string[] = [];
  for (const f of folders ?? []) {
    const { data: files } = await bucket.list(`${org.id}/${f.name}`, { limit: 1000 });
    (files ?? []).forEach((x) => paths.push(`${org.id}/${f.name}/${x.name}`));
  }
  for (let i = 0; i < paths.length; i += 100) await bucket.remove(paths.slice(i, i + 100));

  // 2. Trace hors organisation (le journal de l'organisation disparaît avec elle).
  await audit({ organizationId: null, userId: user.id, email: profile.email, action: "organization.delete", targetType: "organization", targetId: org.id, details: { members: members?.length ?? 0, files: paths.length } });

  // 3. Données métier : suppression en cascade depuis l'organisation.
  const { error } = await admin.from("organizations").delete().eq("id", org.id);
  if (error) back(P, "erreur", `Suppression impossible : ${error.message}`);

  // 4. Comptes des membres (un utilisateur appartient à une seule organisation en V1.0).
  for (const m of members ?? []) await admin.auth.admin.deleteUser(m.id);

  await supabase.auth.signOut();
  redirect("/connexion?ok=" + encodeURIComponent("Organisation, données et comptes supprimés définitivement."));
}
