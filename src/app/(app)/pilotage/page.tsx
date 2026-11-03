import { notFound } from "next/navigation";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/labels";
import { countByOrg, isPlatformAdmin, needsFollowUp, orgStatus } from "@/lib/platform-admin";

export const metadata = { title: "Pilotage", robots: { index: false } };

type Org = { id: string; name: string; industry: string | null; created_at: string; subscription_status: string | null; trial_ends_at: string | null; is_demo: boolean };
type Prof = { id: string; email: string; organization_id: string; role: string; full_name: string | null };

const DAY = 86_400_000;

/**
 * Pilotage de la plateforme, réservé à l'éditeur (PLATFORM_ADMIN_EMAILS) : entreprises inscrites, utilisateurs et
 * dernière connexion, activité, demandes de démo et avis. Pour tout autre utilisateur, la page n'existe pas (404).
 * Lecture avec la clé de service, sur toutes les organisations ; aucun mot de passe (Supabase n'en garde qu'une empreinte).
 */
export default async function PilotagePage() {
  const { profile } = await requireProfile({ allowInactive: true });
  if (!isPlatformAdmin(profile.email)) notFound();
  const db = createAdminClient();
  const now = new Date();

  const [orgs, profiles, suppliers, watched, actions, imports, demos, feedback, users] = await Promise.all([
    db.from("organizations").select("id, name, industry, created_at, subscription_status, trial_ends_at, is_demo").order("created_at", { ascending: false }).limit(1000),
    db.from("profiles").select("id, email, organization_id, role, full_name").limit(10000),
    db.from("suppliers").select("organization_id").eq("news_monitored", true).limit(50000),
    db.from("watched_companies").select("organization_id").limit(50000),
    db.from("action_plans").select("organization_id").limit(50000),
    db.from("imports").select("organization_id").limit(50000),
    db.from("demo_requests").select("id, full_name, email, company, company_size, industry, message, status, created_at").order("created_at", { ascending: false }).limit(20),
    db.from("feedback").select("id, organization_id, kind, page, message, status, created_at").order("created_at", { ascending: false }).limit(20),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);

  const orgList = ((orgs.data ?? []) as Org[]).filter((o) => !o.is_demo);
  const orgName = new Map(((orgs.data ?? []) as Org[]).map((o) => [o.id, o.name]));
  const profs = (profiles.data ?? []) as Prof[];
  const authById = new Map((users.data?.users ?? []).map((u) => [u.id, u]));
  const counts = { suppliers: countByOrg(suppliers.data ?? []), watched: countByOrg(watched.data ?? []), actions: countByOrg(actions.data ?? []), imports: countByOrg(imports.data ?? []) };

  const rows = orgList.map((o) => {
    const members = profs.filter((p) => p.organization_id === o.id).map((p) => ({ ...p, lastSignIn: authById.get(p.id)?.last_sign_in_at ?? null, confirmed: !!authById.get(p.id)?.email_confirmed_at }));
    const lastSignIn = members.map((m) => m.lastSignIn).filter((d): d is string => !!d).sort().at(-1) ?? null;
    const activity = { suppliers: counts.suppliers.get(o.id) ?? 0, watched: counts.watched.get(o.id) ?? 0, actions: counts.actions.get(o.id) ?? 0, imports: counts.imports.get(o.id) ?? 0 };
    return { o, members, lastSignIn, activity, status: orgStatus(o.subscription_status, o.trial_ends_at, now), followUp: needsFollowUp({ status: o.subscription_status, trialEndsAt: o.trial_ends_at, createdAt: o.created_at, lastSignIn, activity }, now) };
  });

  const recent = (d: string | null, days: number) => !!d && now.getTime() - new Date(d).getTime() <= days * DAY;
  const kpis: Array<[string, number, string?]> = [
    ["Entreprises inscrites", rows.length, `${rows.filter((r) => recent(r.o.created_at, 7)).length} cette semaine`],
    ["En essai", rows.filter((r) => r.status.label.startsWith("Essai ·") || r.status.label === "Essai").length],
    ["Abonnées", rows.filter((r) => r.status.label === "Abonné").length],
    ["À relancer", rows.filter((r) => r.followUp).length],
    ["Utilisateurs", rows.reduce((n, r) => n + r.members.length, 0), `${rows.reduce((n, r) => n + r.members.filter((m) => recent(m.lastSignIn, 7)).length, 0)} connectés sur 7 jours`],
    ["Demandes de démo", (demos.data ?? []).filter((d) => recent(d.created_at, 30)).length, "30 derniers jours"],
  ];

  return (
    <>
      <PageHeader title="Pilotage" description="Réservé à l'éditeur : entreprises inscrites, utilisateurs et dernière connexion, activité, demandes de démo et avis. Les mots de passe ne sont jamais lisibles." />

      <dl className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map(([k, v, h]) => (
          <Card key={k}><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-2xl font-semibold text-navy-900">{v}</dd>{h && <dd className="text-xs text-ink-muted">{h}</dd>}</Card>
        ))}
      </dl>

      <Card className="mb-6 overflow-x-auto">
        <h2 className="mb-3 font-semibold text-navy-900">Entreprises inscrites</h2>
        {rows.length ? (
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-ink-muted">
                <th className="py-2 pr-3 font-medium">Entreprise</th><th className="py-2 pr-3 font-medium">Inscrite le</th><th className="py-2 pr-3 font-medium">Statut</th>
                <th className="py-2 pr-3 font-medium">Utilisateurs (dernière connexion)</th><th className="py-2 pr-3 text-right font-medium">Fournisseurs suivis</th>
                <th className="py-2 pr-3 text-right font-medium">Concurrents</th><th className="py-2 pr-3 text-right font-medium">Actions</th><th className="py-2 text-right font-medium">Imports</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.o.id} className="border-b border-slate-100 align-top">
                  <td className="py-2.5 pr-3">
                    <span className="font-medium text-navy-900">{r.o.name}</span>
                    {r.o.industry && <span className="block text-xs text-ink-muted">{r.o.industry}</span>}
                    {r.followUp && <span className="mt-1 inline-block"><Badge color="amber">À relancer : {r.followUp}</Badge></span>}
                  </td>
                  <td className="py-2.5 pr-3 text-ink-muted">{formatDate(r.o.created_at, false)}</td>
                  <td className="py-2.5 pr-3"><Badge color={r.status.color}>{r.status.label}</Badge></td>
                  <td className="py-2.5 pr-3">
                    <ul className="space-y-0.5">
                      {r.members.map((m) => (
                        <li key={m.id} className="text-xs">
                          <a href={`mailto:${m.email}`} className="text-brand-700 hover:underline">{m.email}</a>{m.role === "admin" ? " · admin" : ""}{!m.confirmed ? " · e-mail non confirmé" : ""}
                          <span className="block text-ink-muted">{m.lastSignIn ? `connecté le ${formatDate(m.lastSignIn)}` : "jamais connecté"}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{r.activity.suppliers}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{r.activity.watched}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{r.activity.actions}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.activity.imports}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-sm text-ink-muted">Aucune entreprise inscrite pour le moment (les espaces de démonstration ne sont pas comptés).</p>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">Dernières demandes de démo et de devis</h2>
          {demos.data?.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {demos.data.map((d) => (
                <li key={d.id} className="py-2.5">
                  <span className="font-medium text-navy-900">{d.company}</span> · {d.full_name} · <a href={`mailto:${d.email}`} className="text-brand-700 hover:underline">{d.email}</a>
                  <span className="block text-xs text-ink-muted">{formatDate(d.created_at)}{d.company_size ? ` · ${d.company_size}` : ""}{d.industry ? ` · ${d.industry}` : ""} · {d.status}</span>
                  {d.message && <p className="mt-1 line-clamp-3 text-xs text-slate-700">{d.message}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">Aucune demande pour le moment.</p>}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">Derniers avis des utilisateurs</h2>
          {feedback.data?.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {feedback.data.map((f) => (
                <li key={f.id} className="py-2.5">
                  <Badge>{f.kind}</Badge> <span className="text-xs text-ink-muted">{orgName.get(f.organization_id) ?? "—"} · {formatDate(f.created_at)}{f.page ? ` · ${f.page}` : ""}</span>
                  <p className="mt-1 line-clamp-3 text-slate-700">{f.message}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">Aucun avis pour le moment.</p>}
        </Card>
      </div>
    </>
  );
}
