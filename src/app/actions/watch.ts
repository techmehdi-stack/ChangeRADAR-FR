"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { checkWatchedCompanies } from "@/lib/watch/run";
import { searchAndMatchWatchedNow } from "@/lib/supplier-intel/run";

const P = "/concurrents";
const MAX_WATCHED = 50;
const Role = z.enum(["entreprise", "concurrent", "client", "fournisseur", "partenaire"]);

/** Suivre une entreprise (trouvée dans l'annuaire) ; première vérification lancée après la réponse. */
export async function addWatchedCompany(formData: FormData) {
  const parsed = z.object({ siren: z.string().regex(/^\d{9}$/, "Entreprise invalide."), name: z.string().trim().min(1).max(200), role: Role })
    .safeParse({ siren: formData.get("siren"), name: formData.get("name"), role: formData.get("role") });
  if (!parsed.success) back(P, "erreur", parsed.error.issues[0].message);
  const { supabase, profile, user } = await requireAdmin();
  if (!(await allow("write", profile.id))) back(P, "erreur", TOO_MANY);
  const { count } = await supabase.from("watched_companies").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_WATCHED) back(P, "erreur", `Vous suivez déjà ${MAX_WATCHED} entreprises : retirez-en une avant d'en ajouter.`);
  const { data, error } = await supabase.from("watched_companies")
    .insert({ organization_id: profile.organization_id, siren: parsed.data.siren, name: parsed.data.name, role: parsed.data.role, created_by: user.id })
    .select("id").single();
  if (error?.code === "23505") back(P, "erreur", "Cette entreprise est déjà suivie.");
  if (error) back(P, "erreur", "Ajout impossible : " + error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "watch.add", targetType: "watched_company", targetId: data.id, details: { siren: parsed.data.siren, role: parsed.data.role } });
  after(async () => {
    try {
      const db = createAdminClient();
      await checkWatchedCompanies(db, [data.id]);
      // Recherche d'actualité par son nom et qualification à 360°, sans attendre la tâche du matin.
      await searchAndMatchWatchedNow(db, [data.id]);
    } catch (e) {
      console.error("[concurrents] première vérification impossible :", (e as Error).message);
    }
  });
  back(P, "ok", `${parsed.data.name} est suivi. Les premiers signaux (BODACC des 12 derniers mois, installations classées, marchés publics, actualité) arrivent d'ici une à deux minutes : rechargez la page.`);
}

export async function setWatchedRole(id: string, formData: FormData) {
  const role = Role.safeParse(formData.get("role"));
  if (!role.success || !z.string().uuid().safeParse(id).success) back(P, "erreur", "Valeur invalide.");
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("watched_companies").update({ role: role.data }).eq("id", id);
  if (error) back(P, "erreur", error.message);
  revalidatePath(P);
  back(P, "ok", "Rôle mis à jour.");
}

export async function removeWatchedCompany(id: string) {
  if (!z.string().uuid().safeParse(id).success) back(P, "erreur", "Valeur invalide.");
  const { supabase, profile, user } = await requireAdmin();
  const { error } = await supabase.from("watched_companies").delete().eq("id", id);
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "watch.remove", targetType: "watched_company", targetId: id });
  back(P, "ok", "L'entreprise n'est plus suivie ; ses signaux sont supprimés.");
}
