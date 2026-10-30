"use server";

import { z } from "zod";
import { requireAdmin, requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { EMPLOYEE_RANGES, JOB_FUNCTIONS } from "@/lib/labels";

const P = "/parametres";

export async function updateProfile(formData: FormData) {
  const parsed = z
    .object({
      full_name: z.string().trim().max(120),
      job_function: z.union([z.literal(""), z.enum(JOB_FUNCTIONS as [string, ...string[]])]),
      email_alerts: z.boolean(),
      min_severity: z.enum(["info", "important", "critique"]),
    })
    .safeParse({
      full_name: formData.get("full_name") ?? "",
      job_function: formData.get("job_function") ?? "",
      email_alerts: formData.get("email_alerts") === "on",
      min_severity: formData.get("min_severity"),
    });
  if (!parsed.success) back(P, "erreur", "Valeurs invalides.");
  const { supabase, user } = await requireProfile();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name || null,
      job_function: parsed.data.job_function || null,
      notification_preferences: { email_alerts: parsed.data.email_alerts, min_severity: parsed.data.min_severity },
    })
    .eq("id", user.id);
  if (error) back(P, "erreur", error.message);
  back(P, "ok", "Profil et préférences enregistrés.");
}

export async function updateOrganization(formData: FormData) {
  const name = z.string().trim().min(2).max(120).safeParse(formData.get("name"));
  if (!name.success) back(P, "erreur", "Nom d'entreprise invalide.");
  const { supabase, profile } = await requireAdmin();
  const fields = z
    .object({
      industry: z.string().max(80).transform((v) => v || null),
      country: z.string().regex(/^[A-Z]{2}$/),
      employee_count: z.union([z.literal(""), z.enum(EMPLOYEE_RANGES.map((r) => r.value) as [string, ...string[]])]).transform((v) => v || null),
    })
    .safeParse({ industry: formData.get("industry") ?? "", country: formData.get("country") ?? "FR", employee_count: formData.get("employee_count") ?? "" });
  if (!fields.success) back(P, "erreur", "Valeurs invalides.");
  const { error } = await supabase.from("organizations").update({ name: name.data, ...fields.data }).eq("id", profile.organization_id);
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "organization.update", details: { name: name.data, ...fields.data } });
  back(P, "ok", "Organisation mise à jour.");
}

export async function addSite(formData: FormData) {
  const parsed = z
    .object({ name: z.string().trim().min(1, "Nom du site requis").max(160), city: z.string().trim().max(120), country: z.string().regex(/^[A-Z]{2}$/), activity: z.string().trim().max(160) })
    .safeParse({ name: formData.get("name"), city: formData.get("city") ?? "", country: formData.get("country") ?? "FR", activity: formData.get("activity") ?? "" });
  if (!parsed.success) back(P, "erreur", parsed.error.issues[0].message);
  const { supabase, profile } = await requireAdmin();
  const { error } = await supabase.from("industrial_sites").insert({
    organization_id: profile.organization_id, name: parsed.data.name, city: parsed.data.city || null, country: parsed.data.country, activity: parsed.data.activity || null,
  });
  if (error?.code === "23505") back(P, "erreur", "Un site porte déjà ce nom.");
  if (error) back(P, "erreur", error.message);
  back(P, "ok", "Site ajouté.");
}

export async function deleteSite(id: string) {
  const { supabase, profile } = await requireAdmin();
  const { data: before } = await supabase.from("industrial_sites").select("name").eq("id", id).maybeSingle();
  const { error } = await supabase.from("industrial_sites").delete().eq("id", id);
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "site.delete", targetType: "site", targetId: id, details: before ?? {} });
  back(P, "ok", "Site supprimé.");
}

export async function inviteMember(formData: FormData) {
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email(), role: z.enum(["admin", "member"]) })
    .safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) back(P, "erreur", "Adresse e-mail invalide.");
  const { supabase, user, profile } = await requireAdmin();
  if (!(await allow("invite", profile.organization_id))) back(P, "erreur", TOO_MANY);

  const [{ data: org }, { count }] = await Promise.all([
    supabase.from("organizations").select("plans(max_users)").single(),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);
  const max = (org?.plans as unknown as { max_users: number } | null)?.max_users ?? 2;
  if ((count ?? 0) >= max) back(P, "erreur", `Limite d'utilisateurs de votre formule atteinte (${max}).`);

  const { error } = await supabase
    .from("invitations")
    .upsert({ organization_id: profile.organization_id, email: parsed.data.email, role: parsed.data.role, invited_by: user.id, accepted_at: null }, { onConflict: "organization_id,email" });
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "member.invite", targetType: "email", targetId: parsed.data.email, details: { role: parsed.data.role } });

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const { error: inviteError } = await createAdminClient().auth.admin.inviteUserByEmail(parsed.data.email, {
    redirectTo: `${appUrl}/auth/callback?suite=/nouveau-mot-de-passe`,
  });
  if (inviteError) {
    back(P, "ok", "Invitation enregistrée. La personne a déjà un compte : elle rejoindra l'organisation à sa prochaine connexion si elle n'est rattachée à aucune autre.");
  }
  back(P, "ok", `Invitation envoyée à ${parsed.data.email}.`);
}

export async function setRole(userId: string, formData: FormData) {
  const role = z.enum(["admin", "member"]).safeParse(formData.get("role"));
  if (!role.success) back(P, "erreur", "Rôle invalide.");
  const { supabase, profile } = await requireAdmin();
  const { error } = await supabase.rpc("set_member_role", { p_user: userId, p_role: role.data });
  if (error) back(P, "erreur", error.message);
  await audit({ organizationId: profile.organization_id, userId: profile.id, email: profile.email, action: "member.role_change", targetType: "user", targetId: userId, details: { role: role.data } });
  back(P, "ok", "Rôle mis à jour.");
}
