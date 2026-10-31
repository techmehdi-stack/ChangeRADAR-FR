import Link from "next/link";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { formatDate, EMPLOYEE_RANGES } from "@/lib/labels";
import { allVerified, evaluateObligations, lastVerification, suggestStandards, type Status } from "@/lib/obligations/catalog";

export const metadata = { title: "Obligations et normes" };

const STATUS: Record<Status, { label: string; color: "red" | "amber" | "green" | "gray" }> = {
  concerne: { label: "Vous êtes concerné", color: "red" },
  a_verifier: { label: "À vérifier", color: "amber" },
  deja_fait: { label: "Déjà publié", color: "green" },
  non_concerne: { label: "Non concerné", color: "gray" },
};

export default async function ObligationsPage() {
  const { supabase } = await requireProfile();
  const { data: org } = await supabase.from("organizations").select("name, employee_count, industry, icpe, public_profile").single();
  const pp = (org?.public_profile ?? {}) as { egapro?: boolean; bilan_ges?: boolean; icpe_sites?: Array<{ commune: string | null; regime: string; seveso: string | null }> };
  const facts = { employeeCount: org?.employee_count ?? null, industry: org?.industry ?? null, icpe: !!org?.icpe, icpeSites: pp.icpe_sites ?? [], egapro: !!pp.egapro, bilanGes: !!pp.bilan_ges };
  const obligations = evaluateObligations(facts);
  const active = obligations.filter((o) => o.status !== "non_concerne");
  const notConcerned = obligations.filter((o) => o.status === "non_concerne");
  const standards = suggestStandards(facts);
  const checked = lastVerification();
  const size = EMPLOYEE_RANGES.find((r) => r.value === facts.employeeCount)?.label ?? "effectif non renseigné";

  return (
    <>
      <PageHeader title="Obligations et normes" description={`Repères pour ${org?.name ?? "votre entreprise"} : ${size}${facts.industry ? `, ${facts.industry.toLowerCase()}` : ""}${facts.icpe ? ", installation classée" : ""}.`} />
      <p className="mb-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-ink-muted">
        Liste indicative, établie d&apos;après votre taille, votre secteur et vos installations. Chaque obligation cite son article,
        {checked ? ` relu en vigueur sur Légifrance le ${formatDate(checked, false)}` : " à vérifier sur Légifrance"}{allVerified() ? "" : " (certains articles n'ont pas pu être vérifiés)"}.
        Elle ne remplace pas l&apos;avis d&apos;un juriste ou d&apos;un consultant QHSE et n&apos;est pas exhaustive (accords de branche, réglementations propres à votre activité…).
        {" "}<Link href="/parametres#profil" className="text-brand-600 underline">Corriger mon profil</Link>
      </p>

      <section aria-labelledby="oblig" className="mb-8">
        <h2 id="oblig" className="mb-3 font-semibold text-navy-900">Obligations légales</h2>
        <ul className="grid gap-4 lg:grid-cols-2">
          {active.map((o) => (
            <li key={o.id}>
              <Card className="h-full">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{o.theme}</p>
                    <h3 className="font-semibold text-navy-900">{o.title}</h3>
                  </div>
                  <Badge color={STATUS[o.status].color}>{STATUS[o.status].label}</Badge>
                </div>
                <p className="mt-2 text-sm text-zinc-700">{o.what}</p>
                <p className="mt-2 text-sm text-zinc-700"><span className="font-medium">Pour vous : </span>{o.why}</p>
                <p className="mt-3 text-xs text-ink-muted">
                  Source : {o.source.url ? <a href={o.source.url} target="_blank" rel="noopener noreferrer" className="underline">{o.source.label}</a> : o.source.label}
                  {o.source.verified && o.source.checkedAt ? ` — en vigueur au ${formatDate(o.source.checkedAt, false)}` : " — non vérifié"}
                </p>
              </Card>
            </li>
          ))}
        </ul>
        {notConcerned.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-ink-muted">Non concerné à votre taille ({notConcerned.length})</summary>
            <ul className="mt-2 space-y-1 pl-4 text-ink-muted">
              {notConcerned.map((o) => <li key={o.id}>{o.title} — {o.why}</li>)}
            </ul>
          </details>
        )}
      </section>

      <section aria-labelledby="normes">
        <h2 id="normes" className="mb-1 font-semibold text-navy-900">Normes volontaires utiles</h2>
        <p className="mb-3 text-sm text-ink-muted">Aucune n&apos;est obligatoire. Elles répondent souvent à une demande de vos clients ou simplifient une obligation.</p>
        {standards.length ? (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {standards.map((s) => (
              <li key={s.id}>
                <Card className="h-full">
                  <h3 className="font-semibold text-navy-900">{s.name}</h3>
                  <p className="text-xs text-ink-muted">{s.scope}</p>
                  <p className="mt-2 text-sm text-zinc-700">{s.interest}</p>
                  <p className="mt-2 text-xs text-ink-muted">Pourquoi pour vous : {s.why}</p>
                </Card>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-muted">Renseignez votre secteur dans Paramètres pour voir les normes de votre activité.</p>}
      </section>
    </>
  );
}
