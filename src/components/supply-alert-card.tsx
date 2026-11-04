import Link from "next/link";
import { createAction } from "@/app/actions/action-center";
import { Badge, Button, Card } from "@/components/ui";
import { LEVEL_BADGE } from "@/lib/supplier-intel/labels";
import type { Alert } from "@/lib/supply-alerts/engine";
import type { Brief } from "@/lib/supply-alerts/ai";

const frDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });
const num = (n: number) => Math.round(n).toLocaleString("fr-FR");
const PRIORITY = { critique: "critique", eleve: "haute", modere: "moyenne", faible: "basse" } as const;
const TYPE: Record<Alert["type"], string> = { securiser: "Sécuriser", anticiper: "Anticiper", negocier: "Négocier", completer: "À compléter" };

function Metric({ label, value, tone }: { label: string; value: string; tone?: "risk" }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={`text-base font-semibold ${tone === "risk" ? "text-risk-700" : "text-navy-900"}`}>{value}</dd>
    </div>
  );
}

export function SupplyAlertCard({ a, brief }: { a: Alert; brief?: { brief: Brief; model: string } }) {
  const level = LEVEL_BADGE[a.level];
  const short = a.coverageDays != null && a.leadDays != null && a.coverageDays < a.leadDays;
  const press = a.market?.press.slice(0, 2) ?? [];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <Badge color={level.color}>{level.label}</Badge>
        <Badge>{TYPE[a.type]}</Badge>
        <h3 className="min-w-0 font-semibold text-navy-900">{a.title}</h3>
      </div>
      {(a.coverageDays != null || a.toSecure) && (
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {a.coverageDays != null && <Metric label="Couverture" value={`${num(a.coverageDays)} jours`} tone={short ? "risk" : undefined} />}
          {a.leadDays != null && <Metric label="Délai" value={`${a.leadDays} jours`} />}
          {a.orderBy ? <Metric label="Commander avant le" value={frDate(a.orderBy)} /> : a.stockoutOn && <Metric label="Rupture possible vers" value={frDate(a.stockoutOn)} tone={short ? "risk" : undefined} />}
          {a.toSecure && <Metric label="À sécuriser" value={`${num(a.toSecure.quantity)}${a.toSecure.unit ? ` ${a.toSecure.unit}` : ""}`} />}
        </dl>
      )}
      <p className="mt-3 text-sm text-slate-800"><span className="font-medium">À faire : </span>{a.action}</p>
      {a.monthlyImpact != null && <p className="mt-1 text-sm text-slate-700">Si la hausse de l&apos;indice se répercutait entièrement : environ {num(a.monthlyImpact)} € de plus par mois sur cet article.</p>}

      {brief && (
        <div className="mt-3 rounded-lg border border-brand-100 bg-brand-50/40 p-3 text-sm text-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Analyse IA, à partir des faits ci-dessous</p>
          <p className="mt-1">{brief.brief.synthese}</p>
          <p className="mt-1">{brief.brief.pourquoi_maintenant}</p>
          {brief.brief.options.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {brief.brief.options.map((o) => <li key={o.action}><span className="font-medium">{o.action}</span> : {o.avantage} Limite : {o.limite}</li>)}
            </ul>
          )}
          {brief.brief.a_verifier.length > 0 && <p className="mt-2 text-xs text-ink-muted">À vérifier : {brief.brief.a_verifier.join(" ; ")}</p>}
        </div>
      )}

      <details className="mt-3 text-sm" open={!brief && (a.level === "critique" || a.level === "eleve")}>
        <summary className="cursor-pointer font-medium text-brand-700">Pourquoi cette alerte</summary>
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-slate-700">{a.facts.map((f) => <li key={f}>{f}</li>)}</ul>
        {a.market?.official.slice(0, 2).map((e) => <p key={e.id} className="mt-1"><Link href={`/radar/${e.id}`} className="text-brand-700 underline">Voir le texte officiel</Link></p>)}
        {press.length > 0 && a.facts.some((f) => f.startsWith("Presse")) && (
          <ul className="mt-2 space-y-1 text-xs">
            {press.map((p) => <li key={p.url}><a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="text-slate-800 underline decoration-slate-300 hover:text-brand-700">{p.title}</a> <span className="text-ink-muted">{p.domain ?? ""}</span></li>)}
          </ul>
        )}
        {a.caveats.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-ink-muted">{a.caveats.map((c) => <li key={c}>{c}</li>)}</ul>}
      </details>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {a.level !== "faible" && (
          <form action={createAction}>
            <input type="hidden" name="return_to" value="/alertes-achats" />
            <input type="hidden" name="title" value={a.title.slice(0, 300)} />
            <input type="hidden" name="description" value={[a.action, ...a.facts].join("\n").slice(0, 4000)} />
            <input type="hidden" name="priority" value={PRIORITY[a.level]} />
            {a.productId && <input type="hidden" name="product_id" value={a.productId} />}
            {a.orderBy && <input type="hidden" name="due_date" value={a.orderBy} />}
            <Button type="submit" variant="secondary">Créer une action</Button>
          </form>
        )}
        {a.market && <Link href="/matieres" className="text-sm text-brand-700 hover:underline">Voir la matière</Link>}
      </div>
    </Card>
  );
}
