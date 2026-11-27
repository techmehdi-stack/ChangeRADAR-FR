import Link from "next/link";
import { clip, DESCRIPTION_MAX, priceTitle } from "@/lib/seo-text";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PriceChart, PublicShell, TrialCta } from "@/components/public-shell";
import { MATERIALS, isDestatis, isEc, sourceOf } from "@/lib/prices/catalog";
import { SOURCE_LABEL, loadMaterial, materialBySlug, materialSlug, monthLabel, pctLabel } from "@/lib/public-pages";

type Params = { params: Promise<{ matiere: string }> };

/**
 * Titres et encadrés propres à quelques matières (27/11/2026, Search Console) : pages déjà en 1re page de Google sur des
 * recherches « cours du carton à la tonne 2026 », « valeur de l'étain 2026 ». Le titre reprend ces mots sans promettre un
 * prix à la tonne que la source ne publie pas : l'encadré explique comment passer de l'indice au prix à la tonne.
 */
const year = () => new Date().getUTCFullYear();
const PAGE_EXTRA: Record<string, { title: () => string; description?: () => string; heading: string; text: string[] }> = {
  papier_carton: {
    title: () => `Cours du papier et du carton ${year()} : indice`,
    description: () => `Cours du papier et du carton en ${year()} : indice officiel INSEE, variation sur 3 et 12 mois, courbe sur deux ans et passage au prix à la tonne.`,
    heading: "Cours du papier et du carton à la tonne",
    text: [
      "L'INSEE ne publie pas de prix à la tonne pour le papier et le carton : l'indice ci-dessus (base 100 en 2021) mesure l'évolution des prix de vente des producteurs français. Le prix à la tonne dépend de la sorte (kraft, carton recyclé, papier couché…), du grammage et du volume commandé, et se négocie avec chaque fournisseur.",
      "Pour suivre votre propre prix, appliquez-lui la variation de l'indice : un carton acheté 800 € la tonne quand l'indice valait 100 revient à 760 € la tonne si l'indice descend à 95, et à 840 € s'il monte à 105. C'est le principe d'une clause de révision de prix.",
    ],
  },
  etain: {
    title: () => `Cours de l'étain ${year()} : valeur et évolution`,
    description: () => `Cours de l'étain en ${year()} : dernier relevé officiel (INSEE, cours LME en euros), variation sur 3 et 12 mois, courbe sur deux ans.`,
    heading: "Valeur de l'étain à la tonne",
    text: [
      "L'étain se négocie au London Metal Exchange (LME), en dollars américains par tonne. La série ci-dessus est le cours publié chaque mois par l'INSEE, converti en euros et exprimé en indice : elle donne l'évolution officielle de la valeur de l'étain, la référence habituelle pour réviser un contrat d'achat (soudure, brasure, étamage).",
      "Pour la valeur du jour à la tonne, il faut consulter le cours au comptant du LME. Pour un contrat, mieux vaut s'appuyer sur la série mensuelle de l'INSEE : elle est publique, stable et ne change pas après publication.",
    ],
  },
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const m = materialBySlug((await params).matiere);
  if (!m) return {};
  const extra = PAGE_EXTRA[m.id];
  return {
    title: extra?.title() ?? priceTitle(m.label),
    description: extra?.description ? clip(extra.description(), DESCRIPTION_MAX) : clip(`${m.label} : dernier relevé, variation sur 3 et 12 mois, courbe sur deux ans et textes officiels qui font bouger le prix. Source : ${sourceOf(m.idbank).label}.`, DESCRIPTION_MAX),
    alternates: { canonical: `/prix/${materialSlug(m)}` },
  };
}

const num = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v >= 1000 ? 0 : 1 });
const tone = (v: number | null) => (v == null ? "text-zinc-500" : v > 0 ? "text-risk-700" : v < 0 ? "text-positive-700" : "text-zinc-600");

/** Unité lisible : les codes bruts des sources (« CENT_US », « EUROS », « 2021=100 ») ne s'affichent jamais tels quels. */
function unitLabel(unit: string | null | undefined): string | null {
  if (!unit) return null;
  const u = unit.trim().toUpperCase();
  const known: Record<string, string> = { EUROS: "€", EUR: "€", USD: "$ US", CENT_US: "cents US", "2021=100": "(base 100 en 2021)", "2015=100": "(base 100 en 2015)", "EUR/T": "€ la tonne" };
  if (known[u]) return known[u];
  const base = u.match(/^(\d{4})=100$/);
  return base ? `(base 100 en ${base[1]})` : unit.replace(/_/g, " ").toLowerCase();
}

