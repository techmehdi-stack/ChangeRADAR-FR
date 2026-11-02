"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin, requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { matchSupplierNews, refreshSupplierRisk } from "@/lib/supplier-intel/run";

const LIST = "/fournisseurs/veille";
const uuid = z.string().uuid();
/** Actualités des 30 derniers jours rapprochées juste après l'activation, sans attendre la tâche planifiée. */
const BACKFILL_DAYS = 30;

const backfill = (supplierIds: string[]) =>
  after(async () => {
    try {
      await matchSupplierNews(createAdminClient(), { supplierIds, sinceDays: BACKFILL_DAYS });
    } catch (e) {
      console.error("[veille fournisseurs] rapprochement initial impossible :", (e as Error).message);
    }
  });

export async function setNewsMonitoring(id: string, on: boolean, back_to: string) {
  if (!uuid.safeParse(id).success) back(LIST, "erreur", "Fournisseur invalide.");
  const { supabase, profile } = await requireAdmin();
  const { error } = await supabase.from("suppliers").update({ news_monitored: on }).eq("id", id);
  if (error) back(back_to, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: on ? "supplier_news.on" : "supplier_news.off", targetType: "supplier", targetId: id });
  if (on) backfill([id]);
  revalidatePath(LIST);
  back(back_to, "ok", on ? "Veille activée : les actualités des 30 derniers jours apparaissent dans quelques instants." : "Veille désactivée.");
}

/** Activation groupée : tous, stratégiques et importants, ou criticité haute ; ou désactivation de tous. */
export async function bulkNewsMonitoring(formData: FormData) {
  const scope = z.enum(["tous", "strategiques", "critiques", "aucun"]).safeParse(formData.get("scope"));
  if (!scope.success) back(LIST, "erreur", "Choix invalide.");
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("write", profile.id))) back(LIST, "erreur", TOO_MANY);
  let q = supabase.from("suppliers").update({ news_monitored: scope.data !== "aucun" }).eq("organization_id", profile.organization_id);
  if (scope.data === "strategiques") q = q.in("strategic_status", ["strategique", "important"]);
  if (scope.data === "critiques") q = q.eq("criticality", "haute");
  const { data, error } = await q.select("id");
  if (error) back(LIST, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier_news.bulk", details: { scope: scope.data, count: data?.length ?? 0 } });
  if (scope.data !== "aucun" && data?.length) backfill(data.map((s) => s.id));
  revalidatePath(LIST);
  back(LIST, "ok", scope.data === "aucun" ? `Veille désactivée pour ${data?.length ?? 0} fournisseur(s).` : `Veille activée pour ${data?.length ?? 0} fournisseur(s) : les actualités des 30 derniers jours arrivent dans quelques minutes.`);
}

const listField = z.string().max(2000).transform((v) => [...new Set(v.split(/[;\n]+/).map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 20));

/** Noms recherchés (marques, filiales, groupe), mots de contexte et site web d'un fournisseur. */
export async function updateSupplierNames(id: string, formData: FormData) {
  const page = `${LIST}/${id}`;
  if (!uuid.safeParse(id).success) back(LIST, "erreur", "Fournisseur invalide.");
  const parsed = z.object({
    aliases: listField,
    keywords: listField,
    group_name: z.string().trim().max(200).transform((v) => v || null),
    website: z.string().trim().max(200).transform((v) => v || null),
  }).safeParse({ aliases: formData.get("aliases") ?? "", keywords: formData.get("keywords") ?? "", group_name: formData.get("group_name") ?? "", website: formData.get("website") ?? "" });
  if (!parsed.success) back(page, "erreur", parsed.error.issues[0].message);
  const { supabase, profile } = await requireAdmin();
  const { data, error } = await supabase.from("suppliers").update(parsed.data).eq("id", id).select("news_monitored").single();
  if (error) back(page, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier_news.names", targetType: "supplier", targetId: id });
  if (data?.news_monitored) backfill([id]);
  back(page, "ok", "Noms recherchés enregistrés.");
}

/** Confirmer ou écarter une actualité ; une actualité écartée ne compte plus dans le risque du fournisseur. */
export async function setSupplierNewsStatus(supplierId: string, newsId: string, formData: FormData) {
  const page = `${LIST}/${supplierId}`;
  const status = z.enum(["vu", "confirme", "ecarte", "nouveau"]).safeParse(formData.get("status"));
  if (!status.success || !uuid.safeParse(newsId).success || !uuid.safeParse(supplierId).success) back(page, "erreur", "Valeur invalide.");
  const { supabase, profile } = await requireProfile();
  const { data: updated, error } = await supabase.from("supplier_news").update({ user_status: status.data }).eq("id", newsId).eq("supplier_id", supplierId).select("id");
  if (error) back(page, "erreur", error.message);
  // RLS : rien n'est modifié hors de l'organisation ; le recalcul n'a lieu que si l'actualité lui appartient.
  if (!updated?.length) back(page, "erreur", "Actualité introuvable.");
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "supplier_news.status", targetType: "supplier_news", targetId: newsId, details: { status: status.data } });
  await refreshSupplierRisk(createAdminClient(), [supplierId]);
  revalidatePath(page);
  back(page, "ok", status.data === "ecarte" ? "Actualité écartée : elle ne compte plus dans le risque." : "Statut mis à jour.");
}
