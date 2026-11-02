/**
 * Date de fraîcheur affichée en haut des pages : de quelle tâche planifiée dépend chaque page, et depuis quand ses
 * données ont été mises à jour (fonctions pures, testées).
 */
export type TaskRun = { task: string; finished_at: string; ok: boolean };

/** Page → tâches qui l'alimentent (préfixe le plus précis d'abord). */
const PAGE_TASKS: Array<[string, string[], string]> = [
  ["/fournisseurs/veille", ["veille"], "Actualité des fournisseurs"],
  ["/fournisseurs", ["fournisseurs"], "Registres des fournisseurs (Sirene, BODACC)"],
  ["/concurrents", ["fournisseurs", "veille"], "Registres et actualité"],
  ["/matieres", ["radar"], "Prix des matières"],
  ["/presse", ["presse"], "Presse"],
  ["/alertes", ["sources"], "Pages suivies"],
  ["/sources", ["sources"], "Pages suivies"],
  ["/radar", ["radar"], "Textes officiels"],
  ["/obligations", ["radar"], "Textes officiels"],
  ["/tableau-de-bord", ["radar", "veille"], "Veille"],
];

/**
 * Fraîcheur d'une page : la plus ancienne des dernières exécutions réussies des tâches qui l'alimentent (une page est
 * aussi à jour que sa source la moins récente). `null` si la page ne dépend d'aucune tâche ou si rien n'a encore tourné.
 */
export function freshnessFor(path: string, runs: TaskRun[]): { label: string; at: string } | null {
  const entry = PAGE_TASKS.find(([prefix]) => path === prefix || path.startsWith(prefix + "/"));
  if (!entry) return null;
  const dates = entry[1].map((t) => runs.find((r) => r.task === t && r.ok)?.finished_at).filter((d): d is string => !!d);
  if (dates.length < entry[1].length) return null;
  return { label: entry[2], at: dates.sort()[0] };
}

/** « à l'instant », « il y a 25 min », « il y a 3 h », « il y a 2 jours ». */
export function ago(iso: string, now = new Date()): string {
  const min = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 2) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} jours`;
}

/** Une donnée qui n'a pas été mise à jour depuis plus de 36 heures est signalée (tâches quotidiennes). */
export const isStale = (iso: string, now = new Date()) => now.getTime() - new Date(iso).getTime() > 36 * 3_600_000;
