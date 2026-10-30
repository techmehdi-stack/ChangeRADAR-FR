"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { back } from "@/lib/flash";
import { EMPLOYEE_RANGES, JOB_FUNCTIONS } from "@/lib/labels";

const Site = z.object({ name: z.string().trim().max(160), city: z.string().trim().max(120), country: z.string().regex(/^[A-Z]{2}$/) });

const Onboarding = z.object({
  name: z.string().trim().min(2, "Le nom de l'entreprise est requis").max(120),
  industry: z.string().max(80).optional(),
  country: z.string().regex(/^[A-Z]{2}$/, "Pays invalide"),
  employee_count: z.union([z.literal(""), z.enum(EMPLOYEE_RANGES.map((r) => r.value) as [string, ...string[]])]),
  job_function: z.union([z.literal(""), z.enum(JOB_FUNCTIONS as [string, ...string[]])]),
  functions: z.array(z.string().max(40)).max(12),
  templates: z.array(z.string().max(40)).max(20),
  sites: z.array(Site).max(5),
  next: z.enum(["dashboard", "import"]),
});

export async function completeOnboarding(formData: FormData) {
  const siteNames = formData.getAll("site_name").map(String);
  const parsed = Onboarding.safeParse({
    name: formData.get("name"),
    industry: formData.get("industry") || undefined,
    country: formData.get("country") || "FR",
    employee_count: formData.get("employee_count") ?? "",
    job_function: formData.get("job_function") ?? "",
    functions: formData.getAll("functions"),
    templates: formData.getAll("templates"),
    sites: siteNames
      .map((name, i) => ({ name, city: String(formData.getAll("site_city")[i] ?? ""), country: String(formData.getAll("site_country")[i] ?? "FR") }))
      .filter((s) => s.name.trim()),
    next: formData.get("next") === "import" ? "import" : "dashboard",
  });
  if (!parsed.success) back("/onboarding", "erreur", parsed.error.issues[0].message);
  const d = parsed.data;

  const supabase = await createClient();
  const { data: orgId, error } = await supabase.rpc("create_organization", {
    p_name: d.name,
    p_industry: d.industry ?? "",
    p_functions: d.functions,
    p_country: d.country,
    p_employee_count: d.employee_count,
    p_job_function: d.job_function,
  });
  if (error) back("/onboarding", "erreur", "Création de l'organisation impossible : " + error.message);

  if (d.sites.length) {
    await supabase.from("industrial_sites").insert(d.sites.map((s) => ({ organization_id: orgId, name: s.name, city: s.city || null, country: s.country })));
  }

  if (d.templates.length) {
    const { data: templates } = await supabase.from("source_templates").select("*").in("id", d.templates).eq("available", true);
    if (templates?.length) {
      await supabase.from("sources").insert(
        templates.map((t) => ({
          organization_id: orgId, template_id: t.id, name: t.name, connector: t.connector, url: t.url,
          category: t.category, frequency: "daily", status: "active",
        })),
      );
    }
  }
  if (d.next === "import") redirect("/cartographie/importer?ok=" + encodeURIComponent("Votre espace est prêt. Importez maintenant vos données internes."));
  redirect("/tableau-de-bord?ok=" + encodeURIComponent("Bienvenue ! Votre espace est prêt."));
}
