import Link from "next/link";
import { createAction } from "@/app/actions/action-center";
import { ActionList, ACTION_SELECT, type ActionRow } from "@/components/action-list";
import { Button, Card, EmptyState, Field, Flash, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { OPEN_STATUSES, PRIORITY, isOverdue } from "@/lib/impact/labels";

export const metadata = { title: "Centre d'actions" };

const VIEWS: Array<[string, string]> = [["ouvertes", "Ouvertes"], ["retard", "En retard"], ["miennes", "Mes actions"], ["attente", "En attente"], ["terminees", "Terminées"], ["toutes", "Toutes"]];

export default async function ActionsPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, user } = await requireProfile();
  const view = one(sp.vue) ?? "ouvertes";
  const prio = one(sp.priorite) ?? "";
  const source = one(sp.source) ?? "";

  let query = supabase.from("action_plans").select(ACTION_SELECT).order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(300);
  if (view === "ouvertes" || view === "retard") query = query.in("status", OPEN_STATUSES);
  if (view === "miennes") query = query.eq("owner_id", user.id).in("status", OPEN_STATUSES);
  if (view === "attente") query = query.eq("status", "en_attente");
  if (view === "terminees") query = query.in("status", ["termine", "abandonne"]);
  if (prio in PRIORITY) query = query.eq("priority", prio);
  if (["analyse", "alerte", "manuelle"].includes(source)) query = query.eq("source", source);

  const [{ data: actions }, { data: members }, { data: suppliers }, { data: products }, { data: sites }, { data: all }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, email, full_name"),
    supabase.from("suppliers").select("id, name").order("name").limit(500),
    supabase.from("products").select("id, reference, name").order("reference").limit(500),
    supabase.from("industrial_sites").select("id, name").order("name").limit(200),
    supabase.from("action_plans").select("status, due_date, owner_id").limit(5000),
  ]);
  const list = ((actions ?? []) as unknown as ActionRow[]).filter((a) => view !== "retard" || isOverdue(a.due_date, a.status));
  const counts = {
    ouvertes: (all ?? []).filter((a) => OPEN_STATUSES.includes(a.status as never)).length,
    retard: (all ?? []).filter((a) => isOverdue(a.due_date, a.status)).length,
    miennes: (all ?? []).filter((a) => a.owner_id === user.id && OPEN_STATUSES.includes(a.status as never)).length,
  };
  const qs = (patch: Record<string, string>) => `/actions?${new URLSearchParams(Object.entries({ vue: view, priorite: prio, source, ...patch }).filter(([, v]) => v))}`;
  const here = qs({});

  return (
    <>
      <PageHeader title="Centre de pilotage des actions" description="Toutes les actions issues des analyses, des alertes et de vos décisions : responsable, priorité, échéance, historique." />
      <Flash error={error} ok={ok} />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[["Actions ouvertes", counts.ouvertes, "ouvertes"], ["En retard", counts.retard, "retard"], ["Qui me sont attribuées", counts.miennes, "miennes"]].map(([l, v, k]) => (
          <Link key={k as string} href={qs({ vue: k as string })}>
            <Card className={`p-4 ${k === "retard" && Number(v) > 0 ? "border-risk-100" : ""}`}>
              <p className="text-sm text-ink-muted">{l}</p>
              <p className={`text-2xl font-semibold ${k === "retard" && Number(v) > 0 ? "text-risk-700" : "text-navy-900"}`}>{v}</p>
            </Card>
          </Link>
        ))}
      </div>

      <details className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer font-medium text-navy-900">+ Nouvelle action</summary>
        <form action={createAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="return_to" value="/actions" />
          <div className="sm:col-span-2"><Field label="Intitulé"><Input name="title" required minLength={2} maxLength={300} placeholder="Ex. : obtenir les déclarations REACH des fournisseurs de solvants" /></Field></div>
          <div className="sm:col-span-2"><Field label="Description (facultatif)"><Textarea name="description" rows={2} maxLength={4000} /></Field></div>
          <Field label="Priorité"><Select name="priority" defaultValue="moyenne">{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</Select></Field>
          <Field label="Responsable">
            <Select name="owner_id" defaultValue=""><option value="">Non attribuée</option>{members?.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}</Select>
          </Field>
          <Field label="Échéance"><Input type="date" name="due_date" /></Field>
          <Field label="Fournisseur concerné"><Select name="supplier_id" defaultValue=""><option value="">—</option>{suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Article concerné"><Select name="product_id" defaultValue=""><option value="">—</option>{products?.map((p) => <option key={p.id} value={p.id}>{p.reference} — {p.name}</option>)}</Select></Field>
          <Field label="Site concerné"><Select name="site_id" defaultValue=""><option value="">—</option>{sites?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <div className="sm:col-span-2"><Button type="submit">Créer l&apos;action</Button></div>
        </form>
      </details>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Vues">
          {VIEWS.map(([v, l]) => (
            <Link key={v} href={qs({ vue: v })} className={`rounded-full border px-3 py-1 ${view === v ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-300 bg-white hover:bg-slate-50"}`}>{l}</Link>
          ))}
        </nav>
        <form method="get" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="vue" value={view} />
          <Select name="priorite" defaultValue={prio} aria-label="Priorité"><option value="">Toutes priorités</option>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</Select>
          <Select name="source" defaultValue={source} aria-label="Origine"><option value="">Toutes origines</option><option value="analyse">Analyses du Radar</option><option value="alerte">Alertes de vos sources</option><option value="manuelle">Manuelles</option></Select>
          <Button variant="secondary" type="submit">Filtrer</Button>
        </form>
      </div>

      {list.length ? (
        <ActionList actions={list} members={members ?? []} returnTo={here} />
      ) : (
        <EmptyState title="Aucune action dans cette vue">
          Créez une action ici, ou depuis une recommandation du <Link href="/radar" className="text-brand-600 underline">Radar</Link> ou la fiche d&apos;impact d&apos;une alerte.
        </EmptyState>
      )}
    </>
  );
}
