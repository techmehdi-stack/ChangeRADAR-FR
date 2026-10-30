"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";

const Status = z.enum(["nouveau", "a_examiner", "traite", "ignore"]);

export async function setAlertStatus(id: string, formData: FormData) {
  const status = Status.safeParse(formData.get("status"));
  if (!status.success) back(`/alertes/${id}`, "erreur", "Statut invalide.");
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/alertes/${id}`, "erreur", TOO_MANY);
  const { error } = await supabase.from("alerts").update({ status: status.data, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) back(`/alertes/${id}`, "erreur", error.message);
  revalidatePath("/alertes");
  back(`/alertes/${id}`, "ok", "Statut mis à jour.");
}

export async function addComment(alertId: string, formData: FormData) {
  const body = z.string().trim().min(1).max(4000).safeParse(formData.get("body"));
  if (!body.success) back(`/alertes/${alertId}`, "erreur", "Commentaire vide ou trop long.");
  const { supabase, user, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/alertes/${alertId}`, "erreur", TOO_MANY);
  const { error } = await supabase
    .from("alert_comments")
    .insert({ alert_id: alertId, organization_id: profile.organization_id, user_id: user.id, body: body.data });
  if (error) back(`/alertes/${alertId}`, "erreur", error.message);
  back(`/alertes/${alertId}`, "ok", "Commentaire ajouté.");
}
