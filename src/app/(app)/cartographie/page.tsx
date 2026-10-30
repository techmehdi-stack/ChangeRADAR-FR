import Link from "next/link";
import { addNode, importExample } from "@/app/actions/map";
import { DependencyGraph } from "@/components/dependency-graph";
import { Badge, Button, ButtonLink, Card, EmptyState, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { NODE_TYPES, type MapLink, type MapNode } from "@/lib/impact/types";
import { THEME_BY_ID } from "@/lib/impact/themes";
import { fold } from "@/lib/impact/text";

export const metadata = { title: "Cartographie" };

export default async function MapPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const q = (one(sp.q) ?? "").trim().slice(0, 80);

  const [{ data: nodes }, { data: links }] = await Promise.all([
    supabase.from("dependency_nodes").select("id, type, name, keywords, themes, owner, supplier_id").order("name").limit(5000),
    supabase.from("dependency_links").select("from_node, to_node, relation").limit(20000),
  ]);
  const all = (nodes ?? []) as Array<MapNode & { supplier_id: string | null }>;
  const degree = new Map<string, number>();
  (links ?? []).forEach((l) => {
    degree.set(l.from_node, (degree.get(l.from_node) ?? 0) + 1);
    degree.set(l.to_node, (degree.get(l.to_node) ?? 0) + 1);
  });
  const filtered = q ? all.filter((n) => fold(n.name).includes(fold(q).trim())) : all;

  return (
    <>
      <PageHeader
        title="Cartographie des dépendances"
        description="Le jumeau numérique de votre chaîne d'approvisionnement : fournisseurs, familles d'achats, produits, processus, sites et flux. Il sert à indiquer où regarder quand un texte change."
        actions={isAdmin && <ButtonLink href="/cartographie/importer">Importer un fichier</ButtonLink>}
      />
      <Flash error={error} ok={ok} />

      {all.length === 0 ? (
        <EmptyState title="Votre cartographie est vide">
          <p>Importez un tableau (Excel/CSV) de vos fournisseurs, familles d&apos;achats, produits, processus et sites.</p>
          {isAdmin && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <ButtonLink href="/cartographie/importer">Importer mon fichier</ButtonLink>
              <form action={importExample}><Button variant="secondary" type="submit">Charger un exemple</Button></form>
            </div>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {NODE_TYPES.map((t) => (
              <Card key={t.id} className="p-4">
                <p className="text-xs text-zinc-500">{t.plural}</p>
                <p className="text-2xl font-semibold">{all.filter((n) => n.type === t.id).length}</p>
              </Card>
            ))}
          </div>

          <DependencyGraph nodes={all} links={(links ?? []) as MapLink[]} />
          <p className="mt-2 text-xs text-zinc-500">Cliquez sur un élément pour le modifier, préciser ses mots-clés ou ses liens. Survolez un trait pour voir la relation.</p>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <form method="get" className="mb-3 flex gap-2">
                <Input name="q" defaultValue={q} placeholder="Rechercher un élément…" aria-label="Rechercher un élément" />
                <Button variant="secondary" type="submit">Rechercher</Button>
              </form>
              <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                    <tr><th className="px-4 py-2 font-medium">Élément</th><th className="px-4 py-2 font-medium">Type</th><th className="px-4 py-2 font-medium">Thèmes</th><th className="px-4 py-2 font-medium">Liens</th></tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filtered.slice(0, 300).map((n) => (
                      <tr key={n.id} className="hover:bg-zinc-50">
                        <td className="px-4 py-2">
                          <Link href={`/cartographie/${n.id}`} className="font-medium text-brand-700 hover:underline">{n.name}</Link>
                          {n.owner && <span className="block text-xs text-zinc-500">{n.owner}</span>}
                        </td>
                        <td className="px-4 py-2">{NODE_TYPES.find((t) => t.id === n.type)?.label}</td>
                        <td className="px-4 py-2"><span className="flex flex-wrap gap-1">{n.themes.map((t) => <Badge key={t}>{THEME_BY_ID[t]?.label ?? t}</Badge>)}</span></td>
                        <td className="px-4 py-2">{degree.get(n.id) ?? 0}{(degree.get(n.id) ?? 0) === 0 && <span className="ml-2 text-xs text-amber-700">isolé</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filtered.length > 300 && <p className="mt-2 text-xs text-zinc-500">300 premiers résultats affichés : affinez la recherche.</p>}
            </div>

            {isAdmin && (
              <Card>
                <h2 className="mb-3 font-semibold">Ajouter un élément</h2>
                <form action={addNode} className="space-y-3">
                  <Field label="Type">
                    <Select name="type" defaultValue="famille">{NODE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
                  </Field>
                  <Field label="Nom"><Input name="name" required maxLength={200} placeholder="Ex. : Emballages carton" /></Field>
                  <Field label="Responsable ou fonction" hint="Facultatif"><Input name="owner" maxLength={120} placeholder="Ex. : Acheteur emballages" /></Field>
                  <Field label="Mots-clés" hint="Séparés par des virgules : termes susceptibles d'apparaître dans un texte officiel.">
                    <Input name="keywords" maxLength={1000} placeholder="Ex. : carton ondulé, palette, PPWR" />
                  </Field>
                  <Button type="submit" className="w-full">Ajouter</Button>
                </form>
                <p className="mt-3 text-xs text-zinc-500">Les thèmes sont déduits automatiquement du nom et des mots-clés ; vous pourrez les ajuster sur la fiche de l&apos;élément.</p>
              </Card>
            )}
          </div>
        </>
      )}
    </>
  );
}
