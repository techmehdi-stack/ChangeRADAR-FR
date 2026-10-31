import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Card } from "@/components/ui";
import { IconCheck } from "@/components/landing/icons";

type Step = { done: boolean; label: string; hint: string; href: string };

/**
 * « Premiers pas » : présentation guidée du tableau de bord (CDC V1.0, onboarding).
 * Chaque étape est cochée d'après les données réelles de l'organisation ; le bloc disparaît
 * quand tout est fait.
 */
export async function GettingStarted({ supabase }: { supabase: SupabaseClient }) {
  const head = { count: "exact" as const, head: true };
  const [org, sources, runs, nodes, suppliers, members, invites] = await Promise.all([
    supabase.from("organizations").select("industry, employee_count, idcc, tax_regime, icpe, hazardous_substances, transport_activity").single(),
    supabase.from("sources").select("id", head),
    supabase.from("check_runs").select("id", head),
    supabase.from("dependency_nodes").select("id", head),
    supabase.from("suppliers").select("id", head),
    supabase.from("profiles").select("id", head),
    supabase.from("invitations").select("id", head),
  ]);
  const steps: Step[] = [
    { done: !!org.data?.industry && !!org.data?.employee_count, label: "Compléter le profil de l'entreprise", hint: "Secteur et taille affinent l'analyse.", href: "/parametres" },
    {
      done: !!org.data?.idcc || !!org.data?.tax_regime || !!org.data?.icpe || !!org.data?.hazardous_substances || (org.data?.transport_activity ?? "aucune") !== "aucune",
      label: "Renseigner votre profil de veille", hint: "Thèmes, convention collective, ICPE, transport : seuls les textes qui vous concernent ressortent.", href: "/parametres#profil",
    },
    { done: (sources.count ?? 0) > 0, label: "Choisir des sources à surveiller", hint: "Catalogue vérifié ou page web publique.", href: "/sources/nouvelle" },
    { done: (runs.count ?? 0) > 0, label: "Lancer une première vérification", hint: "Enregistre la version de référence.", href: "/sources" },
    { done: (nodes.count ?? 0) > 0, label: "Importer vos données internes", hint: "Fournisseurs, familles d'achats, produits, sites.", href: "/cartographie/importer" },
    { done: (suppliers.count ?? 0) > 0, label: "Suivre un fournisseur", hint: "Procédures collectives, comptes, cessation.", href: "/fournisseurs/nouveau" },
    { done: (members.count ?? 0) > 1 || (invites.count ?? 0) > 0, label: "Inviter un collègue", hint: "Partagez l'analyse et les actions.", href: "/parametres" },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-navy-900">Premiers pas</h2>
          <p className="text-sm text-ink-muted">{done} étape{done > 1 ? "s" : ""} sur {steps.length} — votre tableau de bord se remplit au fur et à mesure.</p>
        </div>
        <div className="h-2 w-40 rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Progression des premiers pas">
          <div className="h-2 rounded-full bg-brand-600" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${s.done ? "border-positive-100 bg-positive-50/50" : "border-slate-200 hover:border-brand-300"}`}>
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-positive-500 text-white" : "border border-slate-300"}`}>
                {s.done && <IconCheck width={12} height={12} strokeWidth={3} />}
              </span>
              <span>
                <span className={`block font-medium ${s.done ? "text-ink-muted line-through" : "text-navy-900"}`}>{s.label}</span>
                <span className="block text-xs text-ink-muted">{s.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}
