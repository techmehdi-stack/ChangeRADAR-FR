import Link from "next/link";
import { Badge, ButtonLink, EmptyState, Flash, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { CRITICALITY, EFFECTIF, VIGILANCE, formatDate, formatEuros } from "@/lib/labels";
import { latestAccounts } from "@/lib/suppliers/signals";
import type { CompanySnapshot } from "@/lib/suppliers/types";

export const metadata = { title: "Fournisseurs" };

const ORDER = { alerte: 0, surveiller: 1, aucun: 2 } as const;

export default async function SuppliersPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const filter = one(sp.vigilance) ?? "";

  const [{ data: suppliers }, { data: pending }] = await Promise.all([
    supabase.from("suppliers").select("id, siren, name, category, criticality, status, vigilance, last_checked_at, last_error, snapshot").eq("monitored", true),
    supabase.from("supplier_events").select("supplier_id").in("status", ["nouveau", "a_examiner"]),
  ]);
  const pendingBy = new Map<string, number>();
  pending?.forEach((e) => pendingBy.set(e.supplier_id, (pendingBy.get(e.supplier_id) ?? 0) + 1));

  const list = (suppliers ?? [])
    .filter((s) => !filter || s.vigilance === filter)
    .sort((a, b) => ORDER[a.vigilance as keyof typeof ORDER] - ORDER[b.vigilance as keyof typeof ORDER] || a.name.localeCompare(b.name, "fr"));
  const counts = { alerte: 0, surveiller: 0, aucun: 0 };
  suppliers?.forEach((s) => (counts[s.vigilance as keyof typeof counts] += 1));

  return (
    <>
      <Flash error={error} ok={ok} />
      <PageHeader
        title="Suivi fournisseurs"
        description="Situation légale et financière de vos fournisseurs et sous-traitants, d'après les données publiques (Sirene, BODACC)."
        actions={profile.role === "admin" && <ButtonLink href="/fournisseurs/nouveau">Ajouter un fournisseur</ButtonLink>}
      />

      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        {[
          ["", `Tous (${suppliers?.length ?? 0})`],
          ["alerte", `Alerte (${counts.alerte})`],
          ["surveiller", `À surveiller (${counts.surveiller})`],
          ["aucun", `Aucun signal (${counts.aucun})`],
        ].map(([v, label]) => (
          <Link
            key={v}
            href={v ? `/fournisseurs?vigilance=${v}` : "/fournisseurs"}
            className={`rounded-full border px-3 py-1 ${filter === v ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {list.length ? (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Fournisseur</th>
                <th className="px-4 py-3 font-medium">Criticité</th>
                <th className="px-4 py-3 font-medium">Vigilance</th>
                <th className="px-4 py-3 text-right font-medium">Chiffre d&apos;affaires</th>
                <th className="px-4 py-3 text-right font-medium">Résultat net</th>
                <th className="px-4 py-3 font-medium">Effectif</th>
                <th className="px-4 py-3 font-medium">À examiner</th>
                <th className="px-4 py-3 font-medium">Dernière vérification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.map((s) => {
                const v = VIGILANCE[s.vigilance as keyof typeof VIGILANCE];
                const snap = s.snapshot as CompanySnapshot | null;
                const acc = latestAccounts(snap?.finances);
                return (
                  <tr key={s.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link href={`/fournisseurs/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link>
                      <p className="text-xs text-zinc-500">SIREN {s.siren}{snap?.siege.commune ? ` · ${snap.siege.commune}` : ""} · {s.category}</p>
                    </td>
                    <td className="px-4 py-3">{CRITICALITY[s.criticality as keyof typeof CRITICALITY]}</td>
                    <td className="px-4 py-3"><Badge color={v.color}>{v.label}</Badge></td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {acc?.ca != null ? formatEuros(acc.ca) : <span className="text-zinc-400">Non publié</span>}
                      {acc && <span className="block text-xs text-zinc-500">{acc.year}{acc.caChange != null ? <span className={acc.caChange < 0 ? " text-red-700" : " text-emerald-700"}>{` · ${acc.caChange > 0 ? "+" : ""}${Math.round(acc.caChange * 100)} %`}</span> : ""}</span>}
                    </td>
                    <td className={`px-4 py-3 text-right tabular-nums ${acc?.resultat_net != null && acc.resultat_net < 0 ? "font-medium text-red-700" : ""}`}>{acc?.resultat_net != null ? formatEuros(acc.resultat_net) : <span className="text-zinc-400">—</span>}</td>
                    <td className="px-4 py-3">{snap?.tranche_effectif ? (EFFECTIF[snap.tranche_effectif] ?? snap.tranche_effectif) : "—"}</td>
                    <td className="px-4 py-3">{pendingBy.get(s.id) ?? 0}</td>
                    <td className="px-4 py-3">
                      {formatDate(s.last_checked_at)}
                      {s.status === "error" && <span className="block text-xs text-red-700">Erreur : {s.last_error}</span>}
                      {s.status === "inactive" && <span className="block text-xs text-zinc-500">Suivi suspendu</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title={suppliers?.length ? "Aucun fournisseur dans cette catégorie" : "Aucun fournisseur suivi"}>
          Ajoutez vos fournisseurs par leur nom ou leur numéro SIREN.
        </EmptyState>
      )}

      <p className="mt-6 text-xs text-zinc-500">
        Le niveau de vigilance est indicatif et fondé uniquement sur des faits publics (procédures collectives, cessation, dépôt des comptes,
        résultats publiés). Ce n&apos;est pas une note de solvabilité. Les entreprises étrangères ne sont pas couvertes. Comptes : derniers
        comptes publiés (Annuaire des entreprises, INPI) ; « Non publié » quand l&apos;entreprise ne les a pas déposés ou les a déclarés confidentiels.
      </p>
    </>
  );
}
