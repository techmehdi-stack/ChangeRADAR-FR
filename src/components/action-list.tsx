import Link from "next/link";
import { quickUpdateAction } from "@/app/actions/action-center";
import { Badge, Button, Input, Select } from "@/components/ui";
import { ACTION_STATUS, PRIORITY, isOverdue, type ActionStatus, type Priority } from "@/lib/impact/labels";
import { formatDate } from "@/lib/labels";

export type ActionRow = {
  id: string; title: string; status: string; priority: string; due_date: string | null; owner_id: string | null; source: string; suggested: boolean;
  event?: { id: string; title: string } | null; alert?: { id: string; title: string } | null;
  supplier?: { name: string } | null; product?: { reference: string } | null; site?: { name: string } | null;
};
export type Member = { id: string; email: string; full_name: string | null };

export const ACTION_SELECT =
  "id, title, status, priority, due_date, owner_id, source, suggested, event:external_events(id, title), alert:alerts(id, title), supplier:suppliers(name), product:products(reference), site:industrial_sites(name)";

export function memberName(members: Member[], id: string | null) {
  const m = members.find((x) => x.id === id);
  return m ? m.full_name || m.email : "Non attribuée";
}

/** Liste d'actions avec mise à jour rapide (statut, responsable, échéance), utilisée partout dans l'application. */
export function ActionList({ actions, members, returnTo, compact = false }: { actions: ActionRow[]; members: Member[]; returnTo: string; compact?: boolean }) {
  return (
    <ul className="space-y-3">
      {actions.map((a) => {
        const overdue = isOverdue(a.due_date, a.status);
        const st = ACTION_STATUS[a.status as ActionStatus];
        const pr = PRIORITY[a.priority as Priority];
        const context = a.event ? { href: `/radar/${a.event.id}`, label: a.event.title } : a.alert ? { href: `/alertes/${a.alert.id}`, label: a.alert.title } : null;
        const objects = [a.supplier?.name && `Fournisseur : ${a.supplier.name}`, a.product?.reference && `Article : ${a.product.reference}`, a.site?.name && `Site : ${a.site.name}`].filter(Boolean);
        return (
          <li key={a.id} className={`rounded-xl border bg-white p-4 ${overdue ? "border-risk-100 bg-risk-50/30" : "border-slate-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Link href={`/actions/${a.id}`} className="font-medium text-navy-900 hover:text-brand-600">{a.title}</Link>
                {a.suggested && <span className="ml-2 text-xs text-ink-muted">(proposée)</span>}
                <p className="mt-1 text-xs text-ink-muted">
                  {context && <><Link className="text-brand-600 hover:underline" href={context.href}>{context.label.length > 90 ? context.label.slice(0, 89) + "…" : context.label}</Link> · </>}
                  {objects.length > 0 && <>{objects.join(" · ")} · </>}
                  {memberName(members, a.owner_id)}
                  {a.due_date && <> · échéance {formatDate(a.due_date, false)}</>}
                  {overdue && <span className="ml-1 font-medium text-risk-700">· En retard</span>}
                </p>
              </div>
              <span className="flex shrink-0 gap-1.5"><Badge color={pr.color}>{pr.label}</Badge><Badge color={st.color}>{st.label}</Badge></span>
            </div>
            {!compact && (
              <form action={quickUpdateAction.bind(null, returnTo, a.id)} className="mt-3 flex flex-wrap items-center gap-2 print:hidden">
                <Select name="status" defaultValue={a.status} aria-label="Statut">{Object.entries(ACTION_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select>
                <Select name="owner_id" defaultValue={a.owner_id ?? ""} aria-label="Responsable">
                  <option value="">Non attribuée</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}
                </Select>
                <div className="w-40"><Input type="date" name="due_date" defaultValue={a.due_date ?? ""} aria-label="Échéance" /></div>
                <Button variant="secondary" type="submit">Enregistrer</Button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
