import Link from "next/link";
import { notFound } from "next/navigation";
import { addActionComment, deleteActionPlan, updateActionPlan } from "@/app/actions/action-center";
import { memberName, type Member } from "@/components/action-list";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { ACTION_STATUS, PRIORITY, isOverdue, type ActionStatus, type Priority } from "@/lib/impact/labels";
import { formatDate } from "@/lib/labels";

export const metadata = { title: "Action" };

const FIELD: Record<string, string> = { creation: "Création", status: "Statut", owner: "Responsable", due_date: "Échéance", priority: "Priorité" };

export default async function ActionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok } = await readFlash(searchParams);
  const { supabase, user, profile } = await requireProfile();
  const { data: a } = await supabase
    .from("action_plans")
    .select("*, event:external_events(id, title), alert:alerts(id, title), supplier:suppliers(id, name, monitored), product:products(reference, name), site:industrial_sites(name), node:dependency_nodes(id, name), recommendation:recommendations(rationale)")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();
  const [{ data: members }, { data: comments }, { data: history }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name"),
    supabase.from("action_comments").select("id, body, user_id, created_at").eq("action_id", id).order("created_at"),
    supabase.from("action_history").select("id, field, old_value, new_value, user_id, created_at").eq("action_id", id).order("created_at", { ascending: false }),
  ]);
  const people = (members ?? []) as Member[];
  const st = ACTION_STATUS[a.status as ActionStatus];
  const pr = PRIORITY[a.priority as Priority];
  const overdue = isOverdue(a.due_date, a.status);
  const canDelete = profile.role === "admin" || a.created_by === user.id;
  const show = (field: string, v: string | null) => {
    if (v == null || v === "") return "—";
    if (field === "status" || field === "creation") return ACTION_STATUS[v as ActionStatus]?.label ?? v;
    if (field === "priority") return PRIORITY[v as Priority]?.label ?? v;
    if (field === "owner") return memberName(people, v);
    if (field === "due_date") return formatDate(v, false);
    return v;
  };

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-600" href="/actions">← Centre d&apos;actions</Link></p>
      <PageHeader title={a.title} description={`Créée le ${formatDate(a.created_at)} · origine : ${a.source === "analyse" ? "analyse du Radar" : a.source === "alerte" ? "alerte d'une source suivie" : "saisie manuelle"}`} actions={<><Badge color={pr.color}>Priorité {pr.label}</Badge><Badge color={st.color}>{st.label}</Badge>{overdue && <Badge color="red">En retard</Badge>}</>} />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-4 font-semibold text-navy-900">Suivi</h2>
            <form action={updateActionPlan.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><Field label="Intitulé"><Input name="title" defaultValue={a.title} required minLength={2} maxLength={300} /></Field></div>
              <div className="sm:col-span-2"><Field label="Description"><Textarea name="description" rows={3} defaultValue={a.description ?? ""} maxLength={4000} /></Field></div>
              <Field label="Statut"><Select name="status" defaultValue={a.status}>{Object.entries(ACTION_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select></Field>
              <Field label="Priorité"><Select name="priority" defaultValue={a.priority}>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</Select></Field>
              <Field label="Responsable">
                <Select name="owner_id" defaultValue={a.owner_id ?? ""}><option value="">Non attribuée</option>{people.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}</Select>
              </Field>
              <Field label="Échéance"><Input type="date" name="due_date" defaultValue={a.due_date ?? ""} /></Field>
              <div className="sm:col-span-2"><Field label="Commentaire sur cette mise à jour (facultatif)"><Input name="comment" maxLength={4000} placeholder="Ex. : en attente du retour du fournisseur" /></Field></div>
              <div className="sm:col-span-2"><Button type="submit">Enregistrer</Button></div>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Commentaires</h2>
            {comments?.length ? (
              <ul className="mb-4 space-y-3 text-sm">
                {comments.map((c) => (
                  <li key={c.id} className="rounded-lg bg-surface p-3">
                    <p className="text-xs text-ink-muted">{memberName(people, c.user_id)} · {formatDate(c.created_at)}</p>
                    <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mb-3 text-sm text-ink-muted">Aucun commentaire.</p>}
            <form action={addActionComment.bind(null, id)} className="space-y-2">
              <Textarea name="body" rows={2} maxLength={4000} required aria-label="Nouveau commentaire" />
              <Button variant="secondary" type="submit">Ajouter</Button>
            </form>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Associée à</h2>
            <ul className="space-y-2 text-sm">
              {a.event && <li>Événement : <Link className="text-brand-600 hover:underline" href={`/radar/${a.event.id}`}>{a.event.title}</Link></li>}
              {a.alert && <li>Alerte : <Link className="text-brand-600 hover:underline" href={`/alertes/${a.alert.id}#impact`}>{a.alert.title}</Link></li>}
              {a.supplier && <li>Fournisseur : {a.supplier.monitored ? <Link className="text-brand-600 hover:underline" href={`/fournisseurs/${a.supplier.id}`}>{a.supplier.name}</Link> : a.supplier.name}</li>}
              {a.product && <li>Article : {a.product.reference} — {a.product.name}</li>}
              {a.site && <li>Site : {a.site.name}</li>}
              {a.node && <li>Cartographie : <Link className="text-brand-600 hover:underline" href={`/cartographie/${a.node.id}`}>{a.node.name}</Link></li>}
              {!a.event && !a.alert && !a.supplier && !a.product && !a.site && !a.node && <li className="text-ink-muted">Aucun objet associé.</li>}
            </ul>
            {a.recommendation?.rationale && <p className="mt-3 text-xs text-ink-muted">Justification de la recommandation : {a.recommendation.rationale}</p>}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Historique</h2>
            <ol className="space-y-2 text-sm">
              {(history ?? []).map((h) => (
                <li key={h.id} className="border-l-2 border-brand-100 pl-3">
                  <p className="text-xs text-ink-muted">{formatDate(h.created_at)} · {h.user_id ? memberName(people, h.user_id) : "Système"}</p>
                  <p>{h.field === "creation" ? `Création (${show("status", h.new_value)})` : `${FIELD[h.field] ?? h.field} : ${show(h.field, h.old_value)} → ${show(h.field, h.new_value)}`}</p>
                </li>
              ))}
            </ol>
          </Card>

          {canDelete && (
            <form action={deleteActionPlan.bind(null, id, "/actions")} className="space-y-2">
              <label className="flex items-start gap-2 text-xs text-ink-muted"><input type="checkbox" required className="mt-0.5" /> Je confirme la suppression de cette action et de son historique.</label>
              <Button variant="danger" type="submit" className="w-full">Supprimer l&apos;action</Button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
