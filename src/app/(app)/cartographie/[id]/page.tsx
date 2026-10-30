import Link from "next/link";
import { notFound } from "next/navigation";
import { addLink, deleteLink, deleteNode, updateNode } from "@/app/actions/map";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { NODE_LABEL, NODE_TYPES, type NodeType } from "@/lib/impact/types";
import { THEMES } from "@/lib/impact/themes";
import { VIGILANCE, formatDate } from "@/lib/labels";

export const metadata = { title: "Élément de la cartographie" };

export default async function NodePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";

  const { data: node } = await supabase.from("dependency_nodes").select("*").eq("id", id).maybeSingle();
  if (!node) notFound();
  const [{ data: links }, { data: others }, { data: supplier }, { data: impacts }] = await Promise.all([
    supabase.from("dependency_links").select("id, from_node, to_node, relation").or(`from_node.eq.${id},to_node.eq.${id}`),
    supabase.from("dependency_nodes").select("id, type, name").neq("id", id).order("type").order("name").limit(2000),
    node.supplier_id ? supabase.from("suppliers").select("id, name, vigilance").eq("id", node.supplier_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("impact_assessments").select("alert_id, generated_at, analysis, alerts(title)").order("generated_at", { ascending: false }).limit(200),
  ]);
  const nameOf = new Map((others ?? []).map((o) => [o.id, o]));
  const relatedAlerts = (impacts ?? []).filter((a) => (a.analysis as { impacted?: Array<{ id: string }> })?.impacted?.some((i) => i.id === id)).slice(0, 10);

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/cartographie">← Cartographie</Link></p>
      <PageHeader title={node.name} description={`${NODE_LABEL[node.type as NodeType]}${node.owner ? ` · ${node.owner}` : ""}`} />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-3 font-semibold">Liens</h2>
            {links?.length ? (
              <ul className="divide-y divide-zinc-100 text-sm">
                {links.map((l) => {
                  const outgoing = l.from_node === id;
                  const other = nameOf.get(outgoing ? l.to_node : l.from_node);
                  if (!other) return null;
                  return (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        {outgoing ? <>{l.relation} → </> : <span className="text-zinc-500">← {l.relation} · </span>}
                        <Link className="font-medium text-brand-700 hover:underline" href={`/cartographie/${other.id}`}>{other.name}</Link>{" "}
                        <Badge>{NODE_LABEL[other.type as NodeType]}</Badge>
                      </span>
                      {isAdmin && <form action={deleteLink.bind(null, id, l.id)}><Button variant="ghost" type="submit" className="px-2 py-1 text-xs">Retirer</Button></form>}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-amber-800">Élément isolé : reliez-le pour que ChangeRadar puisse indiquer où regarder.</p>}
            {isAdmin && (
              <form action={addLink.bind(null, id)} className="mt-4 grid gap-2 border-t border-zinc-100 pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label="Relation"><Input name="relation" defaultValue="lié à" maxLength={60} /></Field>
                <Field label="Élément">
                  <Select name="to" required defaultValue="">
                    <option value="" disabled>Choisir…</option>
                    {NODE_TYPES.map((t) => (
                      <optgroup key={t.id} label={t.plural}>
                        {(others ?? []).filter((o) => o.type === t.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </optgroup>
                    ))}
                  </Select>
                </Field>
                <Button type="submit">Relier</Button>
              </form>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Changements récents qui le concernent</h2>
            {relatedAlerts.length ? (
              <ul className="space-y-2 text-sm">
                {relatedAlerts.map((a) => (
                  <li key={a.alert_id}>
                    <Link className="text-brand-700 hover:underline" href={`/alertes/${a.alert_id}`}>{(a.alerts as unknown as { title: string } | null)?.title}</Link>
                    <span className="ml-2 text-xs text-zinc-500">{formatDate(a.generated_at)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune fiche d&apos;impact ne cite cet élément pour l&apos;instant.</p>}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {supplier && (
            <Card>
              <h2 className="mb-2 font-semibold">Suivi fournisseur</h2>
              <Link className="text-sm text-brand-700 hover:underline" href={`/fournisseurs/${supplier.id}`}>{supplier.name}</Link>{" "}
              <Badge color={VIGILANCE[supplier.vigilance as keyof typeof VIGILANCE].color}>{VIGILANCE[supplier.vigilance as keyof typeof VIGILANCE].label}</Badge>
            </Card>
          )}
          {isAdmin ? (
            <Card>
              <h2 className="mb-3 font-semibold">Paramètres</h2>
              <form action={updateNode.bind(null, id)} className="space-y-3">
                <input type="hidden" name="type" value={node.type} />
                <Field label="Nom"><Input name="name" defaultValue={node.name} required maxLength={200} /></Field>
                <Field label="Responsable ou fonction"><Input name="owner" defaultValue={node.owner ?? ""} maxLength={120} /></Field>
                <Field label="Mots-clés" hint="Termes qui, s'ils apparaissent dans un texte, désignent cet élément.">
                  <Input name="keywords" defaultValue={(node.keywords as string[]).join(", ")} maxLength={1000} />
                </Field>
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">Thèmes concernés</legend>
                  <div className="space-y-1">
                    {THEMES.map((t) => (
                      <label key={t.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="themes" value={t.id} defaultChecked={(node.themes as string[]).includes(t.id)} /> {t.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
              <form action={deleteNode.bind(null, id)} className="mt-5 space-y-2 border-t border-zinc-100 pt-4">
                <label className="flex items-start gap-2 text-xs text-zinc-600"><input type="checkbox" required className="mt-0.5" /> Je confirme la suppression de cet élément et de ses liens.</label>
                <Button variant="danger" type="submit" className="w-full">Supprimer</Button>
              </form>
            </Card>
          ) : (
            <Card>
              <h2 className="mb-2 font-semibold">Thèmes</h2>
              <div className="flex flex-wrap gap-1">{(node.themes as string[]).map((t) => <Badge key={t}>{THEMES.find((x) => x.id === t)?.label ?? t}</Badge>)}</div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
