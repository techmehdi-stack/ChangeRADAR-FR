import Link from "next/link";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { MATERIALS, type Material } from "@/lib/prices/catalog";
import { loadAllMaterials, materialSlug, monthLabel, pctLabel } from "@/lib/public-pages";

export const metadata: Metadata = {
  title: "Prix des matières premières : indices officiels et évolution",
  description: "Prix de plus de 70 matières premières (métaux, plastiques, énergie, bois, papier, céréales…) d'après les indices officiels de l'INSEE, de Destatis et de la Commission européenne : dernier relevé et variation sur 3 et 12 mois.",
  alternates: { canonical: "/prix" },
};

const tone = (v: number | null) => (v == null ? "text-zinc-400" : v > 0 ? "text-risk-700" : v < 0 ? "text-positive-700" : "text-zinc-600");

export default async function PricesIndexPage() {
  const views = await loadAllMaterials();
  const byId = new Map(views.map((v) => [v.material.id, v]));
  const groups = [...new Set(MATERIALS.map((m) => m.group))];
  const row = (m: Material) => {
    const v = byId.get(m.id);
    return (
      <tr key={m.id} className="border-b border-zinc-100">
        <td className="py-2 pr-3"><Link href={`/prix/${materialSlug(m)}`} className="text-brand-700 hover:underline">{m.label}</Link></td>
        <td className="hidden py-2 pr-3 text-zinc-500 sm:table-cell">{monthLabel(v?.series?.lastPeriod ?? null)}</td>
        <td className={`py-2 pr-3 text-right tabular-nums ${tone(v?.variation.pct3 ?? null)}`}>{pctLabel(v?.variation.pct3 ?? null)}</td>
        <td className={`py-2 text-right tabular-nums ${tone(v?.variation.pct12 ?? null)}`}>{pctLabel(v?.variation.pct12 ?? null)}</td>
      </tr>
    );
  };
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Prix des matières" }]}>
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Prix des matières premières</h1>
      <p className="mt-3 max-w-3xl text-zinc-600">
        Plus de 70 matières suivies d&apos;après les indices officiels : cours mondiaux et prix de production de l&apos;INSEE, indices allemands
        de Destatis pour les polymères, prix des céréales de la Commission européenne. Mis à jour à chaque publication.
      </p>
      {groups.map((g) => (
        <section key={g} className="mt-8">
          <h2 className="text-lg font-semibold text-navy-900">{g}</h2>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-zinc-500">
                <th className="py-2 font-medium">Matière</th>
                <th className="hidden py-2 font-medium sm:table-cell">Dernier relevé</th>
                <th className="py-2 text-right font-medium">3 mois</th>
                <th className="py-2 text-right font-medium">12 mois</th>
              </tr>
            </thead>
            <tbody>{MATERIALS.filter((m) => m.group === g).map(row)}</tbody>
          </table>
        </section>
      ))}
      <TrialCta title="Suivez seulement les matières que vous achetez" text="Importez vos achats : ChangeRadar reconnaît vos matières, vous alerte au-delà de 10 % de variation sur 3 mois et relie chaque mouvement aux textes officiels (antidumping, sanctions) et à vos fournisseurs." />
      <p className="mt-8 text-xs text-zinc-500">
        Sources : INSEE (Licence Ouverte), Statistisches Bundesamt – Destatis (Datenlizenz Deutschland – Namensnennung 2.0), Commission européenne (CC BY 4.0).
        Un indice donne une tendance, pas le prix négocié avec vos fournisseurs.
      </p>
    </PublicShell>
  );
}
