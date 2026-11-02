import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, ButtonLink, Card, EmptyState, Flash } from "@/components/ui";
import { StatusBars, WeeklyBars, weeklyCounts } from "@/components/charts";
import { IconAlert, IconArrow, IconBuilding, IconList, IconNetwork, IconRadio } from "@/components/landing/icons";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { ALERT_STATUS, RUN_RESULT, SEVERITY, formatDate, type AlertStatus } from "@/lib/labels";
import { ACTION_STATUS, isOverdue } from "@/lib/impact/labels";
import { GettingStarted } from "@/components/getting-started";
import { AutoRefresh } from "@/components/auto-refresh";
import { deadlineLabel, loadPriorities, type Priorities, type PriorityItem } from "@/lib/priorities";
import { BRIEFING_KIND, loadBriefing, type BriefingItem } from "@/lib/briefing";

export const metadata = { title: "Mon briefing" };

function Kpi({ icon, tone, label, value, hint, href }: { icon: ReactNode; tone: string; label: string; value: number; hint?: string; href: string }) {
  return (
    <Link href={href} className="group">
      <Card className="h-full transition-shadow group-hover:shadow-[0_8px_30px_rgba(16,24,40,0.10)]">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
        <p className="mt-4 text-3xl font-semibold tracking-tight text-navy-900">{value}</p>
        <p className="mt-1 text-sm text-zinc-600">{label}</p>
        {hint && <p className="mt-1 text-xs text-zinc-400">{hint}</p>}
      </Card>
    </Link>
  );
}

const LEVEL_DOT: Record<string, string> = { critique: "bg-risk-500", eleve: "bg-vigilance-500", modere: "bg-brand-600" };
const LEVEL_LABEL: Record<string, string> = { critique: "Critique", eleve: "Élevé", modere: "Modéré" };

