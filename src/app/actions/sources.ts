"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { connectors, type ConnectorId } from "@/lib/connectors";
import { validateCollectUrl } from "@/lib/collect/safe-fetch";
import { checkSource } from "@/lib/pipeline/check-source";
import { supabaseStore } from "@/lib/pipeline/supabase-store";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { generateImpactSafely } from "@/lib/impact/store";

const SourceForm = z
  .object({
    name: z.string().trim().min(2, "Le nom est requis").max(160),
    connector: z.enum(["url", "demo", "legifrance", "eurlex", "rappelconso", "boamp"]),
    url: z.string().trim().max(2000).optional(),
    external_id: z.string().trim().max(200).optional(),
    category: z.string().trim().min(1).max(80),
    frequency: z.enum(["hourly", "daily", "weekly"]),
  })
  .superRefine((v, ctx) => {
    if (v.connector === "url") {
      if (!v.url) return ctx.addIssue({ code: "custom", message: "L'URL est requise" });
      try {
        validateCollectUrl(v.url);
      } catch (e) {
        ctx.addIssue({ code: "custom", message: (e as Error).message });
      }
    }
    if (!connectors[v.connector as ConnectorId].available) {
      ctx.addIssue({ code: "custom", message: "Ce connecteur n'est pas encore disponible (accès et licence à valider)." });
    }
  });

function parse(formData: FormData) {
  return SourceForm.safeParse({
    name: formData.get("name"),
    connector: formData.get("connector"),
    url: formData.get("url") || undefined,
    external_id: formData.get("external_id") || undefined,
    category: formData.get("category"),
    frequency: formData.get("frequency"),
  });
}

export async function createSource(formData: FormData) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("write", profile.id))) back("/sources/nouvelle", "erreur", TOO_MANY);
  const parsed = parse(formData);
  if (!parsed.success) back("/sources/nouvelle", "erreur", parsed.error.issues[0].message);

  const [{ data: org }, { count }] = await Promise.all([
    supabase.from("organizations").select("plan, plans(max_sources)").single(),
    supabase.from("sources").select("id", { count: "exact", head: true }),
  ]);
  const max = (org?.plans as unknown as { max_sources: number } | null)?.max_sources ?? 10;
  if ((count ?? 0) >= max) back("/sources/nouvelle", "erreur", `Limite de votre formule atteinte (${max} sources).`);

  const { data, error } = await supabase
    .from("sources")
    .insert({
      ...parsed.data,
      url: parsed.data.connector === "demo" ? "demo://reglement-qhse" : parsed.data.url,
      organization_id: profile.organization_id,
      status: "inactive",
    })
    .select("id")
    .single();
  if (error) back("/sources/nouvelle", "erreur", "Enregistrement impossible : " + error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "source.create", targetType: "source", targetId: data.id, details: { name: parsed.data.name, url: parsed.data.url ?? null } });
  back(`/sources/${data.id}`, "ok", "Source créée. Testez-la puis activez-la.");
}

/** Ajoute une source du catalogue (pages vérifiées), active immédiatement. */
export async function addFromTemplate(templateId: string) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("write", profile.id))) back("/sources/nouvelle", "erreur", TOO_MANY);
  const [{ data: t }, { data: org }, { count }, { data: existing }] = await Promise.all([
    supabase.from("source_templates").select("*").eq("id", templateId).eq("available", true).maybeSingle(),
    supabase.from("organizations").select("plans(max_sources)").single(),
    supabase.from("sources").select("id", { count: "exact", head: true }),
    supabase.from("sources").select("id").eq("template_id", templateId).maybeSingle(),
  ]);
  if (!t) back("/sources/nouvelle", "erreur", "Cette source n'est pas disponible.");
  if (existing) back(`/sources/${existing.id}`, "ok", "Cette source est déjà suivie.");
  const max = (org?.plans as unknown as { max_sources: number } | null)?.max_sources ?? 10;
  if ((count ?? 0) >= max) back("/sources/nouvelle", "erreur", `Limite de votre formule atteinte (${max} sources).`);

  const { data, error } = await supabase
    .from("sources")
    .insert({
      organization_id: profile.organization_id, template_id: t.id, name: t.name, connector: t.connector,
      url: t.url, category: t.category, frequency: "daily", status: "active",
    })
    .select("id")
    .single();
  if (error) back("/sources/nouvelle", "erreur", "Enregistrement impossible : " + error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "source.create", targetType: "source", targetId: data.id, details: { template: t.id } });
  back(`/sources/${data.id}`, "ok", "Source ajoutée et activée. Lancez une première vérification pour enregistrer la version de référence.");
}

