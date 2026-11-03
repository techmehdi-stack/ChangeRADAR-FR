"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { EMPLOYEE_RANGES, JOB_FUNCTIONS, SECTORS } from "@/lib/labels";
import { fetchAutoProfile, finalSources, type AutoProfile } from "@/lib/company/auto-profile";
import { parseIdcc } from "@/lib/scoring/profile";
import { analyzeRecentForOrg } from "@/lib/scoring/store";
import { checkWatchedCompanies } from "@/lib/watch/run";
import { DISPOSABLE_EMAIL_MESSAGE, PRO_EMAIL_MESSAGE, isAllowedSignupEmail, isDisposableEmail } from "@/lib/security/pro-email";

/**
 * Adresse professionnelle exigée aussi à la création de l'espace : un compte créé en contournant le formulaire
 * d'inscription (appel direct au service d'authentification) ne peut pas aller plus loin.
 */
async function assertProEmail(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email || !isAllowedSignupEmail(data.user.email)) back("/onboarding", "erreur", PRO_EMAIL_MESSAGE);
}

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
  await assertProEmail(supabase);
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

const AutoOnboarding = z.object({
  siren: z.string().regex(/^\d{9}$/, "Entreprise invalide."),
  name: z.string().trim().min(2, "Le nom de l'entreprise est requis").max(120),
  industry: z.union([z.literal(""), z.enum(SECTORS as [string, ...string[]])]).transform((v) => v || null),
  employee_count: z.union([z.literal(""), z.enum(EMPLOYEE_RANGES.map((r) => r.value) as [string, ...string[]])]).transform((v) => v || null),
  idcc: z.string().trim().max(60).regex(/^(\s*\d{1,4}(\s*,\s*\d{1,4})*\s*)?$/, "Numéros IDCC : chiffres séparés par des virgules (ex. 292, 3248)."),
  tax_regime: z.union([z.literal(""), z.enum(["is", "ir"])]).transform((v) => v || null),
  icpe: z.boolean(),
  hazardous_substances: z.boolean(),
  transport_activity: z.enum(["aucune", "compte_propre", "compte_autrui"]),
  job_function: z.union([z.literal(""), z.enum(JOB_FUNCTIONS as [string, ...string[]])]),
});

/**
 * Création de l'espace à partir du profil public (lot F) : le serveur relit lui-même les sources publiques
 * (jamais les valeurs envoyées par le navigateur comme « sources »), garde la provenance de chaque champ,
 * puis lance l'analyse des textes récents après la réponse : le tableau de bord s'affiche sans attendre.
 */
export async function completeAutoOnboarding(formData: FormData) {
  const parsed = AutoOnboarding.safeParse({
    siren: formData.get("siren"),
    name: formData.get("name"),
    industry: formData.get("industry") ?? "",
    employee_count: formData.get("employee_count") ?? "",
    idcc: formData.get("idcc") ?? "",
    tax_regime: formData.get("tax_regime") ?? "",
    icpe: formData.get("icpe") === "on",
    hazardous_substances: formData.get("hazardous_substances") === "oui",
    transport_activity: formData.get("transport_activity") ?? "aucune",
    job_function: formData.get("job_function") ?? "",
  });
  const siren = String(formData.get("siren") ?? "");
  if (!parsed.success) back(`/onboarding?siren=${encodeURIComponent(siren)}`, "erreur", parsed.error.issues[0].message);
  const d = parsed.data;

  let auto: AutoProfile;
  try {
    auto = await fetchAutoProfile(d.siren, d.name);
  } catch (e) {
    back(`/onboarding?siren=${d.siren}`, "erreur", (e as Error).message);
  }
  const idcc = parseIdcc(d.idcc);
  const sources = finalSources(auto!, { ...d, idcc });

  const supabase = await createClient();
  // Adresse personnelle acceptée ici : l'entreprise vient de l'annuaire. Elle doit être active.
  const { data: who } = await supabase.auth.getUser();
  if (!auto!.active && !isAllowedSignupEmail(who.user?.email ?? "")) back("/onboarding", "erreur", PRO_EMAIL_MESSAGE);
  if (isDisposableEmail(who.user?.email ?? "")) back("/onboarding", "erreur", DISPOSABLE_EMAIL_MESSAGE);
  const { data: orgId, error } = await supabase.rpc("create_organization", {
    p_name: d.name, p_industry: d.industry ?? "", p_functions: [], p_country: "FR", p_employee_count: d.employee_count ?? "", p_job_function: d.job_function,
  });
  if (error) back(`/onboarding?siren=${d.siren}`, "erreur", "Création de l'espace impossible : " + error.message);

  // Profil de veille : modifiable ensuite dans Paramètres (l'utilisateur est administrateur de son espace).
  const { error: e2 } = await supabase.from("organizations").update({
    idcc: idcc.length ? idcc.join(", ") : null, tax_regime: d.tax_regime, icpe: d.icpe, hazardous_substances: d.hazardous_substances, transport_activity: d.transport_activity,
  }).eq("id", orgId);
  if (e2) back("/tableau-de-bord", "erreur", "Espace créé, mais le profil n'a pas pu être enregistré : complétez-le dans Paramètres.");

  const admin = createAdminClient();
  await admin.from("organizations").update({
    siren: d.siren,
    public_profile: { naf: auto!.naf, egapro: auto!.egapro, bilan_ges: auto!.bilan_ges, icpe_sites: auto!.icpe_sites, establishments_checked: auto!.establishments_checked, sources, fetched_at: auto!.fetched_at },
    profile_refreshed_at: auto!.fetched_at,
  }).eq("id", orgId);
  if (auto!.siege?.commune) {
    await supabase.from("industrial_sites").insert({ organization_id: orgId, name: `Siège — ${auto!.siege.commune}`, city: auto!.siege.commune, country: "FR" });
  }
  // L'entreprise elle-même est suivie (presse, BODACC, installations), comme un concurrent ou un client.
  const { data: self } = await admin.from("watched_companies")
    .upsert({ organization_id: orgId, siren: d.siren, name: d.name, role: "entreprise" }, { onConflict: "organization_id,siren", ignoreDuplicates: true })
    .select("id").maybeSingle();
  // Analyse des textes des 90 derniers jours selon ce profil, après l'envoi de la réponse.
  after(async () => {
    const db = createAdminClient();
    if (self?.id) await checkWatchedCompanies(db, [self.id]).catch((e) => console.error("[onboarding] suivi de l'entreprise :", (e as Error).message));
    try {
      await analyzeRecentForOrg(db, orgId as string);
    } catch (e) {
      console.error("[onboarding] analyse initiale impossible :", (e as Error).message);
    }
    // Fin de l'analyse initiale (réussie ou non) : le tableau de bord cesse d'afficher « en cours ».
    const { data } = await db.from("organizations").select("public_profile").eq("id", orgId).single();
    await db.from("organizations").update({ public_profile: { ...(data?.public_profile ?? {}), initial_analysis_at: new Date().toISOString() } }).eq("id", orgId);
  });
  redirect("/tableau-de-bord?ok=" + encodeURIComponent("Votre veille est prête : les textes qui vous concernent apparaissent en quelques instants."));
}
