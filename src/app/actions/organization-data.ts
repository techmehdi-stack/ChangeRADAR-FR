"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { purgeOrganization } from "@/lib/organization-purge";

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

  let result: { members: number; files: number };
  try {
    result = await purgeOrganization(createAdminClient(), org.id);
  } catch (e) {
    back(P, "erreur", `Suppression impossible : ${(e as Error).message}`);
  }
  // Trace hors organisation (le journal de l'organisation disparaît avec elle).
  await audit({ organizationId: null, userId: user.id, email: profile.email, action: "organization.delete", targetType: "organization", targetId: org.id, details: result });

  await supabase.auth.signOut();
  redirect("/connexion?ok=" + encodeURIComponent("Organisation, données et comptes supprimés définitivement."));
}
