import Link from "next/link";
import { uploadImport } from "@/app/actions/data";
import { Button, Card, Flash, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { DATA_TYPES, isDataType } from "@/lib/internal/schema";

export const metadata = { title: "Importer des données" };

const ORDER_HINT = "Ordre conseillé : sites et fournisseurs, puis articles, puis stocks et achats (qui y font référence).";

export default async function ImportPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const { error, ok, sp, one } = await readFlash(searchParams);
  const selected = isDataType(one(sp.type)) ? one(sp.type) : "fournisseurs";

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-600" href="/donnees">← Intelligence interne</Link></p>
      <PageHeader title="Importer des données" description="Étape 1 sur 3 : choisissez le type et déposez le fichier. Vous associerez ensuite les colonnes et contrôlerez les lignes avant toute écriture." />
      <Flash error={error} ok={ok} />

      <form action={uploadImport} className="space-y-6">
        <Card>
          <h2 className="mb-1 font-semibold text-navy-900">Type de données</h2>
          <p className="mb-4 text-sm text-ink-muted">{ORDER_HINT}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DATA_TYPES.map((t) => (
              <label key={t.id} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="radio" name="type" value={t.id} defaultChecked={t.id === selected} className="mt-1" />
                <span>
                  <span className="block font-medium text-navy-900">{t.label}</span>
                  <span className="mt-1 block text-xs text-ink-muted">{t.description}</span>
                  <a href={`/donnees/export?type=${t.id}&modele=1`} className="mt-2 inline-block text-xs font-medium text-brand-600 underline">Télécharger le modèle Excel</a>
                </span>
              </label>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold text-navy-900">Fichier</h2>
          <p className="mb-4 text-sm text-ink-muted">Excel (.xlsx) ou CSV, 5 Mo et 5 000 lignes maximum. La première ligne doit contenir les intitulés de colonnes.</p>
          <input
            type="file"
            name="file"
            required
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-medium file:text-brand-700"
          />
          <p className="mt-3 text-xs text-ink-muted">Le fichier est conservé dans un espace privé, accessible à votre organisation uniquement, pour la traçabilité de l&apos;import.</p>
        </Card>

        <Button type="submit">Lire le fichier</Button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">
        Vous voulez plutôt décrire vos processus et flux logistiques ? Utilisez l&apos;<Link className="text-brand-600 underline" href="/cartographie/importer">import de cartographie</Link>.
      </p>
    </>
  );
}
