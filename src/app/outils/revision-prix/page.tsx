import Link from "next/link";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { RevisionCalculator, type CalculatorSeries } from "@/components/revision-calculator";
import { isEc } from "@/lib/prices/catalog";
import { loadAllMaterials, materialSlug } from "@/lib/public-pages";

export const revalidate = 21600;

export const metadata: Metadata = {
  title: "Calcul de révision de prix : calculateur gratuit sur les indices INSEE",
  description: "Calculez un prix révisé avec la formule P = P0 × (a + b × I / I0) sur plus de 70 indices officiels (acier, PVC, cuivre, papier, énergie…). Gratuit, sans compte.",
  alternates: { canonical: "/outils/revision-prix" },
};

type Search = Promise<{ indice?: string }>;

export default async function RevisionToolPage({ searchParams }: { searchParams: Search }) {
  const { indice } = await searchParams;
  const views = await loadAllMaterials();
  const series: CalculatorSeries[] = views
    .filter((v) => v.points.length >= 2)
    .map((v) => ({
      id: v.material.id, slug: materialSlug(v.material), label: v.material.label, group: v.material.group,
      unit: v.series?.unit ?? null, weekly: isEc(v.material.idbank),
      // Trois ans au plus : de quoi couvrir la durée d'un contrat d'achat courant.
      points: v.points.slice(isEc(v.material.idbank) ? -160 : -36),
    }));

  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Calcul de révision de prix" }]} source="outil-revision-prix">
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Calcul de révision de prix sur un indice officiel</h1>
      <p className="mt-3 max-w-3xl text-lg text-navy-900">
        Le prix révisé est égal au prix de départ multiplié par la partie fixe plus la partie indexée, elle-même multipliée par l&apos;évolution de
        l&apos;indice : P = P0 × (a + b × I / I0). Choisissez l&apos;indice et les deux dates : le calculateur reprend les valeurs officielles et donne le
        prix révisé.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-zinc-600">
        {series.length} indices disponibles (INSEE, Destatis, Commission européenne), mis à jour chaque mois. Gratuit, sans compte.
        Pour rédiger la clause et choisir l&apos;indice, lisez le <Link href="/guides/formule-revision-prix-indice-insee" className="text-brand-700 hover:underline">guide de la formule de révision des prix</Link>.
      </p>

      <RevisionCalculator series={series} initial={indice} />

      <h2 className="mt-12 text-xl font-semibold text-navy-900">Comment lire le résultat ?</h2>
      <div className="mt-3 max-w-3xl space-y-3 text-zinc-700">
        <p>
          <strong>La partie fixe (a)</strong> représente ce qui ne dépend pas de la matière : main-d&apos;œuvre, frais, marge. Plus elle est grande, moins le prix
          suit l&apos;indice. La partie indexée vaut b = 1 − a.
        </p>
        <p>
          <strong>Exemple :</strong> des tôles achetées 1 000 € la tonne, 15 % de partie fixe, indice des produits sidérurgiques passé de 96,4 à 107,9 :
          P = 1 000 × (0,15 + 0,85 × 107,9 / 96,4) = 1 101,40 € la tonne, soit +10,1 %, contre +11,9 % pour l&apos;indice.
        </p>
        <p>
          <strong>Indice révisé ou changement de base :</strong> l&apos;INSEE peut réviser les dernières valeurs publiées et change de base tous les cinq ans
          environ. Vérifiez la valeur sur la page de la série et prévoyez une série de remplacement dans le contrat.
        </p>
      </div>

      <TrialCta title="Soyez prévenu avant la prochaine révision" text="ShiftScope suit chaque mois les indices de vos contrats, vous alerte au-delà de 10 % de variation sur 3 mois et relie chaque hausse aux textes officiels et à l'actualité de vos fournisseurs." />

      <p className="mt-8 text-xs text-zinc-500">
        Sources : INSEE (indices de prix de production et cours des matières premières importées, Licence Ouverte), Destatis, Commission européenne.
        Le choix de l&apos;indice et de la formule appartient aux parties au contrat : ce calcul ne remplace pas la lecture de votre clause.
      </p>
    </PublicShell>
  );
}
