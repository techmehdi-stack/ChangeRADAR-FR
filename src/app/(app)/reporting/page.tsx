import Link from "next/link";
import { Badge, ButtonLink, Card, Flash, PageHeader } from "@/components/ui";
import { StackedBars, StatusBars } from "@/components/charts";
import { PrintButton } from "@/components/print-button";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";
import { ACTION_STATUS, PRIORITY } from "@/lib/impact/labels";
import { CATEGORY_LABEL } from "@/lib/radar/types";
import { isPeriodKind, makePeriod } from "@/lib/reporting/period";
import { buildReport, LEVEL_LABEL, LEVELS, type Level } from "@/lib/reporting/build";

export const metadata = { title: "Reporting" };

const LEVEL_COLOR: Record<Level, "red" | "amber" | "blue" | "gray"> = { critique: "red", eleve: "amber", modere: "blue", faible: "gray" };
const LEVEL_SERIES = [
  { key: "critique", label: "Critique", fill: "fill-risk-500", swatch: "bg-risk-500" },
  { key: "eleve", label: "Élevé", fill: "fill-vigilance-500", swatch: "bg-vigilance-500" },
  { key: "modere", label: "Modéré", fill: "fill-brand-400", swatch: "bg-brand-400" },
  { key: "faible", label: "Faible", fill: "fill-zinc-300", swatch: "bg-zinc-300" },
];
const money = (n: number | null) => (n == null ? "—" : n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }));
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

