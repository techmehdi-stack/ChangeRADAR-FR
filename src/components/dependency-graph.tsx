import Link from "next/link";
import type { Confidence, MapLink, MapNode, NodeType } from "@/lib/impact/types";

const COLUMNS: Array<{ type: NodeType; label: string }> = [
  { type: "fournisseur", label: "Fournisseurs" },
  { type: "famille", label: "Familles d'achats" },
  { type: "produit", label: "Produits" },
  { type: "processus", label: "Processus" },
  { type: "site", label: "Sites" },
  { type: "flux", label: "Flux logistiques" },
];

const COL_W = 166;
const BOX_W = 148;
const BOX_H = 30;
const GAP = 10;
const TOP = 34;
const MAX_PER_COL = 14;

const FILL: Record<Confidence | "none", string> = {
  forte: "fill-red-50 stroke-red-500",
  moyenne: "fill-amber-50 stroke-amber-500",
  a_verifier: "fill-sky-50 stroke-sky-500",
  none: "fill-white stroke-zinc-300",
};

function short(s: string, n = 21) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/**
 * Vue en colonnes de la cartographie (rendu serveur, sans JavaScript). Avec `highlight`, les
 * éléments concernés par un changement sont colorés et seuls leurs liens sont accentués.
 */
export function DependencyGraph({ nodes, links, highlight, linkNodes = true }: {
  nodes: MapNode[]; links: MapLink[]; highlight?: Map<string, Confidence>; linkNodes?: boolean;
}) {
  const visibleIds = new Set<string>();
  const hidden: Record<string, number> = {};
  const pos = new Map<string, { x: number; y: number }>();
  let maxRows = 0;

  COLUMNS.forEach((col, ci) => {
    let list = nodes.filter((n) => n.type === col.type);
    // En mode « impact », les éléments concernés passent en premier.
    if (highlight) list = [...list.filter((n) => highlight.has(n.id)), ...list.filter((n) => !highlight.has(n.id))];
    list.slice(0, MAX_PER_COL).forEach((n, ri) => {
      visibleIds.add(n.id);
      pos.set(n.id, { x: ci * COL_W + 10, y: TOP + ri * (BOX_H + GAP) });
    });
    hidden[col.type] = Math.max(0, list.length - MAX_PER_COL);
    maxRows = Math.max(maxRows, Math.min(list.length, MAX_PER_COL) + (hidden[col.type] ? 1 : 0));
  });

  const height = TOP + Math.max(maxRows, 1) * (BOX_H + GAP) + 10;
  const width = COLUMNS.length * COL_W;
  const edges = links.filter((l) => visibleIds.has(l.from_node) && visibleIds.has(l.to_node));

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="min-w-[860px]" role="img" aria-label="Cartographie des dépendances : fournisseurs, familles d'achats, produits, processus, sites et flux">
        {COLUMNS.map((c, ci) => (
          <text key={c.type} x={ci * COL_W + 10} y={18} className="fill-zinc-500 text-[11px] font-semibold uppercase tracking-wide">{c.label}</text>
        ))}
        {edges.map((l, i) => {
          const a = pos.get(l.from_node)!;
          const b = pos.get(l.to_node)!;
          const [p, q] = a.x <= b.x ? [a, b] : [b, a];
          const x1 = p.x + BOX_W, y1 = p.y + BOX_H / 2, x2 = q.x, y2 = q.y + BOX_H / 2;
          const mid = (x1 + x2) / 2;
          const hot = highlight && highlight.has(l.from_node) && highlight.has(l.to_node);
          return (
            <path
              key={i}
              d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
              className={hot ? "stroke-red-400" : highlight ? "stroke-zinc-200" : "stroke-zinc-300"}
              strokeWidth={hot ? 2 : 1}
              fill="none"
            >
              <title>{l.relation}</title>
            </path>
          );
        })}
        {nodes.filter((n) => visibleIds.has(n.id)).map((n) => {
          const p = pos.get(n.id)!;
          const level = highlight?.get(n.id);
          const box = (
            <g>
              <rect x={p.x} y={p.y} width={BOX_W} height={BOX_H} rx={6} className={FILL[level ?? "none"]} strokeWidth={level ? 1.5 : 1} />
              <text x={p.x + 10} y={p.y + 19} className={`text-[12px] ${level ? "fill-zinc-900 font-medium" : highlight ? "fill-zinc-400" : "fill-zinc-800"}`}>{short(n.name)}</text>
              <title>{n.name}</title>
            </g>
          );
          return linkNodes ? <Link key={n.id} href={`/cartographie/${n.id}`}>{box}</Link> : <g key={n.id}>{box}</g>;
        })}
        {COLUMNS.map((c, ci) =>
          hidden[c.type] ? (
            <text key={`more-${c.type}`} x={ci * COL_W + 14} y={TOP + MAX_PER_COL * (BOX_H + GAP) + 18} className="fill-zinc-500 text-[11px]">
              + {hidden[c.type]} autre(s)
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}
