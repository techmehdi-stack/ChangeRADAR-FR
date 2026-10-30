"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { collectSource } from "@/lib/radar/collect";
import { classify } from "@/lib/radar/classify";
import { RADAR_CONNECTORS, supabaseRadarStore } from "@/lib/radar/supabase-store";
import { analyzeEventsForAllOrgs, analyzeRecentForOrg } from "@/lib/scoring/store";
import { requireProfile } from "@/lib/supabase/server";

/** Recalcule les analyses de l'organisation sur les 90 derniers jours (après une mise à jour des données). */
export async function recomputeAnalyses() {
  const { profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back("/radar", "erreur", TOO_MANY);
  const r = await analyzeRecentForOrg(createAdminClient(), profile.organization_id);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "analysis.recompute", details: r });
  revalidatePath("/radar");
  back("/radar", "ok", `${r.analyzed} événement(s) analysé(s) : ${r.concerned} rapproché(s) de vos données.`);
}

/** Validation humaine d'une analyse (CDC : aucune correspondance incertaine présentée comme confirmée). */
export async function validateAnalysis(eventId: string, analysisId: string, formData: FormData) {
  const decision = z.enum(["confirmee", "ecartee", "automatique"]).safeParse(formData.get("decision"));
  if (!decision.success) back(`/radar/${eventId}`, "erreur", "Décision invalide.");
  const { supabase, user, profile } = await requireProfile();
  if (!(await allow("write", profile.id))) back(`/radar/${eventId}`, "erreur", TOO_MANY);
  const { error } = await supabase
    .from("impact_analyses")
    .update({ status: decision.data, validated_by: decision.data === "automatique" ? null : user.id, validated_at: decision.data === "automatique" ? null : new Date().toISOString() })
    .eq("id", analysisId);
  if (error) back(`/radar/${eventId}`, "erreur", error.message.includes("insuffisante") ? "Analyse insuffisante : complétez vos données internes avant de la valider." : error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: `analysis.${decision.data}`, targetType: "analysis", targetId: analysisId });
  revalidatePath("/radar");
  back(`/radar/${eventId}`, "ok", decision.data === "confirmee" ? "Analyse confirmée pour l'entreprise." : decision.data === "ecartee" ? "Analyse écartée : l'événement est marqué sans impact." : "Validation annulée.");
}

const P = "/radar/sources";

/** Déclenche immédiatement la collecte d'une source externe (données publiques communes). */
export async function collectNow(sourceId: string) {
  const id = z.enum(Object.keys(RADAR_CONNECTORS) as [string, ...string[]]).safeParse(sourceId);
  if (!id.success) back(P, "erreur", "Source inconnue.");
  const { profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back(P, "erreur", TOO_MANY);
  const admin = createAdminClient();
  const r = await collectSource(id.data, { store: supabaseRadarStore(admin), connector: RADAR_CONNECTORS[id.data], classify });
  if (r.changedIds?.length) await analyzeEventsForAllOrgs(admin, r.changedIds);
  delete r.changedIds;
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "radar.collect", targetType: "external_source", targetId: id.data, details: r });
  revalidatePath("/radar");
  if (r.status === "not_configured") back(P, "erreur", `${r.error} Renseignez-les dans .env.local pour connecter cette source.`);
  if (r.status === "error") back(P, "erreur", `Collecte en erreur : ${r.error}`);
  if (r.status === "inactive") back(P, "erreur", "Source désactivée.");
  back(P, "ok", `Collecte terminée : ${r.seen} publication(s) examinée(s), ${r.created} nouvelle(s), ${r.updated} modifiée(s).`);
}
