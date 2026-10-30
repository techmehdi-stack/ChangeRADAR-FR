/**
 * Graphiques légers en SVG rendu serveur (aucun JavaScript) : une seule série par graphique,
 * infobulle native au survol (<title>), tableau équivalent pour les lecteurs d'écran.
 */

export type WeekPoint = { label: string; start: string; value: number };

/** Barres hebdomadaires : une série, couleur de la marque, axe discret. */
export function WeeklyBars({ data, title }: { data: WeekPoint[]; title: string }) {
  const W = 520, H = 180, padL = 28, padB = 26, padT = 12;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = (W - padL) / data.length;
  const barW = Math.min(34, step - 10);
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title} : ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="stroke-zinc-100" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" className="fill-zinc-400 text-[10px]">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * step + (step - barW) / 2;
          const h = Math.max(0, y(0) - y(d.value));
          return (
            <g key={d.start} className="group">
              {/* Zone de survol plus large que la barre */}
              <rect x={padL + i * step} y={padT} width={step} height={H - padT - padB} fill="transparent" />
              {d.value > 0 && <rect x={x} y={y(d.value)} width={barW} height={h} rx={4} className="fill-brand-600 transition-colors group-hover:fill-navy-900" />}
              {d.value > 0 && <text x={x + barW / 2} y={y(d.value) - 4} textAnchor="middle" className="fill-zinc-600 text-[10px] opacity-0 group-hover:opacity-100">{d.value}</text>}
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="fill-zinc-500 text-[10px]">{d.label}</text>
              <title>{`Semaine du ${d.label} : ${d.value} alerte${d.value > 1 ? "s" : ""}`}</title>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead><tr><th>Semaine du</th><th>Alertes</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.start}><td>{d.label}</td><td>{d.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Répartition par statut : barres horizontales étiquetées (couleur de statut + libellé, jamais la couleur seule). */
export function StatusBars({ rows }: { rows: Array<{ label: string; value: number; tone: "red" | "amber" | "green" }> }) {
  const total = Math.max(1, rows.reduce((s, r) => s + r.value, 0));
  const fill = { red: "bg-risk-500", amber: "bg-vigilance-500", green: "bg-positive-500" };
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-zinc-700"><span className={`h-2.5 w-2.5 rounded-full ${fill[r.tone]}`} aria-hidden="true" />{r.label}</span>
            <span className="font-semibold text-zinc-900">{r.value}</span>
          </div>
          <div className="h-2 rounded-full bg-zinc-100" aria-hidden="true">
            <div className={`h-2 rounded-full ${fill[r.tone]}`} style={{ width: `${(r.value / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export type StackSeries = { key: string; label: string; fill: string; swatch: string };

/**
 * Barres empilées (une barre par période, un segment par niveau). Légende toujours affichée,
 * espace de 2 px entre segments, infobulle par barre, tableau équivalent pour les lecteurs d'écran.
 */
export function StackedBars({ data, series, title, unit }: { data: Array<{ label: string; start: string } & Record<string, number | string>>; series: StackSeries[]; title: string; unit: string }) {
  const W = 560, H = 200, padL = 30, padB = 26, padT = 14, gap = 2;
  const total = (d: Record<string, number | string>) => series.reduce((s, x) => s + Number(d[x.key] ?? 0), 0);
  const max = Math.max(1, ...data.map(total));
  const step = (W - padL) / data.length;
  const barW = Math.min(38, step - 12);
  const scale = (v: number) => ((H - padT - padB) * v) / max;
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];

  return (
    <figure>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600" aria-hidden="true">
        {series.map((s) => <li key={s.key} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${s.swatch}`} />{s.label}</li>)}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={H - padB - scale(t)} y2={H - padB - scale(t)} className="stroke-zinc-100" />
            <text x={padL - 8} y={H - padB - scale(t) + 4} textAnchor="end" className="fill-zinc-400 text-[10px]">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * step + (step - barW) / 2;
          let y = H - padB;
          const segs = series.map((s) => {
            const v = Number(d[s.key] ?? 0);
            if (!v) return null;
            const h = scale(v);
            y -= h;
            return <rect key={s.key} x={x} y={y + gap / 2} width={barW} height={Math.max(1, h - gap)} rx={2} className={s.fill} />;
          });
          const t = total(d);
          return (
            <g key={d.start} className="group">
              <rect x={padL + i * step} y={padT} width={step} height={H - padT - padB} fill="transparent" className="group-hover:fill-zinc-50" />
              {segs}
              {t > 0 && <text x={x + barW / 2} y={H - padB - scale(t) - 4} textAnchor="middle" className="fill-zinc-600 text-[10px]">{t}</text>}
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="fill-zinc-500 text-[10px]">{d.label}</text>
              <title>{`${d.label} : ${t} ${unit}${series.map((s) => `\n${s.label} : ${d[s.key] ?? 0}`).join("")}`}</title>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead><tr><th>Période</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}<th>Total</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.start}><td>{d.label}</td>{series.map((s) => <td key={s.key}>{d[s.key] ?? 0}</td>)}<td>{total(d)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Regroupe des dates ISO par semaine (lundi), sur les `weeks` dernières semaines. */
export function weeklyCounts(dates: string[], weeks = 8, now = new Date()): WeekPoint[] {
  const monday = (d: Date) => {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
    return x;
  };
  const current = monday(now);
  const points: WeekPoint[] = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(current);
    start.setUTCDate(start.getUTCDate() - 7 * (weeks - 1 - i));
    return { start: start.toISOString().slice(0, 10), label: start.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }), value: 0 };
  });
  for (const iso of dates) {
    const key = monday(new Date(iso)).toISOString().slice(0, 10);
    const p = points.find((x) => x.start === key);
    if (p) p.value += 1;
  }
  return points;
}
