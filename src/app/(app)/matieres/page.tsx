import Link from "next/link";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { MATERIALS, MATERIAL_BY_ID, isDestatis, isEc, sourceOf } from "@/lib/prices/catalog";
import { CATEGORY_LABEL, type EventCategory } from "@/lib/radar/types";
import { loadPress, type PressItem } from "@/lib/press/store";
import { loadPatents } from "@/lib/patents/store";
import type { Patent } from "@/lib/patents/epo";
import { ALERT_PCT, loadMaterialViews, matchMaterials, purchaseTermsOf, type MaterialView } from "@/lib/prices/store";

export const metadata = { title: "Prix des matières" };

/** Origine du texte, affichée devant la catégorie. */
const ORIGIN: Record<string, string> = { federal_register: "États-Unis · ", eurlex: "Union européenne · ", legifrance: "France · " };
const num = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v >= 1000 ? 0 : 1 });
const month = (p: string | null) => (p ? new Date(`${p}T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }) : "—");

/** Variation : une hausse renchérit vos achats (rouge), une baisse les allège (vert). */
function Change({ label, pct }: { label: string; pct: number | null }) {
  if (pct === null) return <span className="text-xs text-ink-muted">{label} : —</span>;
  const strong = Math.abs(pct) >= ALERT_PCT;
  const tone = pct > 0 ? (strong ? "text-risk-700 font-semibold" : "text-risk-700") : pct < 0 ? (strong ? "text-positive-700 font-semibold" : "text-positive-700") : "text-ink-muted";
  return <span className={`text-xs ${tone}`}>{label} : {pct > 0 ? "+" : ""}{pct.toLocaleString("fr-FR")} %</span>;
}

/** Courbe des 24 derniers mois, sans axe (tendance seulement ; les valeurs exactes sont écrites à côté). */
function Sparkline({ points, label }: { points: MaterialView["points"]; label: string }) {
  // Séries hebdomadaires (céréales) : 52 dernières semaines ; mensuelles : 24 derniers mois.
  const pts = points.length > 40 ? points.slice(-52) : points.slice(-24);
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals), w = 160, h = 40;
  const xy = pts.map((p, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 4 - ((p.value - min) / (max - min || 1)) * (h - 8)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={`${label} : de ${num(vals[0])} à ${num(vals.at(-1)!)} sur ${pts.length} relevés`} className="text-navy-700">
      <polyline points={xy} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const PRESS_SOURCE: Record<string, string> = { gdelt: "via GDELT Project", newsapi_ai: "via NewsAPI.ai", newsdata: "via NewsData.io", commission_ue: "Commission européenne, CC BY 4.0", eia: "EIA, domaine public" };

/** Presse NON vérifiée : titre, média, date et lien uniquement ; jamais d'alerte ni d'effet sur un score. */
function PressBlock({ items }: { items: PressItem[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 border-t border-slate-100 pt-2">
      <p className="text-xs font-medium text-slate-700">Actualité <span className="font-normal text-vigilance-700">(presse, non vérifiée)</span></p>
      <ul className="mt-1 space-y-1">
        {items.map((a) => (
          <li key={a.url} className="text-xs">
            <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="line-clamp-2 text-slate-800 underline decoration-slate-300 hover:text-brand-700">{a.title}</a>
            <span className="text-ink-muted">{a.domain ?? ""} · {new Date(a.seen_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} · {PRESS_SOURCE[a.source] ?? a.source}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Brevets publiés (Office européen des brevets) : signal d'innovation, sans effet sur les alertes. */
function PatentBlock({ items }: { items: Patent[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 border-t border-slate-100 pt-2">
      <p className="text-xs font-medium text-slate-700">Innovation : brevets récents</p>
      <ul className="mt-1 space-y-1">
        {items.map((p) => (
          <li key={p.pub_number} className="text-xs">
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="line-clamp-2 text-slate-800 underline decoration-slate-300 hover:text-brand-700">{p.title}</a>
            <span className="text-ink-muted">{p.applicants.slice(0, 2).join(", ") || "Déposant non indiqué"} · {p.pub_number} · {new Date(p.pub_date).toLocaleDateString("fr-FR")} · Office européen des brevets</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MaterialCard({ v, press, patents = [] }: { v: MaterialView; press: PressItem[]; patents?: Patent[] }) {
  const s = v.series;
  return (
    <Card className="h-full">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{v.material.group} · {isEc(v.material.idbank) ? "prix de marché hebdomadaire" : v.material.kind === "cours" ? "cours mondial" : isDestatis(v.material.idbank) ? "prix Allemagne, base 100 en 2021" : "prix France, base 100 en 2021"}</p>
          <h3 className="font-semibold text-navy-900">{v.material.label}</h3>
        </div>
        {v.variation.pct3 !== null && Math.abs(v.variation.pct3) >= ALERT_PCT && <Badge color={v.variation.pct3 > 0 ? "red" : "green"}>{v.variation.pct3 > 0 ? "Forte hausse" : "Forte baisse"}</Badge>}
      </div>
      {s?.lastValue != null ? (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-semibold tabular-nums text-navy-900">{num(s.lastValue)}</p>
            <p className="text-xs text-ink-muted">{isEc(v.material.idbank) && s.lastPeriod ? `semaine du ${new Date(`${s.lastPeriod}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })}` : month(s.lastPeriod)}</p>
            <p className="mt-1 flex gap-3"><Change label="3 mois" pct={v.variation.pct3} /><Change label="12 mois" pct={v.variation.pct12} /></p>
          </div>
          <Sparkline points={v.points} label={v.material.label} />
        </div>
      ) : <p className="mt-3 text-sm text-ink-muted">Série pas encore collectée.</p>}
      {v.material.parent && MATERIAL_BY_ID[v.material.parent] && <p className="mt-2 text-xs text-ink-muted">Sous-famille de : {MATERIAL_BY_ID[v.material.parent].label}</p>}
      {v.drivers.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-2">
          <p className="text-xs font-medium text-slate-700">Coûts amont habituels <span className="font-normal text-ink-muted">(indicatif)</span></p>
          <ul className="mt-1 space-y-0.5">
            {v.drivers.map((d) => <li key={d.id} className="flex flex-wrap justify-between gap-x-2 text-xs"><span className="text-slate-700">{d.label}</span><Change label="3 mois" pct={d.variation.pct3} /></li>)}
          </ul>
        </div>
      )}
      {v.events.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-2">
          <p className="text-xs font-medium text-slate-700">Événements récents qui peuvent peser sur ce prix</p>
          <ul className="mt-1 space-y-1">
            {v.events.map((e) => (
              <li key={e.id} className="text-xs">
                <Link href={`/radar/${e.id}`} className="line-clamp-2 text-brand-700 hover:underline">{e.title}</Link>
                <span className="text-ink-muted">{ORIGIN[e.source_id ?? ""] ?? ""}{CATEGORY_LABEL[e.category as EventCategory] ?? e.category} · {e.published_at ? new Date(`${e.published_at}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <PressBlock items={press} />
      <PatentBlock items={patents} />
      <p className="mt-3 text-xs text-ink-muted">{v.reason}</p>
      <p className="mt-1 text-[11px] text-ink-muted">
        Source : <a href={sourceOf(v.material.idbank).url} target="_blank" rel="noopener noreferrer" className="underline">{sourceOf(v.material.idbank).label}</a> — {sourceOf(v.material.idbank).licence}{s?.stopped ? " — série arrêtée" : ""}
      </p>
    </Card>
  );
}

export default async function MaterialsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const showAll = sp.toutes === "1";
  const { supabase } = await requireProfile();
  const { data: org } = await supabase.from("organizations").select("industry").single();
  const terms = await purchaseTermsOf(supabase);
  const matches = showAll ? MATERIALS.map((m) => ({ material: m, reason: "Catalogue complet", via: "secteur" as const })) : matchMaterials(terms, org?.industry ?? null);
  const views = (await loadMaterialViews(supabase, matches, true)).sort((a, b) => Math.abs(b.variation.pct3 ?? 0) - Math.abs(a.variation.pct3 ?? 0));
  const viaPurchases = matches.some((m) => m.via === "achats");
  const [press, patents] = await Promise.all([loadPress(supabase, views.map((v) => v.material.id)), loadPatents(supabase, views.map((v) => v.material.id))]);

  return (
    <>
      <PageHeader title="Prix des matières" description="Cours mondiaux et prix de production publiés chaque mois par l'INSEE, pour les matières qui pèsent sur vos achats." />
      <p className="mb-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-ink-muted">
        {showAll ? "Toutes les matières suivies par ChangeRadar." : viaPurchases
          ? "Matières reconnues dans vos familles d'achats, articles et fournisseurs."
          : <>Matières courantes de votre secteur{org?.industry ? ` (${org.industry})` : ""}. <Link href="/donnees/importer" className="text-brand-600 underline">Importez vos familles d&apos;achats</Link> pour ne suivre que les vôtres.</>}
        {" "}Les indices donnent une tendance, pas le prix négocié avec vos fournisseurs. Le PVC vient de l&apos;INSEE ; les autres polymères (PE, PP, PS et ABS, PET, PC, PA…) de l&apos;office statistique allemand Destatis, faute de série française : un bon repère européen, pas un prix français.
        La rubrique « Actualité » reprend des titres de presse (GDELT Project) et des communiqués officiels (Commission européenne, EIA) sans les vérifier : elle ne déclenche aucune alerte. La presse spécialisée payante n&apos;y figure pas. Une variation de plus de {ALERT_PCT} % sur 3 mois est signalée dans le résumé du lundi.
        {" "}{showAll ? <Link href="/matieres" className="text-brand-600 underline">Revenir à mes matières</Link> : <Link href="/matieres?toutes=1" className="text-brand-600 underline">Voir toutes les matières ({MATERIALS.length})</Link>}
      </p>
      {views.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{views.map((v) => <li key={v.material.id}><MaterialCard v={v} press={press[v.material.id] ?? []} patents={patents[v.material.id] ?? []} /></li>)}</ul>
      ) : <p className="text-sm text-ink-muted">Renseignez votre secteur dans Paramètres, ou importez vos familles d&apos;achats, pour voir les matières qui vous concernent.</p>}
    </>
  );
}
