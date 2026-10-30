import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { completeOnboarding } from "@/app/actions/onboarding";
import { AuthShell } from "@/components/auth-shell";
import { Badge, Button, Field, Flash, Input, Select } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { COUNTRIES, EMPLOYEE_RANGES, FUNCTIONS, JOB_FUNCTIONS, SECTORS } from "@/lib/labels";

export const metadata = { title: "Bienvenue" };

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-slate-100 pt-5 first:border-0 first:pt-0">
      <legend className="flex items-center gap-2 font-semibold text-navy-900">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>
        {title}
      </legend>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </fieldset>
  );
}

function CountrySelect({ name, defaultValue = "FR" }: { name: string; defaultValue?: string }) {
  return (
    <Select name={name} defaultValue={defaultValue} aria-label="Pays">
      {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
    </Select>
  );
}

export default async function OnboardingPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { data: existing } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing) redirect("/tableau-de-bord");
  // Invitation en attente pour cette adresse confirmée : rattachement direct à l'organisation.
  const { data: invitedOrg } = await supabase.rpc("accept_invitation");
  if (invitedOrg) redirect("/tableau-de-bord?ok=" + encodeURIComponent("Vous avez rejoint votre organisation."));

  const { data: templates } = await supabase.from("source_templates").select("*").eq("available", true).order("sort_order");

  return (
    <AuthShell title="Configurer votre espace" wide>
      <Flash error={error} ok={ok} />
      <form action={completeOnboarding} className="space-y-6">
        <Step n={1} title="Votre entreprise">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Nom de l'entreprise"><Input name="name" required minLength={2} maxLength={120} /></Field></div>
            <Field label="Secteur">
              <Select name="industry" defaultValue=""><option value="">— Choisir —</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</Select>
            </Field>
            <Field label="Taille">
              <Select name="employee_count" defaultValue=""><option value="">— Choisir —</option>{EMPLOYEE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
            </Field>
            <Field label="Pays du siège"><CountrySelect name="country" /></Field>
          </div>
        </Step>

        <Step n={2} title="Votre fonction">
          <Select name="job_function" defaultValue="" aria-label="Votre fonction">
            <option value="">— Choisir —</option>
            {JOB_FUNCTIONS.map((f) => <option key={f}>{f}</option>)}
          </Select>
        </Step>

        <Step n={3} title="Vos sites industriels" hint="Facultatif : jusqu'à 3 sites ici, vous pourrez en importer d'autres ensuite.">
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1.3fr_1fr_1fr]">
                <Input name="site_name" placeholder={i === 0 ? "Ex. : Usine de Lyon" : "Nom du site"} maxLength={160} aria-label={`Nom du site ${i + 1}`} />
                <Input name="site_city" placeholder="Ville" maxLength={120} aria-label={`Ville du site ${i + 1}`} />
                <CountrySelect name="site_country" />
              </div>
            ))}
          </div>
        </Step>

        <Step n={4} title="Fonctions concernées par la veille">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FUNCTIONS.map((f) => <label key={f} className="flex items-center gap-2 text-sm"><input type="checkbox" name="functions" value={f} /> {f}</label>)}
          </div>
        </Step>

        <Step n={5} title="Premières sources à surveiller" hint="Sources vérifiées : collecte autorisée, contenu stable. Vous pourrez en ajouter d'autres.">
          <div className="grid gap-2 sm:grid-cols-2">
            {(templates ?? []).map((t) => (
              <label key={t.id} className="flex gap-2 rounded-lg border border-slate-200 p-3 text-sm hover:border-brand-300">
                <input type="checkbox" name="templates" value={t.id} defaultChecked={t.id === "demo"} className="mt-1" />
                <span>
                  <span className="font-medium">{t.name}</span> {t.id === "demo" && <Badge>Démo</Badge>}
                  <span className="block text-xs text-ink-muted">{t.category}</span>
                </span>
              </label>
            ))}
          </div>
        </Step>

        <Step n={6} title="Et ensuite ?">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" name="next" value="import" defaultChecked className="mt-1" />
              <span><span className="font-medium">Importer mes données</span><span className="block text-xs text-ink-muted">Fournisseurs, familles d&apos;achats, produits, sites (Excel / CSV)</span></span>
            </label>
            <label className="flex gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" name="next" value="dashboard" className="mt-1" />
              <span><span className="font-medium">Découvrir le tableau de bord</span><span className="block text-xs text-ink-muted">Import possible plus tard</span></span>
            </label>
          </div>
        </Step>

        <Button className="w-full" type="submit">Créer mon espace</Button>
      </form>
    </AuthShell>
  );
}
