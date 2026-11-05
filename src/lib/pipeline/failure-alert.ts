import type { Email } from "@/lib/email";

/** E-mail d'échec d'une tâche planifiée (fonction pure, testée). */
export function failureEmail(p: { to: string; tasks: string[]; url: string | null }): Email {
  const list = p.tasks.length ? p.tasks.join(", ") : "tâche inconnue";
  const text = [
    `Tâches planifiées en échec : ${list}.`,
    "",
    "Les données concernées ne sont peut-être pas à jour. Les autres tâches du passage ont continué.",
    ...(p.url ? ["", `Détail : ${p.url}`] : []),
  ].join("\n");
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const html = `<p>Tâches planifiées en échec : <strong>${esc(list)}</strong>.</p><p>Les données concernées ne sont peut-être pas à jour. Les autres tâches du passage ont continué.</p>${p.url ? `<p><a href="${esc(p.url)}">Voir le détail</a></p>` : ""}`;
  return { to: p.to, subject: `[ShiftScope] Tâche en échec : ${list}`.slice(0, 160), text, html };
}

/** Noms de tâches reçus du planificateur : lettres seulement, une dizaine au plus. */
export const cleanTasks = (v: unknown) => String(v ?? "").split(/\s+/).filter((t) => /^[a-z]{1,30}$/.test(t)).slice(0, 12);
/** Seul un lien vers une exécution du dépôt est repris dans l'e-mail. */
export const cleanRunUrl = (v: unknown) => (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/.test(String(v ?? "")) ? String(v) : null);
