import Link from "next/link";
import { addFromTemplate, createSource } from "@/app/actions/sources";
import { SourceForm } from "@/components/source-form";
import { Badge, Button, Card, Flash, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";

export const metadata = { title: "Nouvelle source" };

type Template = { id: string; name: string; url: string | null; category: string; description: string; available: boolean; verified_at: string | null };

export default async function NewSourcePage({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin();
  const { error, ok } = await readFlash(searchParams);
  const [{ data: templates }, { data: followed }] = await Promise.all([
    supabase.from("source_templates").select("id, name, url, category, description, available, verified_at").order("sort_order").returns<Template[]>(),
    supabase.from("sources").select("id, template_id").not("template_id", "is", null),
  ]);
  const followedBy = new Map((followed ?? []).map((s) => [s.template_id as string, s.id]));
  const available = (templates ?? []).filter((t) => t.available);
  const unavailable = (templates ?? []).filter((t) => !t.available);
  const byCategory = available.reduce<Record<string, Template[]>>((acc, t) => ((acc[t.category] ??= []).push(t), acc), {});

  return (
    <>
      <PageHeader title="Ajouter une source" description="Choisissez une source vérifiée du catalogue, ou surveillez n'importe quelle page publique." />
      <Flash error={error} ok={ok} />

      <section aria-labelledby="catalogue" className="mb-10">
        <h2 id="catalogue" className="mb-1 font-semibold">Catalogue de sources vérifiées</h2>
        <p className="mb-4 text-sm text-zinc-600">
          Chaque page a été testée : collecte autorisée par le site, contenu lisible et stable. Ajout en un clic, vérification quotidienne.
        </p>
        <div className="space-y-6">
          {Object.entries(byCategory).map(([category, list]) => (
            <div key={category}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{category}</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {list.map((t) => {
                  const existing = followedBy.get(t.id);
                  return (
                    <Card key={t.id} className="flex flex-col justify-between gap-3">
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="mt-1 text-sm text-zinc-600">{t.description}</p>
                        {t.url?.startsWith("http") && <p className="mt-1 truncate text-xs text-zinc-400">{t.url}</p>}
                        {t.verified_at && <p className="mt-1 text-xs text-emerald-700">Vérifiée le {formatDate(t.verified_at, false)}</p>}
                      </div>
                      {existing ? (
                        <Link href={`/sources/${existing}`} className="text-sm font-medium text-brand-700">Déjà suivie → voir</Link>
                      ) : (
                        <form action={addFromTemplate.bind(null, t.id)}><Button type="submit" variant="secondary">Ajouter</Button></form>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {unavailable.length > 0 && (
          <details className="mt-6 rounded-lg border border-zinc-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium">Sources non disponibles pour l&apos;instant ({unavailable.length})</summary>
            <p className="mt-2 text-xs text-zinc-500">Ces sites refusent la collecte automatique ou nécessitent un accès officiel (API). ChangeRadar ne contourne pas ces protections.</p>
            <ul className="mt-3 space-y-2 text-sm">
              {unavailable.map((t) => (
                <li key={t.id}><span className="font-medium">{t.name}</span> <Badge>Indisponible</Badge><span className="block text-xs text-zinc-600">{t.description}</span></li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section aria-labelledby="autre">
        <h2 id="autre" className="mb-1 font-semibold">Autre page web</h2>
        <p className="mb-4 text-sm text-zinc-600">La source est créée désactivée : testez-la, puis activez-la.</p>
        <Card className="max-w-3xl"><SourceForm action={createSource} submitLabel="Créer la source" /></Card>
      </section>
    </>
  );
}
