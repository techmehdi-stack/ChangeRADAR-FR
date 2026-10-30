import { Badge, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { RUN_RESULT, formatDate } from "@/lib/labels";

export const metadata = { title: "Journal" };

const NOTIF = {
  sent: { label: "Envoyé", color: "green" },
  console: { label: "Console (mode local)", color: "blue" },
  failed: { label: "Échec", color: "red" },
  skipped: { label: "En attente", color: "gray" },
} as const;

const AUDIT_LABELS: Record<string, string> = {
  "auth.login": "Connexion",
  "auth.password_changed": "Mot de passe modifié",
  "auth.logout_all": "Déconnexion de tous les appareils",
  "organization.update": "Organisation modifiée",
  "member.invite": "Invitation envoyée",
  "member.role_change": "Rôle modifié",
  "source.create": "Source créée",
  "source.update": "Source modifiée",
  "source.activate": "Source activée",
  "source.deactivate": "Source désactivée",
  "source.delete": "Source supprimée",
  "supplier.add": "Fournisseur ajouté",
  "supplier.remove": "Fournisseur retiré",
};

export default async function JournalPage() {
  const { supabase } = await requireAdmin();
  const [{ data: runs }, { data: notifs }, { data: auditRows }] = await Promise.all([
    supabase.from("check_runs").select("id, status, started_at, finished_at, error_message, items_processed, sources(name)").order("started_at", { ascending: false }).limit(50),
    supabase.from("notification_log").select("id, recipient, status, error, created_at, alerts(title)").order("created_at", { ascending: false }).limit(50),
    supabase.from("audit_log").select("id, actor_email, action, target_type, target_id, details, ip, created_at").order("created_at", { ascending: false }).limit(100),
  ]);

  return (
    <>
      <PageHeader title="Journal d'administration" description="Exécutions de collecte, erreurs et envois de notifications." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Exécutions de collecte</h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {runs?.map((r) => (
              <li key={r.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{(r.sources as unknown as { name: string } | null)?.name}</span>
                  <Badge color={RUN_RESULT[r.status]?.color ?? "gray"}>{RUN_RESULT[r.status]?.label}</Badge>
                </div>
                <p className="text-xs text-zinc-500">
                  {formatDate(r.started_at)}
                  {r.finished_at && ` · ${Math.max(0, Math.round((+new Date(r.finished_at) - +new Date(r.started_at)) / 100) / 10)} s`}
                </p>
                {r.error_message && <p className="mt-1 text-xs text-red-700">{r.error_message}</p>}
              </li>
            ))}
            {!runs?.length && <li className="py-2 text-zinc-600">Aucune exécution.</li>}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Notifications e-mail</h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {notifs?.map((n) => {
              const s = NOTIF[n.status as keyof typeof NOTIF];
              return (
                <li key={n.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{n.recipient}</span>
                    <Badge color={s.color}>{s.label}</Badge>
                  </div>
                  <p className="text-xs text-zinc-500">{(n.alerts as unknown as { title: string } | null)?.title} · {formatDate(n.created_at)}</p>
                  {n.error && <p className="mt-1 text-xs text-red-700">{n.error}</p>}
                </li>
              );
            })}
            {!notifs?.length && <li className="py-2 text-zinc-600">Aucun envoi.</li>}
          </ul>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-1 font-semibold">Journal d&apos;audit</h2>
          <p className="mb-3 text-xs text-zinc-500">Actions sensibles de votre organisation : connexions, droits, ajouts et suppressions. Non modifiable.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-zinc-500">
                <tr><th className="py-2 pr-4 font-medium">Date</th><th className="py-2 pr-4 font-medium">Utilisateur</th><th className="py-2 pr-4 font-medium">Action</th><th className="py-2 pr-4 font-medium">Détail</th><th className="py-2 font-medium">Adresse IP</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {auditRows?.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-4 whitespace-nowrap">{formatDate(a.created_at)}</td>
                    <td className="py-2 pr-4">{a.actor_email ?? "—"}</td>
                    <td className="py-2 pr-4">{AUDIT_LABELS[a.action] ?? a.action}</td>
                    <td className="py-2 pr-4 max-w-xs truncate text-xs text-zinc-600" title={JSON.stringify(a.details)}>
                      {a.target_id ? `${a.target_type ?? ""} ${a.target_id}` : ""} {Object.keys(a.details ?? {}).length ? JSON.stringify(a.details) : ""}
                    </td>
                    <td className="py-2 font-mono text-xs">{a.ip}</td>
                  </tr>
                ))}
                {!auditRows?.length && <tr><td colSpan={5} className="py-2 text-zinc-600">Aucune action enregistrée.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
