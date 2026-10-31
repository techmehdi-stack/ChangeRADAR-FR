import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { completeAutoOnboarding, completeOnboarding } from "@/app/actions/onboarding";
import { fetchAutoProfile, searchCandidates, type AutoProfile, type CompanyCandidate, type FieldSource } from "@/lib/company/auto-profile";
import { IDCC_NAMES } from "@/lib/scoring/profile";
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

const SourceTag = ({ s }: { s?: FieldSource }) =>
  s ? (
    <span className="mt-1 block text-[11px] text-ink-muted">
      {s.certainty === "deduite" ? "Déduit de : " : "Source : "}{s.source}{s.certainty === "deduite" ? " — à confirmer" : ""}
    </span>
  ) : <span className="mt-1 block text-[11px] text-ink-muted">Non trouvé dans les sources publiques : à renseigner si besoin.</span>;

export default async function OnboardingPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { data: existing } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing) redirect("/tableau-de-bord");
  // Invitation en attente pour cette adresse confirmée : rattachement direct à l'organisation.
  const { data: invitedOrg } = await supabase.rpc("accept_invitation");
  if (invitedOrg) redirect("/tableau-de-bord?ok=" + encodeURIComponent("Vous avez rejoint votre organisation."));

  const q = (one(sp.q) ?? "").trim().slice(0, 120);
  const siren = one(sp.siren) ?? "";
  if (one(sp.manuel) !== "1") {
    // Parcours par défaut (lot F) : le nom de l'entreprise suffit.
    if (/^\d{9}$/.test(siren)) return <ConfirmStep siren={siren} q={q} error={error} />;
    let results: CompanyCandidate[] = [];
    let searchError: string | null = null;
    if (q.length >= 2) {
      try {
        results = await searchCandidates(q);
      } catch (e) {
        searchError = (e as Error).message;
      }
    }
    return (
      <AuthShell title="Quelle est votre entreprise ?" wide>
        <Flash error={error ?? searchError ?? undefined} ok={ok} />
        <p className="mb-4 text-sm text-zinc-600">Tapez son nom ou son numéro SIREN : nous retrouvons son activité, son effectif, sa convention collective et ses installations dans les registres publics. Vous vérifiez, puis votre veille démarre.</p>
        <form method="get" className="flex gap-2" role="search">
          <Input name="q" defaultValue={q} placeholder="Ex. : Plastivaloire, ou 644800161" minLength={2} maxLength={120} required autoFocus aria-label="Nom ou SIREN de l'entreprise" />
          <Button type="submit">Rechercher</Button>
        </form>
        {q.length >= 2 && !searchError && (
          results.length ? (
            <ul className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {results.map((r) => (
                <li key={r.siren}>
                  <a href={`/onboarding?siren=${r.siren}&q=${encodeURIComponent(q)}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block font-medium text-navy-900">{r.name}</span>
                      <span className="block text-xs text-ink-muted">SIREN {r.siren}{r.commune ? ` · ${r.commune}` : ""}{r.naf ? ` · activité ${r.naf}` : ""}{r.employees ? ` · ${EMPLOYEE_RANGES.find((x) => x.value === r.employees)?.label ?? r.employees}` : ""}</span>
                    </span>
                    {r.active ? <span className="shrink-0 text-sm font-medium text-brand-700">Choisir →</span> : <Badge color="red">Fermée</Badge>}
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="mt-5 text-sm text-ink-muted">Aucune entreprise trouvée pour « {q} ». Essayez le SIREN, ou la saisie manuelle.</p>
        )}
        <p className="mt-6 text-xs text-ink-muted">Entreprise hors de France ou introuvable ? <a href="/onboarding?manuel=1" className="text-brand-700 underline">Saisir les informations à la main</a></p>
      </AuthShell>
    );
  }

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

/** Étape 2 : profil pré-rempli depuis les registres publics, chaque valeur avec sa provenance. */
async function ConfirmStep({ siren, q, error }: { siren: string; q: string; error?: string }) {
  let p: AutoProfile;
  try {
    p = await fetchAutoProfile(siren, q || undefined);
  } catch (e) {
    return (
      <AuthShell title="Quelle est votre entreprise ?" wide>
        <Flash error={(e as Error).message} />
        <a href={`/onboarding?q=${encodeURIComponent(q)}`} className="text-sm text-brand-700 underline">← Revenir à la recherche</a>
      </AuthShell>
    );
  }
  const s = p.sources;
  const idccLabel = p.idcc.map((n) => (IDCC_NAMES[n] ? `${n} (${IDCC_NAMES[n]})` : String(n))).join(", ");
  return (
    <AuthShell title="Vérifiez votre profil" wide>
      <Flash error={error} />
      <p className="mb-1 text-lg font-semibold text-navy-900">{p.name}</p>
      <p className="mb-5 text-xs text-ink-muted">SIREN {p.siren}{p.siege?.commune ? ` · siège à ${p.siege.commune}` : ""} · données publiques lues le {new Date(p.fetched_at).toLocaleDateString("fr-FR")}. <a href={`/onboarding?q=${encodeURIComponent(q)}`} className="text-brand-700 underline">Ce n&apos;est pas la bonne ?</a></p>
      <form action={completeAutoOnboarding} className="space-y-5">
        <input type="hidden" name="siren" value={p.siren} />
        <input type="hidden" name="name" value={p.name.slice(0, 120)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Field label="Secteur">
              <Select name="industry" defaultValue={p.industry ?? ""}><option value="">— Choisir —</option>{SECTORS.map((x) => <option key={x}>{x}</option>)}</Select>
            </Field>
            <SourceTag s={s.industry} />
          </div>
          <div>
            <Field label="Effectif">
              <Select name="employee_count" defaultValue={p.employee_count ?? ""}><option value="">— Choisir —</option>{EMPLOYEE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
            </Field>
            <SourceTag s={s.employee_count} />
          </div>
          <div>
            <Field label="Convention(s) collective(s) — numéros IDCC">
              <Input name="idcc" defaultValue={p.idcc.join(", ")} placeholder="Ex. : 292" maxLength={60} />
            </Field>
            {p.idcc.length ? <span className="mt-1 block text-[11px] text-ink-muted">{idccLabel} — source : {s.idcc?.source}</span> : <SourceTag s={s.idcc} />}
          </div>
          <div>
            <Field label="Régime d'imposition des bénéfices">
              <Select name="tax_regime" defaultValue={p.tax_regime ?? ""}><option value="">Je ne sais pas</option><option value="is">Impôt sur les sociétés</option><option value="ir">Impôt sur le revenu</option></Select>
            </Field>
            <SourceTag s={s.tax_regime} />
          </div>
          <div>
            <Field label="Transport de marchandises">
              <Select name="transport_activity" defaultValue={p.transport_activity}>
                <option value="aucune">Aucune flotte</option>
                <option value="compte_propre">Véhicules pour nos propres marchandises</option>
                <option value="compte_autrui">Transporteur (pour compte d&apos;autrui)</option>
              </Select>
            </Field>
            {s.transport_activity ? <SourceTag s={s.transport_activity} /> : <span className="mt-1 block text-[11px] text-ink-muted">Non visible dans les registres : indiquez si vous avez des poids lourds.</span>}
          </div>
          <div>
            <Field label="Votre fonction">
              <Select name="job_function" defaultValue="Direction générale">{JOB_FUNCTIONS.map((f) => <option key={f}>{f}</option>)}</Select>
            </Field>
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-semibold text-navy-900">Installations et substances</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="icpe" defaultChecked={p.icpe} className="mt-1" />
            <span>
              Au moins un site est une installation classée (ICPE)
              <span className="block text-[11px] text-ink-muted">
                {p.icpe_sites.length
                  ? `Trouvé dans Géorisques : ${p.icpe_sites.map((x) => `${x.commune ?? x.siret} (${x.regime.toLowerCase()}${x.seveso ? `, ${x.seveso}` : ""})`).join(" ; ")}.`
                  : s.icpe ? `Aucune installation classée trouvée (${s.icpe.source}) ; les sites non répertoriés ne sont pas vérifiés.` : "Géorisques n'a pas pu être consulté : à renseigner."}
              </span>
            </span>
          </label>
          <p className="mt-4 text-sm">Utilisez-vous des produits chimiques dangereux (étiquetés CLP, fiches de données de sécurité) ?</p>
          <div className="mt-2 flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="hazardous_substances" value="oui" defaultChecked={p.industry === "Chimie et plasturgie"} /> Oui</label>
            <label className="flex items-center gap-2"><input type="radio" name="hazardous_substances" value="non" defaultChecked={p.industry !== "Chimie et plasturgie"} /> Non ou je ne sais pas</label>
          </div>
        </fieldset>

        {(p.egapro || p.bilan_ges) && (
          <p className="rounded-lg bg-positive-50 px-3 py-2 text-xs text-positive-700">
            Déjà publié selon les registres : {[p.egapro && "index égalité femmes-hommes", p.bilan_ges && "bilan des émissions de gaz à effet de serre"].filter(Boolean).join(", ")}.
          </p>
        )}

        <Button className="w-full" type="submit">C&apos;est bien nous : lancer ma veille</Button>
        <p className="text-center text-xs text-ink-muted">Tout reste modifiable dans Paramètres. Ces informations sont mises à jour chaque mois depuis les registres publics.</p>
      </form>
    </AuthShell>
  );
}
