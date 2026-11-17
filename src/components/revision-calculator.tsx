"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { computeRevision, parseAmount } from "@/lib/revision";

export type CalculatorSeries = {
  id: string;
  slug: string;
  label: string;
  group: string;
  unit: string | null;
  weekly: boolean;
  points: Array<{ period: string; value: number }>;
};

const MANUAL = "__manuel";
const num = (v: number, d = 2) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const idx = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const periodLabel = (p: string, weekly: boolean) =>
  new Date(`${p.slice(0, 10)}${p.length === 7 ? "-01" : ""}T00:00:00Z`).toLocaleDateString("fr-FR", weekly ? { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" } : { month: "long", year: "numeric", timeZone: "UTC" });

const field = "mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-navy-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";

export function RevisionCalculator({ series, initial }: { series: CalculatorSeries[]; initial?: string }) {
  const start = series.find((s) => s.id === initial) ?? series.find((s) => s.id === "acier") ?? series[0];
  const [sid, setSid] = useState(start?.id ?? MANUAL);
  const s = series.find((x) => x.id === sid) ?? null;
  const pts = s?.points ?? [];
  const [from, setFrom] = useState(() => pts.at(-13)?.period ?? pts[0]?.period ?? "");
  const [to, setTo] = useState(() => pts.at(-1)?.period ?? "");
  const [p0, setP0] = useState("1000");
  const [fixed, setFixed] = useState("15");
  const [i0Manual, setI0Manual] = useState("");
  const [iManual, setIManual] = useState("");

  const choose = (id: string) => {
    setSid(id);
    const next = series.find((x) => x.id === id)?.points ?? [];
    setFrom(next.at(-13)?.period ?? next[0]?.period ?? "");
    setTo(next.at(-1)?.period ?? "");
  };

  const i0 = s ? pts.find((p) => p.period === from)?.value ?? null : parseAmount(i0Manual);
  const i = s ? pts.find((p) => p.period === to)?.value ?? null : parseAmount(iManual);
  const price = parseAmount(p0);
  const fixedPct = parseAmount(fixed);
  const r = useMemo(() => (price != null && fixedPct != null && i0 != null && i != null ? computeRevision(price, fixedPct, i0, i) : null), [price, fixedPct, i0, i]);
  const groups = [...new Set(series.map((x) => x.group))];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <form className="space-y-4 rounded-2xl border border-zinc-200 p-5" onSubmit={(e) => e.preventDefault()} aria-label="Données de la révision">
        <div>
          <label htmlFor="indice" className="text-sm font-medium text-navy-900">Indice de référence</label>
          <select id="indice" value={sid} onChange={(e) => choose(e.target.value)} className={field}>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {series.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </optgroup>
            ))}
            <option value={MANUAL}>Autre indice : je saisis les valeurs</option>
          </select>
          {s && <p className="mt-1 text-xs text-zinc-500">Valeurs officielles reprises de la <Link href={`/prix/${s.slug}`} className="underline">page prix {s.label.toLowerCase()}</Link>.</p>}
        </div>

        {s ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="depart" className="text-sm font-medium text-navy-900">Date de départ (I0)</label>
              <select id="depart" value={from} onChange={(e) => setFrom(e.target.value)} className={field}>
                {pts.map((p) => <option key={p.period} value={p.period}>{periodLabel(p.period, s.weekly)} : {idx(p.value)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="revision" className="text-sm font-medium text-navy-900">Date de révision (I)</label>
              <select id="revision" value={to} onChange={(e) => setTo(e.target.value)} className={field}>
                {pts.map((p) => <option key={p.period} value={p.period}>{periodLabel(p.period, s.weekly)} : {idx(p.value)}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="i0" className="text-sm font-medium text-navy-900">Indice de départ (I0)</label>
              <input id="i0" inputMode="decimal" value={i0Manual} onChange={(e) => setI0Manual(e.target.value)} placeholder="ex. 96,4" className={field} />
            </div>
            <div>
              <label htmlFor="i" className="text-sm font-medium text-navy-900">Indice à la révision (I)</label>
              <input id="i" inputMode="decimal" value={iManual} onChange={(e) => setIManual(e.target.value)} placeholder="ex. 107,9" className={field} />
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p0" className="text-sm font-medium text-navy-900">Prix de départ (P0)</label>
            <input id="p0" inputMode="decimal" value={p0} onChange={(e) => setP0(e.target.value)} className={field} />
            <p className="mt-1 text-xs text-zinc-500">En euros, par tonne, par pièce ou par lot.</p>
          </div>
          <div>
            <label htmlFor="fixe" className="text-sm font-medium text-navy-900">Partie fixe (a), en %</label>
            <input id="fixe" inputMode="decimal" value={fixed} onChange={(e) => setFixed(e.target.value)} className={field} />
            <p className="mt-1 text-xs text-zinc-500">Main-d&apos;œuvre, frais, marge : souvent 10 à 20 %.</p>
          </div>
        </div>
      </form>

      <section aria-live="polite" className="rounded-2xl bg-zinc-50 p-5">
        <h2 className="text-sm font-medium text-zinc-500">Prix révisé</h2>
        {r ? (
          <>
            <p className="mt-1 text-4xl font-semibold tabular-nums text-navy-900">{num(r.price)} €</p>
            <p className={`mt-1 font-medium ${r.pricePct > 0 ? "text-risk-700" : r.pricePct < 0 ? "text-positive-700" : "text-zinc-600"}`}>
              {r.pricePct > 0 ? "+" : ""}{num(r.pricePct, 1)} % par rapport au prix de départ
            </p>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-zinc-600">Variation de l&apos;indice</dt><dd className="tabular-nums text-navy-900">{r.indexPct > 0 ? "+" : ""}{num(r.indexPct, 1)} %</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-zinc-600">Sans partie fixe, le prix serait de</dt><dd className="tabular-nums text-navy-900">{num(r.fullyIndexed)} €</dd></div>
            </dl>
            <p className="mt-5 rounded-lg bg-white px-3 py-2 font-mono text-xs text-zinc-700">
              P = {num(price!)} × ({idx(fixedPct! / 100)} + {idx(1 - fixedPct! / 100)} × {idx(i!)} / {idx(i0!)}) = {num(r.price)}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-600">Renseignez un prix de départ, une partie fixe entre 0 et 100 % et deux valeurs d&apos;indice pour voir le prix révisé.</p>
        )}
        <p className="mt-5 text-xs text-zinc-500">
          L&apos;article L112-1 du code monétaire et financier interdit de mesurer la variation de l&apos;indice sur une période plus longue que l&apos;intervalle
          entre deux révisions : pour une révision annuelle, comparez deux valeurs distantes d&apos;un an au plus.
        </p>
      </section>
    </div>
  );
}
