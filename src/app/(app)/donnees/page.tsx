import Link from "next/link";
import { startMonitoring } from "@/app/actions/suppliers";
import { Badge, Button, ButtonLink, Card, EmptyState, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { COLUMNS, TABS, display, fetchTable, isTab, type Column, type Row, type Tab } from "@/lib/internal/tables";
import { VIGILANCE } from "@/lib/labels";

export const metadata = { title: "Intelligence interne" };

function cellClass(col: Column, v: Row[string]) {
  if (col.format === "money" || col.format === "number") return "text-right tabular-nums";
  if (col.key === "state" && v !== "Normal") return "text-risk-700 font-medium";
  return "";
}

const BADGE: Record<string, "red" | "amber" | "green" | "gray" | "blue"> = {
  strategique: "red", important: "amber", standard: "gray", haute: "red", moyenne: "amber", faible: "green",
  done: "green", preview: "blue", mapping: "amber", cancelled: "gray", failed: "red",
};

export default async function DataPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const tab: Tab = isTab(one(sp.onglet)) ? (one(sp.onglet) as Tab) : "fournisseurs";
  const q = { q: one(sp.q) ?? "", sort: one(sp.tri), dir: one(sp.ordre) === "desc" ? ("desc" as const) : one(sp.ordre) === "asc" ? ("asc" as const) : undefined, criticality: one(sp.criticite), page: Number(one(sp.page)) || 1 };

  let result: Awaited<ReturnType<typeof fetchTable>> = { rows: [], total: 0, page: 1, pages: 1 };
  let loadError: string | null = null;
  try {
    result = await fetchTable(supabase, tab, q);
  } catch (e) {
    loadError = (e as Error).message;
  }
  const counts = await Promise.all(
    (["suppliers", "products", "stock_records", "purchases", "industrial_sites", "imports"] as const).map((t) => supabase.from(t).select("id", { count: "exact", head: true })),
  );
  const columns = COLUMNS[tab];
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { onglet: tab, q: q.q, tri: q.sort, ordre: q.dir, criticite: q.criticality, page: q.page, ...patch };
    Object.entries(merged).forEach(([k, v]) => v !== undefined && v !== "" && v !== null && p.set(k, String(v)));
    return `/donnees?${p}`;
  };
  const exportQs = new URLSearchParams(Object.entries({ type: tab, q: q.q, tri: q.sort ?? "", ordre: q.dir ?? "", criticite: q.criticality ?? "" }).filter(([, v]) => v) as [string, string][]);

  return (
    <>
      <PageHeader
        title="Intelligence interne"
        description="Vos fournisseurs, articles, stocks, achats et sites : le contexte auquel ChangeRadar rapporte chaque événement externe."
        actions={isAdmin && <ButtonLink href={`/donnees/importer?type=${tab === "imports" ? "fournisseurs" : tab}`}>Importer un fichier</ButtonLink>}
      />
      <Flash error={error ?? loadError ?? undefined} ok={ok} />

      <nav aria-label="Onglets des données internes" className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t, i) => (
          <Link
            key={t.id}
            href={`/donnees?onglet=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm ${t.id === tab ? "border-brand-600 font-medium text-brand-700" : "border-transparent text-ink-muted hover:text-navy-900"}`}
          >
            {t.label} <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-xs text-ink-muted">{counts[i].count ?? 0}</span>
          </Link>
        ))}
      </nav>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form method="get" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="onglet" value={tab} />
          <div className="w-64"><Input name="q" defaultValue={q.q} placeholder="Rechercher…" aria-label="Rechercher" /></div>
          {(tab === "fournisseurs" || tab === "articles") && (
            <Select name="criticite" defaultValue={q.criticality ?? ""} aria-label="Filtrer par criticité">
              <option value="">Toutes criticités</option><option value="haute">Haute</option><option value="moyenne">Moyenne</option><option value="faible">Faible</option>
            </Select>
          )}
          <Button variant="secondary" type="submit">Filtrer</Button>
          {(q.q || q.criticality) && <Link href={`/donnees?onglet=${tab}`} className="text-sm text-ink-muted underline">Réinitialiser</Link>}
        </form>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink-muted">{result.total} résultat{result.total > 1 ? "s" : ""}</span>
          <a href={`/donnees/export?${exportQs}&format=xlsx`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">Exporter Excel</a>
          <a href={`/donnees/export?${exportQs}&format=csv`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">CSV</a>
        </div>
      </div>

      {result.rows.length ? (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                {columns.map((c) => {
                  const active = q.sort === c.sort;
                  const nextDir = active && q.dir !== "desc" ? "desc" : "asc";
                  return (
                    <th key={c.key} className={`px-3 py-2.5 font-medium ${c.format === "money" || c.format === "number" ? "text-right" : ""}`}>
                      {c.sort ? <Link href={qs({ tri: c.sort, ordre: nextDir, page: 1 })} className="hover:text-navy-900">{c.label}{active ? (q.dir === "desc" ? " ↓" : " ↑") : ""}</Link> : c.label}
                    </th>
                  );
                })}
                {tab === "fournisseurs" && <th className="px-3 py-2.5 font-medium">Surveillance</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.rows.map((r) => (
                <tr key={String(r.id)} className="hover:bg-slate-50">
                  {columns.map((c) => (
                    <td key={c.key} className={`px-3 py-2 ${cellClass(c, r[c.key])}`}>
                      {tab === "imports" && c.key === "file_name" ? (
                        <Link href={`/donnees/imports/${r.id}`} className="font-medium text-brand-600 hover:underline">{display(c, r[c.key])}</Link>
                      ) : c.format === "badge" || c.format === "criticality" ? (
                        r[c.key] ? <Badge color={BADGE[String(r[c.key])] ?? "gray"}>{display(c, r[c.key])}</Badge> : "—"
                      ) : (
                        display(c, r[c.key]) || "—"
                      )}
                    </td>
                  ))}
                  {tab === "fournisseurs" && (
                    <td className="px-3 py-2">
                      {r.monitored ? (
                        <Link href={`/fournisseurs/${r.id}`}><Badge color={VIGILANCE[r.vigilance as keyof typeof VIGILANCE]?.color ?? "gray"}>{VIGILANCE[r.vigilance as keyof typeof VIGILANCE]?.label ?? "Surveillé"}</Badge></Link>
                      ) : r.siren && isAdmin ? (
                        <form action={startMonitoring.bind(null, String(r.id))}><button type="submit" className="text-xs font-medium text-brand-600 hover:underline">Surveiller</button></form>
                      ) : (
                        <span className="text-xs text-ink-muted">{r.siren ? "Non surveillé" : "SIREN requis"}</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <EmptyState title={q.q || q.criticality ? "Aucun résultat pour ces critères" : "Aucune donnée pour le moment"}>
          {isAdmin && tab !== "imports" && <Link className="text-brand-600 underline" href={`/donnees/importer?type=${tab}`}>Importer un fichier</Link>}
        </EmptyState>
      )}

      {result.pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          {result.page > 1 ? <Link className="text-brand-600" href={qs({ page: result.page - 1 })}>← Précédent</Link> : <span />}
          <span className="text-ink-muted">Page {result.page} / {result.pages}</span>
          {result.page < result.pages ? <Link className="text-brand-600" href={qs({ page: result.page + 1 })}>Suivant →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
