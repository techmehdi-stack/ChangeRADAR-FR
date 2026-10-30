"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { ACTION_STATUS, PRIORITY } from "@/lib/impact/labels";
import { safeRedirectPath } from "@/lib/security/redirect";

const status = z.enum(Object.keys(ACTION_STATUS) as [string, ...string[]]);
const priority = z.enum(Object.keys(PRIORITY) as [string, ...string[]]);
const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((v) => v || null);
const uuidOrNull = z.union([z.literal(""), z.string().uuid()]).transform((v) => v || null);

const Fields = z.object({
  title: z.string().trim().min(2, "Donnez un intitulé à l'action.").max(300),
  description: z.string().trim().max(4000).transform((v) => v || null),
  priority,
  owner_id: uuidOrNull,
  due_date: date,
});

function readFields(formData: FormData) {
  return Fields.safeParse({
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    priority: formData.get("priority") ?? "moyenne",
    owner_id: formData.get("owner_id") ?? "",
    due_date: formData.get("due_date") ?? "",
  });
}

/** Création manuelle (ou depuis un objet : fournisseur, article, site, événement, alerte). */
export async function createAction(formData: FormData) {
  const returnTo = safeRedirectPath(formData.get("return_to"), "/actions");
  const parsed = readFields(formData);
  if (!parsed.success) back(returnTo, "erreur", parsed.error.issues[0].message);
  const links = z
    .object({ supplier_id: uuidOrNull, product_id: uuidOrNull, site_id: uuidOrNull, event_id: uuidOrNull, alert_id: uuidOrNull, analysis_id: uuidOrNull })
    .safeParse({
      supplier_id: formData.get("supplier_id") ?? "", product_id: formData.get("product_id") ?? "", site_id: formData.get("site_id") ?? "",
      event_id: formData.get("event_id") ?? "", alert_id: formData.get("alert_id") ?? "", analysis_id: formData.get("analysis_id") ?? "",
    });
  if (!links.success) back(returnTo, "erreur", "Lien invalide.");
  const { supabase, user, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(returnTo, "erreur", TOO_MANY);
  const source = links.data.analysis_id || links.data.event_id ? "analyse" : links.data.alert_id ? "alerte" : "manuelle";
  const { data, error } = await supabase
    .from("action_plans")
    .insert({ ...parsed.data, ...links.data, source, organization_id: profile.organization_id, created_by: user.id })
    .select("id")
    .single();
  if (error) back(returnTo, "erreur", error.message.includes("hors organisation") || error.message.includes("membre") ? "Lien ou responsable invalide." : error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "action.create", targetType: "action", targetId: data.id, details: { source } });
  revalidatePath("/actions");
  back(formData.get("stay") === "1" ? returnTo : `/actions/${data.id}`, "ok", "Action créée.");
}

/**
 * Transforme une recommandation d'analyse en action suivie (une seule action par recommandation).
 * Les éléments les plus directement concernés de l'analyse y sont associés.
 */
