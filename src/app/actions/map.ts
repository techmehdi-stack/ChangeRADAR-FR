"use server";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { back } from "@/lib/flash";
import { mapRows, nameKey, parseCsv, planImport } from "@/lib/impact/csv";
import { inferThemes } from "@/lib/impact/analyze";
import { saveImport } from "@/lib/impact/store";
import { THEMES } from "@/lib/impact/themes";
import { NODE_TYPES } from "@/lib/impact/types";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";

const MAX_FILE = 1_000_000;
const MAX_ROWS = 3000;
const P = "/cartographie";

async function importText(text: string, source: string) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("write", profile.id))) back(`${P}/importer`, "erreur", TOO_MANY);
  const parsed = mapRows(parseCsv(text));
  if (!parsed.rows.length) back(`${P}/importer`, "erreur", parsed.errors[0] ?? "Aucune ligne exploitable.");
  if (parsed.rows.length > MAX_ROWS) back(`${P}/importer`, "erreur", `Fichier trop long (${parsed.rows.length} lignes, ${MAX_ROWS} maximum).`);
  let result: { nodes: number; links: number };
  try {
    result = await saveImport(supabase, profile.organization_id, planImport(parsed.rows));
  } catch (e) {
    back(`${P}/importer`, "erreur", "Import impossible : " + (e as Error).message);
  }
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "map.import", details: { source, rows: parsed.rows.length, ...result } });
  revalidatePath(P);
  const warn = parsed.errors.length ? ` ${parsed.errors.length} avertissement(s) : ${parsed.errors.slice(0, 3).join(" ")}` : "";
  back(P, "ok", `Import terminé : ${parsed.rows.length} lignes lues, ${result.nodes} éléments et ${result.links} liens traités (les doublons sont fusionnés).${warn}`);
}

export async function importMap(formData: FormData) {
  const file = formData.get("file");
  const pasted = String(formData.get("text") ?? "");
  let text = pasted;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE) back(`${P}/importer`, "erreur", "Fichier trop volumineux (1 Mo maximum).");
    if (!/\.(csv|txt)$/i.test(file.name)) back(`${P}/importer`, "erreur", "Format attendu : fichier .csv (export Excel « CSV UTF-8 »).");
    text = await file.text();
  }
  if (!text.trim()) back(`${P}/importer`, "erreur", "Choisissez un fichier ou collez le contenu du tableau.");
  await importText(text, file instanceof File && file.size ? "fichier" : "copier-coller");
}

/** Charge l'exemple fourni (public/modele-cartographie.csv) : pratique pour découvrir la fonctionnalité. */
export async function importExample() {
  const text = await readFile(path.join(process.cwd(), "public", "modele-cartographie.csv"), "utf8");
  await importText(text, "exemple");
}

const NodeForm = z.object({
  type: z.enum(NODE_TYPES.map((t) => t.id) as [string, ...string[]]),
  name: z.string().trim().min(1, "Nom requis").max(200),
  owner: z.string().trim().max(120).optional(),
  keywords: z.string().max(1000).optional(),
  themes: z.array(z.enum(THEMES.map((t) => t.id) as [string, ...string[]])).max(THEMES.length),
});

function parseNode(formData: FormData) {
  return NodeForm.safeParse({
    type: formData.get("type"),
    name: formData.get("name"),
    owner: formData.get("owner") || undefined,
    keywords: formData.get("keywords") || undefined,
    themes: formData.getAll("themes"),
  });
}
const keywordList = (s?: string) => [...new Set((s ?? "").split(/[,;\n]/).map((k) => k.trim()).filter((k) => k.length >= 3).slice(0, 30))];

export async function addNode(formData: FormData) {
  const parsed = parseNode(formData);
  if (!parsed.success) back(P, "erreur", parsed.error.issues[0].message);
  const { supabase, profile } = await requireAdmin();
  const keywords = keywordList(parsed.data.keywords);
  const { data, error } = await supabase
    .from("dependency_nodes")
    .insert({
      organization_id: profile.organization_id, type: parsed.data.type, name: parsed.data.name, name_key: nameKey(parsed.data.name),
      owner: parsed.data.owner ?? null, keywords, themes: parsed.data.themes.length ? parsed.data.themes : inferThemes(parsed.data.name, keywords),
    })
    .select("id")
    .single();
  if (error?.code === "23505") back(P, "erreur", "Cet élément existe déjà.");
  if (error) back(P, "erreur", error.message);
  back(`${P}/${data.id}`, "ok", "Élément ajouté. Reliez-le aux autres éléments de votre cartographie.");
}

export async function updateNode(id: string, formData: FormData) {
  const parsed = parseNode(formData);
  if (!parsed.success) back(`${P}/${id}`, "erreur", parsed.error.issues[0].message);
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("dependency_nodes")
    .update({
      name: parsed.data.name, name_key: nameKey(parsed.data.name), owner: parsed.data.owner ?? null,
      keywords: keywordList(parsed.data.keywords), themes: parsed.data.themes, updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error?.code === "23505") back(`${P}/${id}`, "erreur", "Un élément de ce type porte déjà ce nom.");
  if (error) back(`${P}/${id}`, "erreur", error.message);
  back(`${P}/${id}`, "ok", "Élément mis à jour. Les prochaines fiches d'impact en tiendront compte.");
}

export async function deleteNode(id: string) {
  const { supabase, profile } = await requireAdmin();
  const { data: before } = await supabase.from("dependency_nodes").select("type, name").eq("id", id).maybeSingle();
  const { error } = await supabase.from("dependency_nodes").delete().eq("id", id);
  if (error) back(`${P}/${id}`, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "map.node_delete", targetType: "node", targetId: id, details: before ?? {} });
  back(P, "ok", "Élément supprimé avec ses liens.");
}

export async function addLink(fromId: string, formData: FormData) {
  const to = z.string().uuid().safeParse(formData.get("to"));
  const relation = z.string().trim().min(2).max(60).safeParse(formData.get("relation") || "lié à");
  if (!to.success || !relation.success) back(`${P}/${fromId}`, "erreur", "Choisissez l'élément à relier.");
  const { supabase, profile } = await requireAdmin();
  const { error } = await supabase.from("dependency_links").insert({ organization_id: profile.organization_id, from_node: fromId, to_node: to.data, relation: relation.data });
  if (error?.code === "23505") back(`${P}/${fromId}`, "erreur", "Ce lien existe déjà.");
  if (error) back(`${P}/${fromId}`, "erreur", error.message);
  back(`${P}/${fromId}`, "ok", "Lien ajouté.");
}

export async function deleteLink(nodeId: string, linkId: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("dependency_links").delete().eq("id", linkId);
  if (error) back(`${P}/${nodeId}`, "erreur", error.message);
  back(`${P}/${nodeId}`, "ok", "Lien supprimé.");
}
