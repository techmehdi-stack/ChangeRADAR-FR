"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { defaultMailer } from "@/lib/email";

const P = "/abonnement";

/**
 * Demande d'activation d'un abonnement (pendant ou après l'essai). Sans paiement en ligne : la demande
 * est enregistrée et transmise à l'équipe commerciale, qui active l'organisation.
 */
export async function requestSubscription(formData: FormData) {
  const parsed = z.object({
    plan_code: z.string().trim().min(1).max(40),
    message: z.string().trim().max(2000).transform((v) => v || null),
  }).safeParse({ plan_code: formData.get("plan_code") ?? "", message: formData.get("message") ?? "" });
  if (!parsed.success) back(P, "erreur", "Formule ou message invalide.");
  const { supabase, user, profile } = await requireAdmin({ allowInactive: true });
  if (!(await allow("demo", `abonnement:${profile.id}`))) back(P, "erreur", TOO_MANY);

  const { data: plan } = await supabase.from("plans").select("code, name").eq("code", parsed.data.plan_code).maybeSingle();
  if (!plan) back(P, "erreur", "Formule inconnue.");
  const { data: org } = await supabase.from("organizations").select("name, industry, employee_count").single();

  const admin = createAdminClient();
  const { error } = await admin.from("subscription_requests").insert({ organization_id: profile.organization_id, user_id: user.id, plan_code: plan.code, message: parsed.data.message });
  if (error) back(P, "erreur", "La demande n'a pas pu être enregistrée.");
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "subscription.request", details: { plan: plan.code } });

  const to = process.env.DEMO_NOTIFY_EMAIL;
  if (to) {
    const lines = [`Organisation : ${org?.name ?? "?"} (${org?.industry ?? "secteur non précisé"}, ${org?.employee_count ?? "taille non précisée"})`, `Demandeur : ${profile.email}`, `Formule : ${plan.name}`, `Message : ${parsed.data.message ?? "—"}`];
    try {
      await defaultMailer({ to, subject: `[ChangeRadar] Demande d'abonnement — ${org?.name ?? ""}`, text: lines.join("\n"), html: `<p>${lines.map((l) => l.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)).join("<br>")}</p>` });
    } catch (e) {
      console.error("[abonnement] e-mail impossible :", (e as Error).message);
    }
  }
  back(P, "ok", "Demande envoyée : l'équipe ChangeRadar vous recontacte pour activer votre abonnement.");
}
