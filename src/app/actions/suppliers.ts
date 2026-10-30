"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { isValidSiren } from "@/lib/suppliers/sources";
import { checkSupplier } from "@/lib/suppliers/check-supplier";
import { supabaseSupplierStore } from "@/lib/suppliers/supabase-store";
import { computeVigilance } from "@/lib/suppliers/signals";
import { SUPPLIER_CATEGORIES } from "@/lib/labels";
import type { CompanySnapshot } from "@/lib/suppliers/types";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";

const AddSupplier = z.object({
  siren: z.string().transform((s) => s.replace(/\s/g, "")).refine(isValidSiren, "Numéro SIREN invalide (9 chiffres)."),
  name: z.string().trim().min(1).max(200),
  category: z.enum(SUPPLIER_CATEGORIES as [string, ...string[]]),
  criticality: z.enum(["faible", "moyenne", "haute"]),
});

export async function addSupplier(formData: FormData) {
  const parsed = AddSupplier.safeParse({
    siren: formData.get("siren") ?? "",
    name: formData.get("name") ?? "",
    category: formData.get("category"),
    criticality: formData.get("criticality"),
  });
  const backTo = `/fournisseurs/nouveau?q=${encodeURIComponent(String(formData.get("q") ?? ""))}`;
  if (!parsed.success) back(backTo, "erreur", parsed.error.issues[0].message);
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back(backTo, "erreur", TOO_MANY);

  await enforceMonitoringLimit(supabase, backTo);

  // Le fournisseur existe peut-être déjà dans le référentiel (import) : on active alors sa surveillance.
  const { data: existing } = await supabase.from("suppliers").select("id, monitored").eq("siren", parsed.data.siren).maybeSingle();
  if (existing?.monitored) back(`/fournisseurs/${existing.id}`, "ok", "Ce fournisseur est déjà surveillé.");
  const admin = createAdminClient();
  let id = existing?.id as string | undefined;
  if (id) {
    const { error } = await admin.from("suppliers").update({ monitored: true, status: "active" }).eq("id", id).eq("organization_id", profile.organization_id);
    if (error) back(backTo, "erreur", "Activation impossible : " + error.message);
  } else {
    const { data, error } = await supabase
      .from("suppliers")
      .insert({ ...parsed.data, organization_id: profile.organization_id })
      .select("id")
      .single();
    if (error) back(backTo, "erreur", "Enregistrement impossible : " + error.message);
    id = data.id as string;
    await admin.from("suppliers").update({ monitored: true }).eq("id", id);
  }
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier.add", targetType: "supplier", targetId: id, details: { siren: parsed.data.siren, name: parsed.data.name } });
  await firstCheck(id);
}

async function enforceMonitoringLimit(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], backTo: string) {
  const [{ data: org }, { count }] = await Promise.all([
    supabase.from("organizations").select("plans(max_suppliers)").single(),
    supabase.from("suppliers").select("id", { count: "exact", head: true }).eq("monitored", true),
  ]);
  const max = (org?.plans as unknown as { max_suppliers: number } | null)?.max_suppliers ?? 20;
  if ((count ?? 0) >= max) back(backTo, "erreur", `Limite de votre formule atteinte (${max} fournisseurs surveillés).`);
}

/** Première vérification immédiate : importe l'état actuel et l'historique BODACC (sans e-mail). */
async function firstCheck(id: string): Promise<never> {
  const result = await checkSupplier(id, { store: supabaseSupplierStore(createAdminClient()) });
  if (result.status === "error") back(`/fournisseurs/${id}`, "erreur", `Surveillance activée, mais la première vérification a échoué : ${result.error}`);
  back(`/fournisseurs/${id}`, "ok", "Surveillance activée. L'historique public du fournisseur a été importé.");
}

/** Active la surveillance publique d'un fournisseur du référentiel (il doit avoir un SIREN). */
export async function startMonitoring(id: string) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back("/donnees?onglet=fournisseurs", "erreur", TOO_MANY);
  const { data: s } = await supabase.from("suppliers").select("id, siren, monitored").eq("id", id).maybeSingle();
  if (!s) back("/donnees?onglet=fournisseurs", "erreur", "Fournisseur introuvable.");
  if (s.monitored) back(`/fournisseurs/${id}`, "ok", "Ce fournisseur est déjà surveillé.");
  if (!s.siren || !isValidSiren(s.siren)) back("/donnees?onglet=fournisseurs", "erreur", "Renseignez un SIREN valide pour surveiller ce fournisseur (entreprises françaises uniquement).");
  await enforceMonitoringLimit(supabase, "/donnees?onglet=fournisseurs");
  const { error } = await createAdminClient().from("suppliers").update({ monitored: true, status: "active" }).eq("id", id).eq("organization_id", profile.organization_id);
  if (error) back("/donnees?onglet=fournisseurs", "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier.add", targetType: "supplier", targetId: id, details: { siren: s.siren } });
  await firstCheck(id);
}

