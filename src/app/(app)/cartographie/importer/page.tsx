import Link from "next/link";
import { importExample, importMap } from "@/app/actions/map";
import { Button, Card, Field, Flash, PageHeader, Textarea } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";

export const metadata = { title: "Importer la cartographie" };

const COLS = [
  ["fournisseur", "Raison sociale du fournisseur ou sous-traitant"],
  ["siren", "Facultatif : relie l'élément au suivi fournisseurs"],
  ["famille", "Famille d'achats (ex. : Emballages carton)"],
  ["produit", "Produit ou composant fabriqué"],
  ["processus", "Processus ou opération (ex. : Usinage, Expédition)"],
  ["site", "Site ou usine"],
  ["flux", "Flux logistique (ex. : Transport routier, Maritime)"],
  ["responsable", "Fonction ou personne responsable du processus"],
];

export default async function ImportPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const { error, ok } = await readFlash(searchParams);
  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/cartographie">← Cartographie</Link></p>
      <PageHeader title="Importer votre cartographie" description="Une ligne = une dépendance. Les éléments déjà présents sont fusionnés, rien n'est supprimé." />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form action={importMap} className="space-y-4">
            <Field label="Fichier CSV" hint="Depuis Excel : Fichier → Enregistrer sous → « CSV UTF-8 (délimité par des points-virgules) ». 1 Mo maximum.">
              <input type="file" name="file" accept=".csv,text/csv,text/plain" className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-800" />
            </Field>
            <Field label="… ou collez le tableau ici" hint="Copiez les cellules depuis Excel ou Google Sheets, avec la ligne d'en-têtes.">
              <Textarea name="text" rows={8} placeholder={"fournisseur;famille;processus;site\nCartonnages Martin;Emballages carton;Expédition;Usine de Lyon"} />
            </Field>
            <Button type="submit">Importer</Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-2 font-semibold">Colonnes reconnues</h2>
          <ul className="space-y-1.5 text-sm">
            {COLS.map(([c, d]) => <li key={c}><code className="rounded bg-zinc-100 px-1">{c}</code> <span className="text-zinc-600">— {d}</span></li>)}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Toutes les colonnes sont facultatives, mais il en faut au moins deux pour créer des liens. Les en-têtes sont reconnus sans tenir compte des accents ni des majuscules.</p>
          <a href="/modele-cartographie.csv" download className="mt-4 block text-sm font-medium text-brand-700 underline">Télécharger le modèle (exemple fictif)</a>
          <form action={importExample} className="mt-3">
            <Button variant="secondary" type="submit" className="w-full">Charger directement l&apos;exemple</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
