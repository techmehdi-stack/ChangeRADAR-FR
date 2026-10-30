import Link from "next/link";
import { Badge, ButtonLink, EmptyState, Flash, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { FREQUENCY, RUN_RESULT, SOURCE_STATUS, formatDate } from "@/lib/labels";

export const metadata = { title: "Sources" };

export default async function SourcesPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const { data: sources } = await supabase.from("sources").select("*").order("created_at", { ascending: false });

  return (
    <>
      <Flash error={error} ok={ok} />
      <PageHeader
        title="Sources suivies"
        description="Pages et documents surveillés pour votre organisation."
        actions={profile.role === "admin" && <ButtonLink href="/sources/nouvelle">Ajouter une source</ButtonLink>}
      />
      {sources?.length ? (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Nom</th>
                <th className="px-4 py-3 font-medium">Catégorie</th>
                <th className="px-4 py-3 font-medium">Fréquence</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Dernière vérification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {sources.map((s) => {
                const st = SOURCE_STATUS[s.status as keyof typeof SOURCE_STATUS];
                const res = s.last_result ? RUN_RESULT[s.last_result] : null;
                return (
                  <tr key={s.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link href={`/sources/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link>
                      <p className="max-w-xs truncate text-xs text-zinc-500">{s.url ?? s.external_id}</p>
                    </td>
                    <td className="px-4 py-3">{s.category}</td>
                    <td className="px-4 py-3">{FREQUENCY[s.frequency as keyof typeof FREQUENCY]}</td>
                    <td className="px-4 py-3"><Badge color={st.color}>{st.label}</Badge></td>
                    <td className="px-4 py-3">
                      {formatDate(s.last_checked_at)}
                      {res && <span className="block text-xs text-zinc-500">{res.label}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Aucune source pour le moment">
          Commencez par la source de démonstration pour tester le parcours complet.
        </EmptyState>
      )}
    </>
  );
}
