import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { searchCandidates, type CompanyCandidate } from "@/lib/company/auto-profile";
import { allowByIp } from "@/lib/security/rate-limit";
import { isValidSiren } from "@/lib/suppliers/sources";

export const metadata: Metadata = {
  title: "Rapport gratuit : ce qui concerne votre entreprise",
  description: "Entrez le nom ou le SIREN de votre entreprise : textes officiels des 30 derniers jours qui la concernent, prix de ses matières, obligations selon son effectif. Gratuit, sans compte.",
  alternates: { canonical: "/rapport-gratuit" },
};

type Search = Promise<{ q?: string }>;

export default async function FreeReportSearchPage({ searchParams }: { searchParams: Search }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 120);
  const digits = q.replace(/\s/g, "");
  if (/^\d{9}$/.test(digits) && isValidSiren(digits)) redirect(`/rapport-gratuit/${digits}`);
  if (/^\d{14}$/.test(digits) && isValidSiren(digits.slice(0, 9))) redirect(`/rapport-gratuit/${digits.slice(0, 9)}`);

  let results: CompanyCandidate[] = [];
  let error: string | null = null;
  if (q.length >= 2) {
    if (!(await allowByIp("freeReport"))) error = "Trop de recherches depuis votre connexion : réessayez dans une heure.";
    else {
      try {
        results = (await searchCandidates(q)).filter((c) => c.active);
      } catch {
        error = "Le registre des entreprises ne répond pas pour le moment : réessayez dans quelques minutes.";
      }
    }
  }

  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Rapport gratuit" }]} source="rapport-gratuit">
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Ce qui concerne votre entreprise, en 30 secondes</h1>
      <p className="mt-3 max-w-3xl text-lg text-navy-900">
        Entrez le nom ou le SIREN de votre entreprise. ShiftScope retrouve son profil dans les registres publics, puis affiche les textes
        officiels des 30 derniers jours qui la concernent, le prix des matières de son secteur et les obligations liées à son effectif.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-zinc-600">Gratuit, sans compte, sans adresse e-mail. Rien n&apos;est enregistré.</p>

      <form action="/rapport-gratuit" method="get" className="mt-6 flex max-w-2xl flex-col gap-3 sm:flex-row">
        <label htmlFor="q" className="sr-only">Nom ou SIREN de l&apos;entreprise</label>
        <input id="q" name="q" defaultValue={q} required minLength={2} autoComplete="organization" placeholder="Nom de l'entreprise ou SIREN (9 chiffres)"
          className="w-full rounded-full border border-zinc-300 px-5 py-3 text-base text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
        <button type="submit" className="shrink-0 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-500">Voir mon rapport</button>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg bg-vigilance-50 px-4 py-3 text-sm text-vigilance-700">{error}</p>}

      {q.length >= 2 && !error && (
        <section className="mt-8" aria-live="polite">
          <h2 className="text-lg font-semibold text-navy-900">{results.length ? "Choisissez votre entreprise" : `Aucune entreprise en activité trouvée pour « ${q} »`}</h2>
          {!results.length && <p className="mt-1 text-sm text-zinc-600">Essayez avec le SIREN (9 chiffres, sur un Kbis ou une facture) ou une autre orthographe.</p>}
          <ul className="mt-3 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
            {results.map((c) => (
              <li key={c.siren}>
                <Link href={`/rapport-gratuit/${c.siren}`} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-zinc-50">
                  <span className="font-medium text-navy-900">{c.name}</span>
                  <span className="text-sm text-zinc-500">{[c.commune, c.employees ? `${c.employees} salariés` : null, `SIREN ${c.siren}`].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12 grid max-w-4xl gap-6 sm:grid-cols-3">
        <div>
          <h2 className="font-semibold text-navy-900">Les textes qui vous concernent</h2>
          <p className="mt-1 text-sm text-zinc-600">Journal officiel, conventions collectives, BOFiP et Journal officiel de l&apos;UE des 30 derniers jours, triés selon votre activité, votre effectif et votre convention collective.</p>
        </div>
        <div>
          <h2 className="font-semibold text-navy-900">Le prix de vos matières</h2>
          <p className="mt-1 text-sm text-zinc-600">Les indices officiels (INSEE, Commission européenne) des matières courantes de votre secteur, avec leur variation sur 3 et 12 mois.</p>
        </div>
        <div>
          <h2 className="font-semibold text-navy-900">Vos obligations</h2>
          <p className="mt-1 text-sm text-zinc-600">CSE, index égalité, règlement intérieur, installation classée… selon votre effectif et les registres publics, avec l&apos;article de loi.</p>
        </div>
      </section>
      <p className="mt-8 max-w-3xl text-xs text-zinc-500">
        Sources : Annuaire des entreprises (Sirene, DINUM), Géorisques (BRGM), Légifrance, EUR-Lex, BOFiP, INSEE. Le rapport est un premier tri automatique :
        il ne remplace pas l&apos;avis de votre juriste ou de votre expert-comptable.
      </p>
    </PublicShell>
  );
}