export async function checkSupplierNow(id: string) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back(`/fournisseurs/${id}`, "erreur", TOO_MANY);
  const { data } = await supabase.from("suppliers").select("id").eq("id", id).maybeSingle();
  if (!data) back("/fournisseurs", "erreur", "Fournisseur introuvable.");
  const r = await checkSupplier(id, { store: supabaseSupplierStore(createAdminClient()) });
  revalidatePath(`/fournisseurs/${id}`);
  if (r.status === "busy") back(`/fournisseurs/${id}`, "erreur", "Une vérification est déjà en cours.");
  if (r.status === "error") back(`/fournisseurs/${id}`, "erreur", `Vérification impossible : ${r.error}. Le dernier état connu est conservé.`);
  back(`/fournisseurs/${id}`, "ok", r.newEvents ? `${r.newEvents} nouvel(s) événement(s) détecté(s).` : "Vérification terminée : aucun nouvel événement.");
}

export async function updateSupplier(id: string, formData: FormData) {
  const parsed = z
    .object({ category: z.enum(SUPPLIER_CATEGORIES as [string, ...string[]]), criticality: z.enum(["faible", "moyenne", "haute"]), active: z.boolean() })
    .safeParse({ category: formData.get("category"), criticality: formData.get("criticality"), active: formData.get("active") === "on" });
  if (!parsed.success) back(`/fournisseurs/${id}`, "erreur", "Valeurs invalides.");
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("suppliers")
    .update({ category: parsed.data.category, criticality: parsed.data.criticality, status: parsed.data.active ? "active" : "inactive" })
    .eq("id", id);
  if (error) back(`/fournisseurs/${id}`, "erreur", error.message);
  back(`/fournisseurs/${id}`, "ok", "Paramètres enregistrés.");
}

export async function removeSupplier(id: string) {
  const { supabase, profile } = await requireAdmin();
  const { data: before } = await supabase.from("suppliers").select("siren, name").eq("id", id).maybeSingle();
  if (!before) back("/fournisseurs", "erreur", "Fournisseur introuvable.");
  // Le fournisseur reste dans le référentiel interne (articles, achats) : seule la surveillance s'arrête.
  const admin = createAdminClient();
  const { error } = await admin.from("suppliers").update({ monitored: false }).eq("id", id).eq("organization_id", profile.organization_id);
  if (error) back(`/fournisseurs/${id}`, "erreur", error.message);
  await admin.from("supplier_events").delete().eq("supplier_id", id);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier.remove", targetType: "supplier", targetId: id, details: before });
  back("/fournisseurs", "ok", "Surveillance arrêtée. Le fournisseur reste dans votre référentiel interne.");
}

export async function setSupplierEventStatus(supplierId: string, eventId: string, formData: FormData) {
  const status = z.enum(["nouveau", "a_examiner", "traite", "ignore"]).safeParse(formData.get("status"));
  if (!status.success) back(`/fournisseurs/${supplierId}`, "erreur", "Statut invalide.");
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/fournisseurs/${supplierId}`, "erreur", TOO_MANY);
  const { error } = await supabase
    .from("supplier_events")
    .update({ status: status.data, updated_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("supplier_id", supplierId);
  if (error) back(`/fournisseurs/${supplierId}`, "erreur", error.message);

  // Le niveau de vigilance dépend des événements non traités : on le recalcule (RLS vérifiée ci-dessus).
  const [{ data: supplier }, { data: events }] = await Promise.all([
    supabase.from("suppliers").select("snapshot").eq("id", supplierId).single(),
    supabase.from("supplier_events").select("severity, status, event_date, title").eq("supplier_id", supplierId),
  ]);
  if (supplier) {
    const v = computeVigilance(supplier.snapshot as CompanySnapshot | null, events ?? []);
    await createAdminClient().from("suppliers").update({ vigilance: v.level }).eq("id", supplierId);
  }
  revalidatePath("/fournisseurs");
  back(`/fournisseurs/${supplierId}`, "ok", "Statut mis à jour.");
}