/** Devise d'un cours INSEE, dite en toutes lettres (le cours n'est pas toujours converti en euros). */
function currency(unit: string | null | undefined): string {
  const u = (unit ?? "").toUpperCase();
  return u.startsWith("EUR") ? "exprimé en euros" : u === "USD" || u === "CENT_US" ? "exprimé en dollars américains, tel que publié" : "dans l'unité publiée par l'INSEE";
}

/** « en hausse de 10,3 % », « en baisse de 2 % », « stable » : la variation dite en mots. */
function trend(p: number | null): string | null {
  if (p == null) return null;
  const abs = Math.abs(p).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return p > 0 ? `en hausse de ${abs} %` : p < 0 ? `en baisse de ${abs} %` : "stable";
}

/**
 * Réponse en une phrase (15/11/2026, audit SEO) : la valeur, la date et les variations écrites en toutes lettres en haut de
 * page. C'est la phrase que Google et les assistants d'IA reprennent quand on leur demande « prix du cuivre aujourd'hui ».
 */
function answer(label: string, period: string | null, value: string, unit: string | null, pct3: number | null, pct12: number | null, source: string): string {
  const t3 = trend(pct3), t12 = trend(pct12);
  // « en hausse de 6,8 % sur 3 mois et de 48,3 % sur un an » : le sens n'est répété que s'il change.
  const sameWay = t3 && t12 && t3 !== "stable" && t12 !== "stable" && t3.split(" de ")[0] === t12.split(" de ")[0];
  const evo = t3 && t12 ? `, ${t3} sur 3 mois et ${sameWay ? `de ${t12.split(" de ")[1]}` : t12} sur un an` : t3 ? `, ${t3} sur 3 mois` : t12 ? `, ${t12} sur un an` : "";
  return `${label} : ${value}${unit ? ` ${unit}` : ""} en ${monthLabel(period)}${evo} (source : ${source}).`;
}

function what(idbank: string, kind: "cours" | "indice", unit?: string | null) {
  if (isEc(idbank)) return "Prix de marché hebdomadaire relevé par la Commission européenne sur les places françaises, en euros la tonne.";
  if (isDestatis(idbank)) return "Indice des prix de production allemand (office statistique fédéral Destatis, base 100 en 2021) : un bon repère européen quand l'INSEE ne publie pas la matière séparément.";
  return kind === "cours"
    ? `Cours mondial publié chaque mois par l'INSEE (prix des matières premières importées), ${currency(unit)}.`
    : "Indice des prix de production de l'industrie française publié chaque mois par l'INSEE (base 100 en 2021) : il suit l'évolution des prix de vente des producteurs.";
}