export async function createFromRecommendation(eventId: string, recommendationId: string) {
  const { supabase, user, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/radar/${eventId}`, "erreur", TOO_MANY);
  const { data: reco } = await supabase.from("recommendations").select("id, title, description, priority, analysis_id").eq("id", recommendationId).maybeSingle();
  if (!reco) back(`/radar/${eventId}`, "erreur", "Recommandation introuvable.");
  const { data: existing } = await supabase.from("action_plans").select("id").eq("recommendation_id", recommendationId).maybeSingle();
  if (existing) redirect(`/actions/${existing.id}`);

  const { data: entities } = await supabase
    .from("impact_entities")
    .select("entity_type, entity_id, match_confidence")
    .eq("analysis_id", reco.analysis_id)
    .order("match_confidence");
  const pick = (t: string) => (entities ?? []).find((e) => e.entity_type === t)?.entity_id ?? null;
  const { data, error } = await supabase
    .from("action_plans")
    .insert({
      organization_id: profile.organization_id, created_by: user.id, source: "analyse",
      title: reco.title.slice(0, 300), description: reco.description, priority: reco.priority,
      analysis_id: reco.analysis_id, recommendation_id: reco.id, event_id: eventId,
      supplier_id: pick("supplier"), product_id: pick("product"), site_id: pick("site"), node_id: pick("node"),
    })
    .select("id")
    .single();
  if (error?.code === "23505") back(`/radar/${eventId}`, "ok", "Cette recommandation a déjà son action.");
  if (error) back(`/radar/${eventId}`, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "action.create", targetType: "action", targetId: data.id, details: { from: "recommendation" } });
  revalidatePath("/actions");
  back(`/actions/${data.id}`, "ok", "Action créée depuis la recommandation : désignez un responsable et une échéance.");
}

export async function updateActionPlan(id: string, formData: FormData) {
  const parsed = readFields(formData);
  const st = status.safeParse(formData.get("status"));
  if (!parsed.success || !st.success) back(`/actions/${id}`, "erreur", parsed.success ? "Statut invalide." : parsed.error.issues[0].message);
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/actions/${id}`, "erreur", TOO_MANY);
  const { error } = await supabase.from("action_plans").update({ ...parsed.data, status: st.data }).eq("id", id);
  if (error) back(`/actions/${id}`, "erreur", error.message.includes("membre") ? "Le responsable doit être membre de l'organisation." : error.message);
  const comment = String(formData.get("comment") ?? "").trim();
  if (comment) await supabase.from("action_comments").insert({ organization_id: profile.organization_id, action_id: id, user_id: profile.id, body: comment.slice(0, 4000) });
  revalidatePath("/actions");
  back(`/actions/${id}`, "ok", "Action mise à jour.");
}

/** Mise à jour rapide depuis une liste (statut, responsable, échéance). */
export async function quickUpdateAction(returnTo: string, id: string, formData: FormData) {
  const to = safeRedirectPath(returnTo, "/actions");
  const parsed = z.object({ status, owner_id: uuidOrNull, due_date: date }).safeParse({
    status: formData.get("status"), owner_id: formData.get("owner_id") ?? "", due_date: formData.get("due_date") ?? "",
  });
  if (!parsed.success) back(to, "erreur", "Valeurs invalides.");
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(to, "erreur", TOO_MANY);
  const { error } = await supabase.from("action_plans").update(parsed.data).eq("id", id);
  if (error) back(to, "erreur", error.message.includes("membre") ? "Le responsable doit être membre de l'organisation." : error.message);
  revalidatePath("/actions");
  back(to, "ok", "Action mise à jour.");
}

export async function addActionComment(id: string, formData: FormData) {
  const body = z.string().trim().min(1).max(4000).safeParse(formData.get("body"));
  if (!body.success) back(`/actions/${id}`, "erreur", "Commentaire vide ou trop long.");
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/actions/${id}`, "erreur", TOO_MANY);
  const { error } = await supabase.from("action_comments").insert({ organization_id: profile.organization_id, action_id: id, user_id: profile.id, body: body.data });
  if (error) back(`/actions/${id}`, "erreur", error.message);
  back(`/actions/${id}`, "ok", "Commentaire ajouté.");
}

export async function deleteActionPlan(id: string, returnTo = "/actions") {
  const { supabase, profile } = await requireProfile();
  const { data: before } = await supabase.from("action_plans").select("title").eq("id", id).maybeSingle();
  const { error, count } = await supabase.from("action_plans").delete({ count: "exact" }).eq("id", id);
  if (error) back(`/actions/${id}`, "erreur", error.message);
  if (!count) back(`/actions/${id}`, "erreur", "Seuls l'auteur de l'action ou un administrateur peuvent la supprimer.");
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "action.delete", targetType: "action", targetId: id, details: before ?? {} });
  revalidatePath("/actions");
  back(safeRedirectPath(returnTo, "/actions"), "ok", "Action supprimée.");
}

export async function markNotificationsRead(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const id = z.string().uuid().safeParse(formData.get("id"));
  const q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  await (id.success ? q.eq("id", id.data) : q);
  revalidatePath("/notifications");
  const next = safeRedirectPath(formData.get("next"), "/notifications");
  redirect(next);
}
