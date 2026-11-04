"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin, requireProfile } from "@/lib/supabase/server";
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

const listField = z.string().max(2000).transform((v) => [...new Set(v.split(/[;\n]+/).map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 20));

/** Marques, groupe et mots-clés : la recherche d'actualité repart aussitôt avec ces noms. */
export async function updateWatchedNames(id: string, formData: FormData) {
  const page = `${P}/${id}`;
  if (!z.string().uuid().safeParse(id).success) back(P, "erreur", "Valeur invalide.");
  const parsed = z.object({ aliases: listField, keywords: listField, group_name: z.string().trim().max(200).transform((v) => v || null) })
    .safeParse({ aliases: formData.get("aliases") ?? "", keywords: formData.get("keywords") ?? "", group_name: formData.get("group_name") ?? "" });
  if (!parsed.success) back(page, "erreur", parsed.error.issues[0].message);
  const { supabase, profile, user } = await requireAdmin();
  const { error } = await supabase.from("watched_companies").update(parsed.data).eq("id", id);
  if (error) back(page, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "watch.names", targetType: "watched_company", targetId: id });
  after(async () => {
    try {
      await searchAndMatchWatchedNow(createAdminClient(), [id]);
    } catch (e) {
      console.error("[concurrents] recherche après changement de noms impossible :", (e as Error).message);
    }
  });
  revalidatePath(page);
  back(page, "ok", "Noms recherchés enregistrés. La recherche repart avec ces noms.");
}

/** Pertinent ou pas pertinent : un signal écarté sort de la fiche, du fil et du bilan de l'entreprise. */
export async function setSignalStatus(companyId: string, signalId: string, formData: FormData) {
  const page = `${P}/${companyId}`;
  const status = z.enum(["nouveau", "confirme", "ecarte"]).safeParse(formData.get("status"));
  const q = String(formData.get("retour") ?? "");
  const target = `${page}${/^\?[\w=&%.-]*$/.test(q) ? q : ""}`;
  if (!status.success || !z.string().uuid().safeParse(companyId).success || !z.string().uuid().safeParse(signalId).success) back(page, "erreur", "Valeur invalide.");
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("company_signals").update({ user_status: status.data }).eq("id", signalId).eq("company_id", companyId).select("id");
  if (error) back(target, "erreur", error.message);
  if (!data?.length) back(target, "erreur", "Signal introuvable.");
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "watch.signal_status", targetType: "watched_company", targetId: companyId, details: { status: status.data } });
  revalidatePath(page);
  revalidatePath(P);
  back(target, "ok", status.data === "ecarte" ? "Signal écarté." : status.data === "confirme" ? "Signal marqué comme pertinent." : "Signal rétabli.");
}

export async function removeWatchedCompany(id: string) {
  if (!z.string().uuid().safeParse(id).success) back(P, "erreur", "Valeur invalide.");
  const { supabase, profile, user } = await requireAdmin();
  const { error } = await supabase.from("watched_companies").delete().eq("id", id);
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "watch.remove", targetType: "watched_company", targetId: id });
  back(P, "ok", "L'entreprise n'est plus suivie ; ses signaux sont supprimés.");
}
