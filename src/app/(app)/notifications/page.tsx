import Link from "next/link";
import { markNotificationsRead } from "@/app/actions/action-center";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { formatDate } from "@/lib/labels";

export const metadata = { title: "Notifications" };

const TYPE: Record<string, { label: string; color: "blue" | "red" | "gray" | "green" }> = {
  action_assigned: { label: "Attribution", color: "blue" },
  action_overdue: { label: "Retard", color: "red" },
  action_status: { label: "Statut", color: "gray" },
  action_comment: { label: "Commentaire", color: "green" },
  trial_reminder: { label: "Essai gratuit", color: "blue" },
  weekly_digest: { label: "Résumé", color: "gray" },
  immediate_alert: { label: "Alerte critique", color: "red" },
};

export default async function NotificationsPage() {
  const { supabase } = await requireProfile();
  const { data: notifs } = await supabase.from("notifications").select("id, type, title, message, link, read_at, created_at").order("created_at", { ascending: false }).limit(100);
  const unread = (notifs ?? []).filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Actions qui vous sont attribuées et actions en retard."
        actions={unread > 0 && <form action={markNotificationsRead}><input type="hidden" name="next" value="/notifications" /><Button variant="secondary" type="submit">Tout marquer comme lu</Button></form>}
      />
      {notifs?.length ? (
        <Card className="p-0">
          <ul className="divide-y divide-slate-100">
            {notifs.map((n) => (
              <li key={n.id} className={`flex flex-wrap items-start gap-3 p-4 ${n.read_at ? "" : "bg-brand-50/40"}`}>
                <Badge color={TYPE[n.type]?.color ?? "gray"}>{TYPE[n.type]?.label ?? n.type}</Badge>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${n.read_at ? "text-slate-700" : "font-medium text-navy-900"}`}>{n.title}</p>
                  {n.message && <p className="text-sm text-ink-muted">{n.message}</p>}
                  <p className="text-xs text-ink-muted">{formatDate(n.created_at)}</p>
                </div>
                {n.link && (
                  <form action={markNotificationsRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="next" value={n.link} />
                    <button type="submit" className="text-sm font-medium text-brand-600 hover:underline">Ouvrir</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState title="Aucune notification">Vous serez prévenu ici quand une action vous est attribuée ou dépasse son échéance. <Link href="/actions" className="text-brand-600 underline">Centre d&apos;actions</Link></EmptyState>
      )}
    </>
  );
}