export default async function MaterialPricePage({ params }: Params) {
  const m = materialBySlug((await params).matiere);
  if (!m) notFound();
  const { view, texts } = await loadMaterial(m);
  const src = sourceOf(m.idbank);
  const s = view?.series;
  const v = view?.variation ?? { pct3: null, pct12: null };
  const siblings = MATERIALS.filter((x) => x.group === m.group && x.id !== m.id);

  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/prix", label: "Prix des matières" }, { label: m.label }]}>
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{m.group}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900">{m.label} : évolution du prix</h1>
      {s?.lastValue != null && (
        <p className="mt-3 max-w-3xl text-lg text-navy-900">
          {answer(m.label, s.lastPeriod, num(s.lastValue), unitLabel(s.unit), v.pct3, v.pct12, src.label)}
        </p>
      )}
      <p className="mt-3 max-w-3xl text-zinc-600">{what(m.idbank, m.kind, s?.unit)}</p>

      {s?.lastValue != null ? (
        <>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-200 p-4"><dt className="text-sm text-zinc-500">Dernier relevé ({monthLabel(s.lastPeriod)})</dt><dd className="mt-1 text-2xl font-semibold text-navy-900">{num(s.lastValue)}{unitLabel(s.unit) ? <span className="ml-1 text-sm font-normal text-zinc-500">{unitLabel(s.unit)}</span> : null}</dd></div>
            <div className="rounded-xl border border-zinc-200 p-4"><dt className="text-sm text-zinc-500">Sur 3 mois</dt><dd className={`mt-1 text-2xl font-semibold ${tone(v.pct3)}`}>{pctLabel(v.pct3)}</dd></div>
            <div className="rounded-xl border border-zinc-200 p-4"><dt className="text-sm text-zinc-500">Sur 12 mois</dt><dd className={`mt-1 text-2xl font-semibold ${tone(v.pct12)}`}>{pctLabel(v.pct12)}</dd></div>
          </dl>
          {s.stopped && <p className="mt-3 text-sm text-vigilance-700">Cette série n&apos;est plus mise à jour par sa source.</p>}
          <PriceChart points={view!.points} label={m.label} />
          <h2 className="mt-8 text-xl font-semibold text-navy-900">Derniers relevés</h2>
          <table className="mt-3 w-full max-w-md text-sm">
            <thead><tr className="border-b border-zinc-200 text-left text-zinc-500"><th className="py-2 font-medium">Période</th><th className="py-2 text-right font-medium">Valeur</th></tr></thead>
            <tbody>
              {view!.points.slice(-12).reverse().map((p) => (
                <tr key={p.period} className="border-b border-zinc-100">
                  <td className="py-1.5 capitalize">{isEc(m.idbank) ? new Date(`${p.period}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : monthLabel(p.period)}</td>
                  <td className="py-1.5 text-right tabular-nums">{num(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="mt-6 rounded-lg bg-zinc-50 px-4 py-3 text-sm text-zinc-600">Données en cours de collecte : revenez dans quelques jours.</p>
      )}

      {PAGE_EXTRA[m.id] && (
        <section className="mt-10 max-w-3xl">
          <h2 className="text-xl font-semibold text-navy-900">{PAGE_EXTRA[m.id].heading}</h2>
          {PAGE_EXTRA[m.id].text.map((t) => <p key={t.slice(0, 24)} className="mt-3 text-zinc-700">{t}</p>)}
          <p className="mt-3 text-sm text-zinc-700">
            <Link href={`/outils/revision-prix?indice=${m.id}`} className="font-medium text-brand-700 hover:underline">Calculer un prix révisé</Link>
            {" · "}
            <Link href="/guides/formule-revision-prix-indice-insee" className="font-medium text-brand-700 hover:underline">Guide de la formule de révision des prix</Link>
          </p>
        </section>
      )}

      {!!view?.drivers.length && (
        <>
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Ce qui pèse sur ce prix</h2>
          <p className="mt-1 text-sm text-zinc-500">Coûts amont habituels (indicatif), variation sur 3 mois.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {view.drivers.map((d) => {
              const dm = MATERIALS.find((x) => x.id === d.id);
              return (
                <li key={d.id} className="flex justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                  {dm ? <Link href={`/prix/${materialSlug(dm)}`} className="text-brand-700 hover:underline">{d.label}</Link> : d.label}
                  <span className={tone(d.variation.pct3)}>{pctLabel(d.variation.pct3)}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {!!texts.length && (
        <>
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Textes officiels récents qui citent cette matière</h2>
          <p className="mt-1 text-sm text-zinc-500">Droits de douane, mesures antidumping, sanctions : ce qui peut faire bouger le prix.</p>
          <ul className="mt-3 space-y-3">
            {texts.map((t) => (
              <li key={t.id} className="text-sm">
                <a href={t.source_url} target="_blank" rel="noopener noreferrer" className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{t.title}</a>
                <span className="block text-xs text-zinc-500">{SOURCE_LABEL[t.source_id]}{t.published_at ? ` · ${new Date(`${t.published_at}T00:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" })}` : ""}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {s?.lastValue != null && (
        <p className="mt-8 text-sm text-zinc-700">
          Un contrat indexé sur cet indice ? <Link href={`/outils/revision-prix?indice=${m.id}`} className="font-medium text-brand-700 hover:underline">Calculez le prix révisé</Link> avec les valeurs officielles.
        </p>
      )}

      <TrialCta title="Soyez prévenu quand le prix de vos matières bouge" text="ShiftScope suit chaque mois le prix des matières que vous achetez, vous signale toute variation de plus de 10 % sur 3 mois et relie chaque hausse aux textes officiels et à l'actualité de vos fournisseurs." />

      {!!siblings.length && (
        <>
          <h2 className="mt-10 text-lg font-semibold text-navy-900">Autres prix : {m.group.toLowerCase()}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {siblings.map((x) => (
              <li key={x.id}><Link href={`/prix/${materialSlug(x)}`} className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-brand-300 hover:text-brand-700">{x.label}</Link></li>
            ))}
          </ul>
        </>
      )}

      <p className="mt-10 text-xs text-zinc-500">
        Source : <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline">{src.label}</a> · {src.licence}. Un indice donne une tendance, pas le prix négocié avec vos fournisseurs.
      </p>
    </PublicShell>
  );
}
