"use client";

import { usePathname } from "next/navigation";
import { ago, freshnessFor, isStale, type TaskRun } from "@/lib/freshness";

/** « Textes officiels · dernière mise à jour il y a 3 h », en haut à droite des pages de veille. */
export function Freshness({ runs }: { runs: TaskRun[] }) {
  const path = usePathname();
  const f = freshnessFor(path, runs);
  if (!f) return null;
  const when = new Date(f.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
  const stale = isStale(f.at);
  return (
    <p className={`-mt-4 mb-4 flex justify-end text-xs print:hidden ${stale ? "text-vigilance-700" : "text-ink-muted"}`} title={`Dernière mise à jour : ${when}`}>
      <span className="inline-flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${stale ? "bg-vigilance-500" : "bg-positive-500"}`} aria-hidden="true" />
        {f.label} · dernière mise à jour {ago(f.at)}{stale ? " (en retard)" : ""}
      </span>
    </p>
  );
}