function PriorityRow({ i, compact = false }: { i: PriorityItem; compact?: boolean }) {
  const deadline = deadlineLabel(i.effectiveAt);
  return (
    <li>
      <Link href={`/radar/${i.eventId}`} className="-mx-2 flex gap-3 rounded-lg px-2 py-3 hover:bg-slate-50">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${LEVEL_DOT[i.level]}`} title={`Score ${i.score}/100 · ${LEVEL_LABEL[i.level]}`}>{i.score}</span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="line-clamp-2 font-medium text-navy-900">{i.title}</span>
          {!compact && i.why && <span className="mt-1 block text-zinc-700"><span className="font-medium">Pourquoi vous : </span>{i.why}</span>}
          {!compact && i.todo && <span className="mt-0.5 block text-zinc-700"><span className="font-medium">À faire : </span>{i.todo}{deadline ? ` — ${deadline.toLowerCase()}` : ""}</span>}
          {compact && i.why && <span className="mt-0.5 line-clamp-1 block text-xs text-ink-muted">{i.why}</span>}
        </span>
      </Link>
    </li>
  );
}

function PrioritiesPanel({ p, discarded, analysed, pending }: { p: Priorities; discarded: number; analysed: number; pending: boolean }) {
  return (
    <section aria-labelledby="a-traiter" className="mb-6 grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 id="a-traiter" className="font-semibold text-navy-900">Réglementation : à traiter maintenant</h2>
          <Link href="/radar" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">Tout le Radar <IconArrow width={14} height={14} /></Link>
        </div>
        <p className="text-xs text-ink-muted">Textes élevés ou critiques qui vous concernent directement, du plus urgent au moins urgent.</p>
        {p.now.length ? (
          <ol className="mt-2 divide-y divide-slate-100">{p.now.map((i) => <PriorityRow key={i.analysisId} i={i} />)}</ol>
        ) : pending ? (
          <p className="mt-4 text-sm text-ink-muted">Rien d&apos;urgent parmi les textes déjà examinés ; l&apos;analyse continue.</p>
        ) : (
          <p className="mt-4 rounded-lg bg-positive-50 px-3 py-3 text-sm text-positive-700">Rien d&apos;urgent : aucun texte élevé ou critique ne vous concerne directement pour le moment.</p>
        )}
      </Card>
      <Card>
        <h2 className="font-semibold text-navy-900">À surveiller</h2>
        <p className="text-xs text-ink-muted">Applicabilité à confirmer ou enjeu modéré.</p>
        {p.watch.length ? <ol className="mt-2 divide-y divide-slate-100">{p.watch.map((i) => <PriorityRow key={i.analysisId} i={i} compact />)}</ol> : <p className="mt-3 text-sm text-ink-muted">Rien à signaler.</p>}
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-ink-muted">
          {analysed} texte{analysed > 1 ? "s" : ""} examiné{analysed > 1 ? "s" : ""} ; {discarded} écarté{discarded > 1 ? "s" : ""} car sans lien établi avec votre entreprise. Les liens plus lointains (secteur, employeur en général) restent consultables dans le <Link href="/radar" className="text-brand-600 underline">Radar</Link>.
        </p>
      </Card>
    </section>
  );
}

function BriefingCard({ items, considered }: { items: BriefingItem[]; considered: number }) {
  return (
    <Card className="mb-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-navy-900">L&apos;essentiel de la semaine</h2>
        <span className="text-xs text-ink-muted">Réglementation, fournisseurs, concurrents et clients, prix des matières</span>
      </div>
      {items.length ? (
        <ol className="mt-2 divide-y divide-slate-100">
          {items.map((i) => (
            <li key={`${i.kind}-${i.href}-${i.title}`}>
              <Link href={i.href} className="-mx-2 flex gap-3 rounded-lg px-2 py-3 hover:bg-slate-50">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${i.score >= 75 ? "bg-risk-500" : i.score >= 60 ? "bg-vigilance-500" : "bg-brand-600"}`} title={`Importance ${i.score}/100`}>{i.score}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="mb-0.5 flex flex-wrap items-center gap-2">
                    <Badge color={BRIEFING_KIND[i.kind].color}>{BRIEFING_KIND[i.kind].label}</Badge>
                    {i.date && <span className="text-xs text-ink-muted">{formatDate(i.date, false)}</span>}
                  </span>
                  <span className="line-clamp-2 font-medium text-navy-900">{i.title}</span>
                  {i.detail && <span className="mt-0.5 line-clamp-1 block text-xs text-ink-muted">{i.detail}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 rounded-lg bg-positive-50 px-3 py-3 text-sm text-positive-700">
          Rien d&apos;important cette semaine{considered ? ` parmi ${considered} élément${considered > 1 ? "s" : ""} examiné${considered > 1 ? "s" : ""}` : ""}. Suivez vos fournisseurs, concurrents et matières pour enrichir ce briefing.
        </p>
      )}
    </Card>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const since = new Date(Date.now() - 8 * 7 * 86_400_000).toISOString();

  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [events30, risks, exposedRows, priorities, analysed, discarded] = await Promise.all([
    supabase.from("external_events").select("id", { count: "exact", head: true }).gte("published_at", since30),
    supabase.from("impact_analyses").select("id", { count: "exact", head: true }).in("level", ["eleve", "critique"]).neq("match_level", "non_etablie").neq("status", "ecartee"),
    supabase.from("impact_entities").select("entity_id, impact_analyses!inner(status)").eq("entity_type", "supplier").in("match_confidence", ["exacte", "forte"]).neq("impact_analyses.status", "ecartee").limit(5000),
    loadPriorities(supabase),
    supabase.from("impact_analyses").select("id", { count: "exact", head: true }),
    supabase.from("impact_analyses").select("id", { count: "exact", head: true }).or("match_level.eq.non_etablie,status.eq.ecartee"),
  ]);
  const { data: orgRow } = await supabase.from("organizations").select("siren, public_profile").single();
  // Espace créé depuis le nom de l'entreprise : analyse initiale lancée en arrière-plan, pas encore terminée.
  const pending = (analysed.count ?? 0) === 0 || (!!orgRow?.siren && !orgRow.public_profile?.initial_analysis_at);
  const briefing = await loadBriefing(supabase, priorities);
  const exposedSuppliers = new Set((exposedRows.data ?? []).map((r) => r.entity_id)).size;

  const [activeSources, newAlerts, toReview, alerts, runs, suppliers, actions, nodes, recentAlertDates] = await Promise.all([
    supabase.from("sources").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("alerts").select("id", { count: "exact", head: true }).eq("status", "nouveau"),
    supabase.from("alerts").select("id", { count: "exact", head: true }).in("status", ["nouveau", "a_examiner"]),
    supabase.from("alerts").select("id, title, severity_label, status, created_at, sources(name, category)").order("created_at", { ascending: false }).limit(5),
    supabase.from("check_runs").select("id, status, started_at, error_message, sources(name)").order("started_at", { ascending: false }).limit(5),
    supabase.from("suppliers").select("vigilance").eq("monitored", true),
    supabase.from("action_plans").select("id, title, status, due_date").in("status", ["a_traiter", "en_cours", "en_attente"]).order("due_date", { ascending: true, nullsFirst: false }).limit(50),
    supabase.from("dependency_nodes").select("id", { count: "exact", head: true }),
    supabase.from("alerts").select("created_at").gte("created_at", since).limit(2000),
  ]);

  const vig = { alerte: 0, surveiller: 0, aucun: 0 };
  suppliers.data?.forEach((s) => (vig[s.vigilance as keyof typeof vig] += 1));
  const openActions = actions.data ?? [];
  const overdue = openActions.filter((a) => isOverdue(a.due_date, a.status)).length;
  const weeks = weeklyCounts((recentAlertDates.data ?? []).map((a) => a.created_at));
  const firstName = profile.full_name?.split(" ")[0];

  return (
    <>
      <Flash error={error === "admin" ? "Cette action est réservée aux administrateurs." : error} ok={ok} />
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">Bonjour{firstName ? ` ${firstName}` : ""}</h1>
          <p className="mt-1 text-sm text-zinc-600">Votre briefing : l&apos;essentiel de la semaine, tous modules confondus, puis le détail de votre veille.</p>
        </div>
        <ButtonLink href="/reporting" variant="secondary">Rapport du mois</ButtonLink>
      </div>

      <BriefingCard items={briefing.items} considered={briefing.considered} />

      {pending && (
        <Card className="mb-6">
          <AutoRefresh seconds={8} />
          <h2 className="font-semibold text-navy-900">Analyse de votre veille en cours…</h2>
          <p className="mt-1 text-sm text-ink-muted">Nous passons en revue les textes officiels des 90 derniers jours selon votre profil ({analysed.count ?? 0} déjà examinés). Cette page se met à jour toute seule.</p>
        </Card>
      )}
      {(analysed.count ?? 0) > 0 && <PrioritiesPanel p={priorities} discarded={discarded.count ?? 0} analysed={analysed.count ?? 0} pending={pending} />}

      <GettingStarted supabase={supabase} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi icon={<IconRadio width={20} height={20} />} tone="bg-brand-50 text-brand-600" label="Événements détectés (30 j)" value={events30.count ?? 0} hint={`${newAlerts.count ?? 0} alerte(s) sur vos sources`} href="/radar" />
        <Kpi icon={<IconAlert width={20} height={20} />} tone="bg-risk-50 text-risk-500" label="Risques élevés ou critiques" value={risks.count ?? 0} hint="rapprochés de vos données" href="/radar" />
        <Kpi icon={<IconBuilding width={20} height={20} />} tone="bg-vigilance-50 text-vigilance-700" label="Fournisseurs exposés" value={exposedSuppliers} hint="correspondance exacte ou forte" href="/donnees?onglet=fournisseurs" />
        <Kpi icon={<IconList width={20} height={20} />} tone="bg-brand-50 text-navy-900" label="Actions ouvertes" value={openActions.length} hint={overdue ? `${overdue} en retard` : undefined} href="/actions" />
        <Kpi icon={<IconNetwork width={20} height={20} />} tone="bg-positive-50 text-positive-700" label="Fournisseurs sous vigilance" value={vig.alerte + vig.surveiller} hint={`${suppliers.data?.length ?? 0} surveillés · ${nodes.count ?? 0} éléments cartographiés`} href="/fournisseurs" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-navy-900">Alertes détectées par semaine</h2>
            <span className="text-xs text-zinc-500">8 dernières semaines</span>
          </div>
          {weeks.some((w) => w.value > 0) ? (
            <WeeklyBars data={weeks} title="Alertes détectées par semaine" />
          ) : (
            <p className="flex h-40 items-center justify-center rounded-lg bg-surface text-sm text-ink-muted">
              Aucune alerte sur les 8 dernières semaines : le graphique se remplira dès les premiers changements détectés.
            </p>
          )}
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-navy-900">Vigilance fournisseurs</h2>
            <Link href="/fournisseurs" className="text-xs font-medium text-brand-600 hover:underline">Voir</Link>
          </div>
          {suppliers.data?.length ? (
            <StatusBars rows={[{ label: "Alerte", value: vig.alerte, tone: "red" }, { label: "À surveiller", value: vig.surveiller, tone: "amber" }, { label: "Aucun signal", value: vig.aucun, tone: "green" }]} />
          ) : (
            <p className="text-sm text-zinc-600">Aucun fournisseur suivi. <Link href="/fournisseurs/nouveau" className="text-brand-600 underline">Ajouter un fournisseur</Link></p>
          )}
          <p className="mt-4 text-xs text-zinc-400">Indicateur fondé sur des données publiques (Sirene, BODACC).</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-navy-900">Dernières alertes</h2>
            <Link href="/alertes" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">Voir toutes les alertes <IconArrow width={14} height={14} /></Link>
          </div>
          {alerts.data?.length ? (
            <ul className="divide-y divide-zinc-100">
              {alerts.data.map((a) => {
                const st = ALERT_STATUS[a.status as AlertStatus];
                const sev = SEVERITY[a.severity_label as keyof typeof SEVERITY];
                const src = a.sources as unknown as { name: string; category: string } | null;
                return (
                  <li key={a.id}>
                    <Link href={`/alertes/${a.id}`} className="-mx-2 flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg px-2 py-3 hover:bg-zinc-50 sm:flex-nowrap">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${a.severity_label === "critique" ? "bg-risk-500" : a.severity_label === "important" ? "bg-vigilance-500" : "bg-brand-400"}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-zinc-900">{a.title}</span>
                        <span className="block text-xs text-zinc-500">{src?.name} · {formatDate(a.created_at)}</span>
                      </span>
                      <span className="flex w-full flex-wrap gap-1.5 pl-5 sm:w-auto sm:shrink-0 sm:justify-end sm:pl-0">
                        {src?.category && <Badge>{src.category}</Badge>}
                        <Badge color={sev.color}>{sev.label}</Badge>
                        <Badge color={st.color}>{st.label}</Badge>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Aucune alerte pour le moment">Lancez une vérification depuis la page d&apos;une source.</EmptyState>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-navy-900">Actions à mener</h2>
              <Link href="/actions" className="text-xs font-medium text-brand-600 hover:underline">Centre d&apos;actions</Link>
            </div>
            {openActions.length ? (
              <ul className="space-y-3">
                {openActions.slice(0, 4).map((a) => {
                  const late = isOverdue(a.due_date, a.status);
                  return (
                    <li key={a.id} className="text-sm">
                      <Link href={`/actions/${a.id}`} className="line-clamp-2 text-zinc-800 hover:text-brand-700">{a.title}</Link>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                        <Badge color={ACTION_STATUS[a.status as keyof typeof ACTION_STATUS].color}>{ACTION_STATUS[a.status as keyof typeof ACTION_STATUS].label}</Badge>
                        {a.due_date ? <span className={late ? "font-medium text-red-700" : ""}>{late ? "En retard · " : ""}{formatDate(a.due_date, false)}</span> : "Sans échéance"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune action ouverte.</p>}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Dernières vérifications</h2>
            {runs.data?.length ? (
              <ul className="space-y-3">
                {runs.data.map((r) => {
                  const res = RUN_RESULT[r.status] ?? RUN_RESULT.running;
                  const src = r.sources as unknown as { name: string } | null;
                  return (
                    <li key={r.id} className="text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-zinc-800">{src?.name ?? "Source"}</span>
                        <Badge color={res.color}>{res.label}</Badge>
                      </div>
                      <p className="text-xs text-zinc-500">{formatDate(r.started_at)}</p>
                      {r.error_message && <p className="mt-1 text-xs text-red-700">{r.error_message}</p>}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-zinc-600">Aucune vérification effectuée.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