function Kpi({ label, value, diff, pct, hint, invert }: { label: string; value: number; diff?: number; pct?: number | null; hint?: string; invert?: boolean }) {
  // Hausse défavorable pour les risques (rouge), favorable pour les actions terminées (invert).
  const bad = diff !== undefined && diff !== 0 && (invert ? diff < 0 : diff > 0);
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-navy-900">{value}</p>
      {diff !== undefined && (
        <p className={`mt-1 text-xs ${diff === 0 ? "text-ink-muted" : bad ? "text-risk-700" : "text-positive-700"}`}>
          {diff === 0 ? "Stable" : `${diff > 0 ? "+" : ""}${diff}${pct != null ? ` (${pct > 0 ? "+" : ""}${pct} %)` : ""}`} vs période précédente
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </Card>
  );
}

export default async function ReportingPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const kind = isPeriodKind(one(sp.periode)) ? (one(sp.periode) as "semaine" | "mois") : "semaine";
  const period = makePeriod(kind, one(sp.date), today());
  const r = await buildReport(supabase, profile.organization_id, period, today());
  const qs = (extra: Record<string, string>) => `?${new URLSearchParams({ periode: kind, date: period.start, ...extra })}`;
  const k = r.kpis;

  return (
    <>
      <PageHeader
        title="Reporting"
        description="Synthèses hebdomadaires et mensuelles calculées sur vos données : évolution des risques, fournisseurs exposés, événements prioritaires et actions."
        actions={
          <>
            <ButtonLink variant="secondary" href={`/reporting/export${qs({ format: "xlsx" })}`} prefetch={false}>Excel</ButtonLink>
            <ButtonLink variant="secondary" href={`/reporting/export${qs({ format: "pdf" })}`} prefetch={false}>PDF</ButtonLink>
            <PrintButton label="Imprimer" />
          </>
        }
      />
      <Flash error={error} ok={ok} />

      <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <nav className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5" aria-label="Type de synthèse">
          {(["semaine", "mois"] as const).map((p) => (
            <Link key={p} href={`/reporting?periode=${p}`} aria-current={kind === p ? "page" : undefined} className={`rounded-md px-3 py-1.5 text-sm ${kind === p ? "bg-navy-900 text-white" : "text-zinc-700 hover:bg-zinc-50"}`}>
              {p === "semaine" ? "Hebdomadaire" : "Mensuelle"}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={`/reporting?periode=${kind}&date=${period.prevRef}`} className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm hover:bg-zinc-50" aria-label="Période précédente">←</Link>
          <span className="text-sm font-medium text-navy-900">{period.label}</span>
          {period.next ? <Link href={`/reporting?periode=${kind}&date=${period.next}`} className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm hover:bg-zinc-50" aria-label="Période suivante">→</Link> : <span className="px-2.5 text-sm text-zinc-300" aria-hidden="true">→</span>}
        </div>
      </div>
      <p className="mb-4 hidden text-sm print:block">{r.organization} — {period.label}</p>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Événements analysés" value={k.analysed.value} diff={k.analysed.diff} pct={k.analysed.pct} />
        <Kpi label="Risques élevés ou critiques" value={k.highCritical.value} diff={k.highCritical.diff} pct={k.highCritical.pct} />
        <Kpi label="Fournisseurs exposés" value={k.exposedSuppliers} hint="Rapprochés d'un événement modéré ou plus" />
        <Kpi label="Alertes des sources" value={k.newAlerts.value} diff={k.newAlerts.diff} pct={k.newAlerts.pct} />
        <Kpi label="Actions créées" value={k.actionsCreated.value} diff={k.actionsCreated.diff} pct={k.actionsCreated.pct} invert />
        <Kpi label="Actions terminées" value={k.actionsCompleted.value} diff={k.actionsCompleted.diff} pct={k.actionsCompleted.pct} invert />
        <Kpi label="Actions ouvertes" value={k.openActions} hint="À la date d'aujourd'hui" />
        <Kpi label="Actions en retard" value={k.overdueActions} hint="À la date d'aujourd'hui" />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">Évolution des risques</h2>
          <StackedBars data={r.evolution} series={LEVEL_SERIES} unit="événement(s) analysé(s)" title={`Événements analysés par niveau d'impact, ${kind === "semaine" ? "8 dernières semaines" : "6 derniers mois"}`} />
          <p className="mt-2 text-xs text-ink-muted">{kind === "semaine" ? "8 dernières semaines" : "6 derniers mois"}, par date de publication.</p>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">Répartition sur la période</h2>
          <StatusBars rows={[
            { label: "Critique ou élevé", value: r.levels.critique + r.levels.eleve, tone: "red" },
            { label: "Modéré", value: r.levels.modere, tone: "amber" },
            { label: "Faible", value: r.levels.faible, tone: "green" },
          ]} />
          {r.categories.length > 0 && (
            <ul className="mt-5 space-y-1 text-sm">
              {r.categories.map((c) => <li key={c.category} className="flex justify-between"><span className="text-zinc-700">{CATEGORY_LABEL[c.category as keyof typeof CATEGORY_LABEL] ?? c.category}</span><span className="font-medium tabular-nums">{c.count}</span></li>)}
            </ul>
          )}
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-0">
          <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold text-navy-900">Événements prioritaires</h2>
          {r.events.length ? (
            <ul className="divide-y divide-zinc-100">
              {r.events.slice(0, 10).map((e) => (
                <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                  <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums">{e.score}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/radar/${e.id}`} className="line-clamp-2 text-sm text-navy-900 hover:underline">{e.title}</Link>
                    <p className="text-xs text-ink-muted">{CATEGORY_LABEL[e.category as keyof typeof CATEGORY_LABEL] ?? e.category} · {formatDate(e.published_at, false)}</p>
                  </div>
                  <Badge color={LEVEL_COLOR[e.level]}>{LEVEL_LABEL[e.level]}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-4 text-sm text-ink-muted">Aucun événement analysé sur la période.</p>}
        </Card>

        <Card className="p-0">
          <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold text-navy-900">Fournisseurs exposés</h2>
          {r.suppliers.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-ink-muted"><tr><th className="px-5 py-2 font-medium">Fournisseur</th><th className="px-2 py-2 font-medium">Événements</th><th className="px-2 py-2 font-medium">Niveau max.</th><th className="px-5 py-2 text-right font-medium">Achats annuels</th></tr></thead>
                <tbody className="divide-y divide-zinc-100">
                  {r.suppliers.slice(0, 12).map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-2"><Link href={`/fournisseurs/${s.id}`} className="text-navy-900 hover:underline">{s.name}</Link>{s.country && <span className="ml-1 text-xs text-ink-muted">{s.country}</span>}</td>
                      <td className="px-2 py-2 tabular-nums">{s.events}</td>
                      <td className="px-2 py-2"><Badge color={LEVEL_COLOR[s.maxLevel]}>{LEVEL_LABEL[s.maxLevel]} · {s.maxScore}</Badge></td>
                      <td className="px-5 py-2 text-right tabular-nums">{money(s.annual)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="px-5 py-4 text-sm text-ink-muted">Aucun fournisseur rapproché d&apos;un événement modéré ou plus sur la période.</p>}
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-0">
          <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold text-navy-900">Actions en retard <span className="text-sm font-normal text-ink-muted">({r.overdue.length})</span></h2>
          {r.overdue.length ? (
            <ul className="divide-y divide-zinc-100">
              {r.overdue.slice(0, 10).map((a) => (
                <li key={a.id} className="px-5 py-3 text-sm">
                  <Link href={`/actions/${a.id}`} className="text-navy-900 hover:underline">{a.title}</Link>
                  <p className="text-xs text-ink-muted">Échéance {formatDate(a.due_date!, false)} · {a.owner} · {ACTION_STATUS[a.status as keyof typeof ACTION_STATUS]?.label} · priorité {PRIORITY[a.priority as keyof typeof PRIORITY]?.label.toLowerCase()}</p>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-4 text-sm text-ink-muted">Aucune action en retard.</p>}
        </Card>
        <Card className="p-0">
          <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold text-navy-900">Signaux fournisseurs de la période <span className="text-sm font-normal text-ink-muted">({r.signals.length})</span></h2>
          {r.signals.length ? (
            <ul className="divide-y divide-zinc-100">
              {r.signals.slice(0, 10).map((s, i) => (
                <li key={i} className="px-5 py-3 text-sm"><span className="font-medium">{s.supplier}</span> — {s.title}<p className="text-xs text-ink-muted">{formatDate(s.date, false)} · {s.severity}</p></li>
              ))}
            </ul>
          ) : <p className="px-5 py-4 text-sm text-ink-muted">Aucun signal de santé financière (BODACC, Sirene) sur la période pour les fournisseurs surveillés.</p>}
        </Card>
      </div>

      <Card className="text-xs text-ink-muted">
        <p className="mb-1 font-medium text-zinc-700">Méthode et limites</p>
        <ul className="ml-4 list-disc space-y-0.5">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        <p className="mt-2">Rapport généré le {formatDate(r.generatedAt)} à partir des données de {r.organization}.</p>
      </Card>
    </>
  );
}
