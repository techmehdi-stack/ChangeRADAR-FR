import Link from "next/link";
import { Badge, Button, ButtonLink, EmptyState, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { ALERT_STATUS, CATEGORIES, SEVERITY, formatDate, type AlertStatus } from "@/lib/labels";

export const metadata = { title: "Alertes" };

const PAGE_SIZE = 25;

export default async function AlertsPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase } = await requireProfile();

  const f = {
    q: one(sp.q)?.trim() ?? "",
    statut: one(sp.statut) ?? "",
    source: one(sp.source) ?? "",
    categorie: one(sp.categorie) ?? "",
    du: one(sp.du) ?? "",
    au: one(sp.au) ?? "",
    tri: one(sp.tri) === "ancien" ? "ancien" : "recent",
    page: Math.max(1, Number(one(sp.page)) || 1),
  };

  const { data: sources } = await supabase.from("sources").select("id, name, category").order("name");

  let query = supabase
    .from("alerts")
    .select("id, title, status, severity_label, created_at, source_id, sources!inner(name, category)", { count: "exact" });
  if (f.q) query = query.ilike("title", `%${f.q.replace(/[%_]/g, "")}%`);
  if (f.statut === "a_traiter") query = query.in("status", ["nouveau", "a_examiner"]);
  else if (f.statut in ALERT_STATUS) query = query.eq("status", f.statut);
  if (f.source) query = query.eq("source_id", f.source);
  if (f.categorie) query = query.eq("sources.category", f.categorie);
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.du)) query = query.gte("created_at", `${f.du}T00:00:00Z`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.au)) query = query.lte("created_at", `${f.au}T23:59:59Z`);
  const from = (f.page - 1) * PAGE_SIZE;
  const { data: alerts, count } = await query
    .order("created_at", { ascending: f.tri === "ancien" })
    .range(from, from + PAGE_SIZE - 1);

  const pageHref = (p: number) => {
    const params = new URLSearchParams(Object.entries({ ...f, page: String(p) }).filter(([, v]) => v !== "") as [string, string][]);
    return `/alertes?${params}`;
  };
  const total = count ?? 0;

  return (
    <>
      <Flash error={error} ok={ok} />
      <PageHeader title="Alertes" description={`${total} alerte${total > 1 ? "s" : ""}`} />

      <form className="mb-6 grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" method="get">
        <Field label="Recherche"><Input name="q" defaultValue={f.q} placeholder="Titre…" /></Field>
        <Field label="Statut">
          <Select name="statut" defaultValue={f.statut}>
            <option value="">Tous</option>
            <option value="a_traiter">À traiter (nouveau + à examiner)</option>
            {Object.entries(ALERT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <Field label="Source">
          <Select name="source" defaultValue={f.source}>
            <option value="">Toutes</option>
            {sources?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Catégorie">
          <Select name="categorie" defaultValue={f.categorie}>
            <option value="">Toutes</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Du"><Input type="date" name="du" defaultValue={f.du} /></Field>
        <Field label="Au"><Input type="date" name="au" defaultValue={f.au} /></Field>
        <Field label="Tri">
          <Select name="tri" defaultValue={f.tri}>
            <option value="recent">Plus récentes d&apos;abord</option>
            <option value="ancien">Plus anciennes d&apos;abord</option>
          </Select>
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit">Filtrer</Button>
          <ButtonLink variant="ghost" href="/alertes">Réinitialiser</ButtonLink>
        </div>
      </form>

      {alerts?.length ? (
        <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white">
          {alerts.map((a) => {
            const src = a.sources as unknown as { name: string; category: string };
            const st = ALERT_STATUS[a.status as AlertStatus];
            const sev = SEVERITY[a.severity_label as keyof typeof SEVERITY];
            return (
              <li key={a.id}>
                <Link href={`/alertes/${a.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    <span className="font-medium">{a.title}</span>
                    <span className="block text-xs text-zinc-500">{src.name} · {src.category} · {formatDate(a.created_at)}</span>
                  </span>
                  <span className="flex gap-2"><Badge color={sev.color}>{sev.label}</Badge><Badge color={st.color}>{st.label}</Badge></span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Aucune alerte ne correspond à ces critères" />
      )}

      {total > PAGE_SIZE && (
        <nav className="mt-4 flex justify-between text-sm" aria-label="Pagination">
          {f.page > 1 ? <Link className="text-brand-700" href={pageHref(f.page - 1)}>← Précédent</Link> : <span />}
          <span>Page {f.page} / {Math.ceil(total / PAGE_SIZE)}</span>
          {from + PAGE_SIZE < total ? <Link className="text-brand-700" href={pageHref(f.page + 1)}>Suivant →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
