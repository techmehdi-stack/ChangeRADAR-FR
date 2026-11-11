import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { SOURCES, type CommercialUse, type Retention } from "@/lib/sources/registry";

export const metadata: Metadata = { title: "Sources des données", description: "Origine, licence et conditions de réutilisation des données utilisées par ShiftScope.", alternates: { canonical: "/sources-donnees" } };

const USE: Record<CommercialUse, string> = {
  autorise: "Réutilisation commerciale autorisée",
  offre_payante: "Utilisée dans le cadre d'une offre payante",
  accord_requis: "Utilisée seulement avec l'accord écrit de l'éditeur",
  interdit: "Non utilisée",
};
const KEEP: Record<Retention, string> = {
  donnees: "Données publiées",
  titre_lien: "Titre, date et lien seulement (jamais le contenu)",
  bibliographique: "Données bibliographiques (titre, déposants, numéro, date)",
};

export default function DataSourcesPage() {
  const domains = [...new Set(SOURCES.map((s) => s.domain))];
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="ShiftScope, accueil"><Logo /></Link>
          <Link href="/" className="text-sm text-brand-700">← Accueil</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Sources des données</h1>
        <p className="mt-3 max-w-3xl text-zinc-600">
          ShiftScope n&apos;utilise que des sources dont la réutilisation dans un service professionnel est permise : données publiques
          sous licence ouverte, services souscrits sous licence commerciale, ou éditeurs ayant donné leur accord. Pour la presse,
          seuls le titre, la date et le lien sont conservés : l&apos;article se lit chez l&apos;éditeur. ShiftScope n&apos;est affilié à aucun de ces organismes.
        </p>
        {domains.map((d) => (
          <section key={d} className="mt-10">
            <h2 className="text-lg font-semibold capitalize text-navy-900">{d}</h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                  <tr><th className="px-4 py-2 font-medium">Source</th><th className="px-4 py-2 font-medium">Licence</th><th className="px-4 py-2 font-medium">Ce qui est conservé</th><th className="px-4 py-2 font-medium">Mention</th></tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {SOURCES.filter((s) => s.domain === d).map((s) => (
                    <tr key={s.id} className="align-top">
                      <td className="px-4 py-3 font-medium text-navy-900">{s.name}<span className="block text-xs font-normal text-zinc-500">{USE[s.commercialUse]}</span></td>
                      <td className="px-4 py-3 text-zinc-700">{s.licenceUrl ? <a href={s.licenceUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-zinc-300 hover:text-brand-700">{s.licence}</a> : s.licence}<span className="block text-xs text-zinc-500">Vérifiée le {new Date(s.verifiedOn).toLocaleDateString("fr-FR")}</span></td>
                      <td className="px-4 py-3 text-zinc-700">{KEEP[s.retention]}</td>
                      <td className="px-4 py-3 text-zinc-700">{s.attribution}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        <p className="mt-10 text-xs text-zinc-500">Les noms des sources appartiennent à leurs éditeurs. Cette page décrit les conditions telles que lues aux dates indiquées ; elle ne constitue pas un avis juridique.</p>
      </main>
    </div>
  );
}
