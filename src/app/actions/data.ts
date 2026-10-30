"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { isDataType, TYPE_BY_ID, type DataType } from "@/lib/internal/schema";
import { readSpreadsheet } from "@/lib/internal/read-file";
import { autoMap, validateRows, type Mapping, type Mode } from "@/lib/internal/validate";
import { applyImport, loadExisting } from "@/lib/internal/apply";
import { syncGraphFromInternal } from "@/lib/internal/graph-sync";
import { analyzeRecentForOrg } from "@/lib/scoring/store";

const P = "/donnees/importer";

type ImportRow = { id: string; organization_id: string; data_type: DataType; status: string; headers: string[]; staged_rows: string[][]; mapping: Mapping; mode: Mode; file_name: string };

async function loadImport(id: string) {
  const ctx = await requireAdmin();
  // Lecture via le client utilisateur : l'import doit appartenir à son organisation (RLS).
  const { data } = await ctx.supabase.from("imports").select("id, organization_id, data_type, status, headers, staged_rows, mapping, mode, file_name").eq("id", id).maybeSingle<ImportRow>();
  if (!data) back("/donnees?onglet=imports", "erreur", "Import introuvable.");
  return { ...ctx, imp: data };
}

/** Étape 1 : dépôt du fichier, lecture des colonnes et proposition de mapping. Rien n'est encore importé. */
export async function uploadImport(formData: FormData) {
  const type = formData.get("type");
  const file = formData.get("file");
  if (!isDataType(type)) back(P, "erreur", "Choisissez le type de données à importer.");
  if (!(file instanceof File) || file.size === 0) back(`${P}?type=${type}`, "erreur", "Choisissez un fichier .xlsx ou .csv.");
  const { profile } = await requireAdmin();
  if (!(await allow("write", profile.id))) back(P, "erreur", TOO_MANY);

  let sheet;
  try {
    sheet = await readSpreadsheet(file);
  } catch (e) {
    back(`${P}?type=${type}`, "erreur", (e as Error).message);
  }

  const admin = createAdminClient();
  const id = randomUUID();
  const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-120);
  const storagePath = `${profile.organization_id}/${id}/${safeName}`;
  // Fichier d'origine conservé dans l'espace privé « imports » (traçabilité), jamais exposé publiquement.
  const { error: upErr } = await admin.storage.from("imports").upload(storagePath, file, { contentType: file.type || "application/octet-stream", upsert: false });

  const { error } = await admin.from("imports").insert({
    id, organization_id: profile.organization_id, file_name: file.name.slice(0, 200), data_type: type, status: "mapping",
    headers: sheet.headers, staged_rows: sheet.rows, mapping: autoMap(type, sheet.headers), rows_processed: sheet.rows.length,
    storage_path: upErr ? null : storagePath, created_by: profile.id,
  });
  if (error) back(P, "erreur", "Enregistrement de l'import impossible : " + error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "import.upload", targetType: "import", targetId: id, details: { type, file: file.name, rows: sheet.rows.length } });
  redirect(`/donnees/imports/${id}`);
}

function readMapping(type: DataType, headers: string[], formData: FormData): Mapping {
  const mapping: Mapping = {};
  for (const f of TYPE_BY_ID[type].fields) {
    const raw = String(formData.get(`map_${f.key}`) ?? "");
    const idx = raw === "" ? null : Number(raw);
    mapping[f.key] = idx !== null && Number.isInteger(idx) && idx >= 0 && idx < headers.length ? idx : null;
  }
  return mapping;
}

/** Étape 2 : enregistre le mapping et calcule la prévisualisation (contrôles, doublons, créations, mises à jour). */
export async function checkImport(id: string, formData: FormData) {
  const { supabase, imp } = await loadImport(id);
  if (!["mapping", "preview"].includes(imp.status)) back(`/donnees/imports/${id}`, "erreur", "Cet import est déjà terminé.");
  const mapping = readMapping(imp.data_type, imp.headers, formData);
  const mode: Mode = formData.get("mode") === "create_update" ? "create_update" : "create_only";
  const preview = validateRows(imp.data_type, imp.staged_rows, mapping, await loadExisting(supabase), mode);
  const { error } = await createAdminClient()
    .from("imports")
    .update({ mapping, mode, preview: { counts: preview.counts, unmappedRequired: preview.unmappedRequired, rows: preview.rows }, status: "preview", rows_rejected: preview.counts.reject })
    .eq("id", id);
  if (error) back(`/donnees/imports/${id}`, "erreur", error.message);
  redirect(`/donnees/imports/${id}#controle`);
}

/**
 * Étape 3 : validation explicite. Les contrôles sont refaits sur l'état actuel de la base (elle a pu
 * changer depuis la prévisualisation), puis seules les lignes valides sont écrites.
 */
export async function validateImport(id: string) {
  const { supabase, profile, imp } = await loadImport(id);
  if (imp.status !== "preview") back(`/donnees/imports/${id}`, "erreur", "Contrôlez l'import avant de le valider.");
  const preview = validateRows(imp.data_type, imp.staged_rows, imp.mapping, await loadExisting(supabase), imp.mode);
  if (preview.unmappedRequired.length) back(`/donnees/imports/${id}`, "erreur", `Colonnes obligatoires non associées : ${preview.unmappedRequired.join(", ")}.`);

  const result = await applyImport(supabase, profile.organization_id, imp.data_type, preview.rows, id);
  const validationErrors = preview.rows.filter((r) => r.action === "reject").map((r) => ({ line: r.line, message: r.errors.join(" · ") }));
  let graph = { nodes: 0, links: 0 };
  try {
    graph = await syncGraphFromInternal(supabase, profile.organization_id);
  } catch (e) {
    console.error("[import] synchronisation de la cartographie impossible :", (e as Error).message);
  }
  // Les nouvelles données internes changent l'exposition : on recalcule les analyses récentes.
  try {
    await analyzeRecentForOrg(createAdminClient(), profile.organization_id);
  } catch (e) {
    console.error("[import] recalcul des analyses impossible :", (e as Error).message);
  }

  await createAdminClient()
    .from("imports")
    .update({
      status: "done", validated_at: new Date().toISOString(), staged_rows: [],
      rows_created: result.created, rows_updated: result.updated, rows_rejected: validationErrors.length + result.rejected,
      errors: [...validationErrors, ...result.errors].slice(0, 1000),
      preview: { counts: preview.counts, unmappedRequired: [], rows: [] },
    })
    .eq("id", id);
  await audit({
    organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "import.validate", targetType: "import", targetId: id,
    details: { type: imp.data_type, created: result.created, updated: result.updated, rejected: validationErrors.length + result.rejected, graph },
  });
  revalidatePath("/donnees");
  back(`/donnees/imports/${id}`, "ok", `Import validé : ${result.created} création(s), ${result.updated} mise(s) à jour, ${validationErrors.length + result.rejected} ligne(s) rejetée(s). Cartographie et analyses mises à jour.`);
}

export async function cancelImport(id: string) {
  const { profile, imp } = await loadImport(id);
  if (imp.status === "done") back(`/donnees/imports/${id}`, "erreur", "Un import validé ne peut pas être annulé.");
  await createAdminClient().from("imports").update({ status: "cancelled", staged_rows: [], preview: null }).eq("id", id);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "import.cancel", targetType: "import", targetId: id });
  back("/donnees?onglet=imports", "ok", "Import annulé : aucune donnée n'a été modifiée.");
}