export async function updateSource(id: string, formData: FormData) {
  const { supabase, profile } = await requireAdmin();
  const parsed = parse(formData);
  if (!parsed.success) back(`/sources/${id}`, "erreur", parsed.error.issues[0].message);
  const { connector: _c, ...fields } = parsed.data; // le type de connecteur n'est pas modifiable
  const { error } = await supabase.from("sources").update(fields).eq("id", id);
  if (error) back(`/sources/${id}`, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "source.update", targetType: "source", targetId: id, details: fields });
  revalidatePath(`/sources/${id}`);
  back(`/sources/${id}`, "ok", "Source mise à jour.");
}

export async function setSourceActive(id: string, active: boolean) {
  const { supabase, profile } = await requireAdmin();
  const { error } = await supabase.from("sources").update({ status: active ? "active" : "inactive" }).eq("id", id);
  if (error) back(`/sources/${id}`, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: active ? "source.activate" : "source.deactivate", targetType: "source", targetId: id });
  back(`/sources/${id}`, "ok", active ? "Source activée." : "Source désactivée.");
}

export async function deleteSource(id: string) {
  const { supabase, profile } = await requireAdmin();
  const { data: before } = await supabase.from("sources").select("name, url").eq("id", id).maybeSingle();
  const { error } = await supabase.from("sources").delete().eq("id", id);
  if (error) back(`/sources/${id}`, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "source.delete", targetType: "source", targetId: id, details: before ?? {} });
  back("/sources", "ok", "Source supprimée, ainsi que son historique.");
}

export type TestResult = { ok: boolean; message: string; preview?: string };

/** Teste la collecte sans rien enregistrer. */
export async function testSource(id: string): Promise<TestResult> {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) return { ok: false, message: TOO_MANY };
  const { data: source } = await supabase.from("sources").select("id, connector, url, external_id").eq("id", id).single();
  if (!source) return { ok: false, message: "Source introuvable." };
  try {
    const doc = await connectors[source.connector as ConnectorId].fetch(source, { previousVersionCount: 0 });
    return {
      ok: true,
      message: `Collecte réussie : ${doc.content.length.toLocaleString("fr-FR")} caractères de texte récupérés.`,
      preview: doc.content.slice(0, 1200),
    };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Lance immédiatement une vérification (collecte, comparaison, alerte, e-mails). */
export async function checkNow(id: string) {
  const { supabase, profile } = await requireAdmin();
  if (!(await allow("collect", profile.id))) back(`/sources/${id}`, "erreur", TOO_MANY);
  // Lecture via le client utilisateur : garantit que la source appartient à son organisation (RLS).
  const { data: source } = await supabase.from("sources").select("id").eq("id", id).maybeSingle();
  if (!source) back("/sources", "erreur", "Source introuvable.");

  const admin = createAdminClient();
  const result = await checkSource(id, { store: supabaseStore(admin) });
  if (result.status === "changed" && result.alertId) await generateImpactSafely(admin, result.alertId);
  revalidatePath(`/sources/${id}`);
  const messages: Record<string, string> = {
    busy: "Une vérification est déjà en cours pour cette source.",
    unchanged: "Vérification terminée : contenu inchangé, aucune alerte créée.",
    new_document: "Première version enregistrée : elle servira de référence pour les prochaines comparaisons.",
    changed: "Modification détectée : une alerte a été créée.",
  };
  if (result.status === "error") back(`/sources/${id}`, "erreur", `Erreur de collecte : ${result.error}. La dernière version valide est conservée.`);
  if (result.status === "changed" && result.alertId) back(`/alertes/${result.alertId}`, "ok", messages.changed);
  back(`/sources/${id}`, "ok", messages[result.status]);
}
