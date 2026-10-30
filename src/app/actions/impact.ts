"use server";

import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { generateImpact } from "@/lib/impact/store";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";

const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((v) => v || null);
const owner = z.union([z.literal(""), z.string().uuid()]).transform((v) => v || null);

/** (Re)calcule la fiche d'impact, par exemple après avoir complété la cartographie. */
export async function regenerateImpact(alertId: string) {
  const { supabase, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/alertes/${alertId}`, "erreur", TOO_MANY);
  // Contrôle d'accès par RLS avant d'utiliser le client service role.
  const { data } = await supabase.from("alerts").select("id").eq("id", alertId).maybeSingle();
  if (!data) back("/alertes", "erreur", "Alerte introuvable.");
  await generateImpact(createAdminClient(), alertId);
  back(`/alertes/${alertId}`, "ok", "Fiche d'impact mise à jour avec votre cartographie actuelle.");
}

export async function updateAssessment(alertId: string, assessmentId: string, formData: FormData) {
  const parsed = z
    .object({ status: z.enum(["a_qualifier", "en_cours", "clos", "sans_impact"]), owner_user_id: owner, due_date: date, why: z.string().trim().max(2000) })
    .safeParse({ status: formData.get("status"), owner_user_id: formData.get("owner_user_id") ?? "", due_date: formData.get("due_date") ?? "", why: formData.get("why") ?? "" });
  if (!parsed.success) back(`/alertes/${alertId}`, "erreur", "Valeurs invalides.");
  const { supabase } = await requireProfile();
  const { error } = await supabase
    .from("impact_assessments")
    .update({ ...parsed.data, why: parsed.data.why || null, updated_at: new Date().toISOString() })
    .eq("id", assessmentId);
  if (error) back(`/alertes/${alertId}`, "erreur", error.message);
  back(`/alertes/${alertId}`, "ok", "Fiche d'impact enregistrée.");
}
