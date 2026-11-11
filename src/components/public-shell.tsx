import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { JsonLd } from "./json-ld";
import { breadcrumbLd, siteBase } from "@/lib/structured-data";

/** Gabarit des pages publiques (prix des matières, veille par thème) : en-tête, fil d'Ariane, appel à l'essai, pied. */
export function PublicShell({ crumbs, children }: { crumbs: Array<{ href?: string; label: string }>; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/"><Logo /></Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm text-zinc-600" aria-label="Pages publiques">
            <Link href="/prix" className="hover:text-brand-700">Prix des matières</Link>
            <Link href="/veille-reglementaire" className="hover:text-brand-700">Veille réglementaire</Link>
            <Link href="/guides" className="hover:text-brand-700">Guides</Link>
            <Link href="/logiciel-veille-reglementaire" className="hover:text-brand-700">Logiciel</Link>
            <Link href="/inscription" className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-500">Essai gratuit</Link>
          </nav>
        </div>
      </header>
      <JsonLd graph={[breadcrumbLd(siteBase(), crumbs)]} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <nav aria-label="Fil d'Ariane" className="mb-4 text-sm text-zinc-500">
          <ol className="flex flex-wrap gap-1">
            {crumbs.map((c, i) => (
              <li key={i} className="flex gap-1">
                {i > 0 && <span aria-hidden="true">›</span>}
                {c.href ? <Link href={c.href} className="hover:text-brand-700">{c.label}</Link> : <span aria-current="page" className="text-zinc-700">{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        {children}
      </main>
      <footer className="border-t border-zinc-200 bg-zinc-50">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-xl">Informations publiques, à vérifier à la source citée ; ShiftScope ne constitue pas un conseil juridique ni un conseil d&apos;achat.</p>
          <nav className="flex flex-wrap gap-4" aria-label="Informations légales">
            <Link href="/mentions-legales" className="hover:text-zinc-800">Mentions légales</Link>
            <Link href="/confidentialite" className="hover:text-zinc-800">Confidentialité</Link>
            <Link href="/sources-donnees" className="hover:text-zinc-800">Sources des données</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Encadré d'appel à l'essai, adapté au sujet de la page. */
export function TrialCta({ title, text }: { title: string; text: string }) {
  return (
    <aside className="mt-10 rounded-2xl bg-navy-900 p-6 text-white sm:p-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm text-white/75">{text}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/inscription" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold hover:bg-brand-500">Essai gratuit 14 jours</Link>
        <Link href="/#exemples" className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">Voir des exemples</Link>
      </div>
      <p className="mt-3 text-xs text-white/50">Sans carte bancaire · sans engagement</p>
    </aside>
  );
}

/** Courbe d'un indice (SVG accessible, sans script) : axes discrets, une étiquette par année, dernier point marqué. */
export function PriceChart({ points, label }: { points: Array<{ period: string; value: number }>; label: string }) {
  if (points.length < 2) return null;
  const W = 720, H = 240, L = 48, R = 12, T = 12, B = 28;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / span) * (H - T - B);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const fmt = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v >= 1000 ? 0 : 1 });
  const years = points.map((p, i) => ({ i, y: p.period.slice(0, 4), m: p.period.slice(5, 7) })).filter((p) => p.m === "01" || p.i === 0);
  const last = points.at(-1)!;
  return (
    <figure className="mt-6">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label} : évolution de ${points[0].period.slice(0, 7)} à ${last.period.slice(0, 7)}, de ${fmt(points[0].value)} à ${fmt(last.value)}`}>
        {[min, (min + max) / 2, max].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4e4e7" strokeWidth="1" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#71717a">{fmt(v)}</text>
          </g>
        ))}
        {years.map((p) => <text key={p.i} x={x(p.i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#71717a">{p.y}</text>)}
        <path d={path} fill="none" stroke="#2456eb" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(points.length - 1)} cy={y(last.value)} r="4" fill="#2456eb" stroke="#fff" strokeWidth="2" />
      </svg>
    </figure>
  );
}
