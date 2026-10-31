import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * « À traiter maintenant » (lot G) : les textes rapprochés de l'entreprise, du plus critique au moins critique,
 * chacun résumé en trois lignes — ce qui change, pourquoi vous êtes concerné, quoi faire et avant quand.
 * Partagé par le tableau de bord et le résumé hebdomadaire.
 */
export type PriorityItem = {
  analysisId: string;
  eventId: string;
  title: string;
  score: number;
  level: "critique" | "eleve" | "modere";
  matchLevel: string;
  why: string | null;
  todo: string | null;
  effectiveAt: string | null;
  publishedAt: string | null;
  confirmed: boolean;
};
export type Priorities = { now: PriorityItem[]; watch: PriorityItem[] };

type Row = {
  id: string; event_id: string; score: number | null; level: string | null; match_level: string; status: string;
  external_events: { title: string; published_at: string | null; effective_at: string | null } | null;
  impact_entities: Array<{ entity_id?: string; match_method?: string; justification: string; match_confidence: string }> | null;
  recommendations: Array<{ title: string; priority: string }> | null;
};

const RANK: Record<string, number> = { exacte: 3, forte: 2, potentielle: 1, non_etablie: 0 };
const PRIO: Record<string, number> = { critique: 3, haute: 2, moyenne: 1, basse: 0 };
const GENERIC = "Lire le texte officiel et qualifier l'analyse";
/**
 * Rapprochements par défaut du profil (« vous employez des salariés », « texte fiscal pour les entreprises »…) :
 * vrais mais trop larges pour l'écran du dirigeant (constaté : fonds européen pour des licenciements en Finlande).
 * Ils restent visibles dans le Radar.
 */
const BROAD = new Set(["travail_rh:employeur", "fiscalite:entreprise", "transport:activite", "environnement_qhse:secteur", "juridique:entreprise"]);

/** Répartition (fonction pure, testée) : « à traiter » = élevé ou critique ET rapprochement exact ou fort. */
export function buildPriorities(rows: Row[], limitNow = 8, limitWatch = 6): Priorities {
  const items: PriorityItem[] = [];
  for (const r of rows) {
    if (r.score == null || !r.external_events || r.status === "ecartee" || r.match_level === "non_etablie") continue;
    if (r.level !== "critique" && r.level !== "eleve" && r.level !== "modere") continue;
    const best = [...(r.impact_entities ?? [])].sort((a, b) => RANK[b.match_confidence] - RANK[a.match_confidence])[0];
    // Le seul indice « site en France + secteur visé » est tout aussi large (constaté : diplôme d'expertise automobile).
    if (best && (r.impact_entities ?? []).every((m) => (m.entity_id && BROAD.has(m.entity_id)) || m.match_method === "zone + secteur")) continue;
    const todo = [...(r.recommendations ?? [])].filter((x) => x.title !== GENERIC).sort((a, b) => PRIO[b.priority] - PRIO[a.priority])[0];
    items.push({
      analysisId: r.id, eventId: r.event_id, title: r.external_events.title, score: r.score, level: r.level, matchLevel: r.match_level,
      why: best?.justification ?? null, todo: todo?.title ?? null,
      effectiveAt: r.external_events.effective_at, publishedAt: r.external_events.published_at, confirmed: r.status === "confirmee",
    });
  }
  items.sort((a, b) => b.score - a.score || RANK[b.matchLevel] - RANK[a.matchLevel]);
  const urgent = (i: PriorityItem) => (i.level === "critique" || i.level === "eleve") && (i.matchLevel === "exacte" || i.matchLevel === "forte");
  return { now: items.filter(urgent).slice(0, limitNow), watch: items.filter((i) => !urgent(i)).slice(0, limitWatch) };
}

const SELECT = "id, event_id, score, level, match_level, status, external_events!inner(title, published_at, effective_at), impact_entities(entity_id, match_method, justification, match_confidence), recommendations(title, priority)";

/**
 * Lecture des analyses : client utilisateur (RLS) pour le tableau de bord, client service + organisation pour le résumé.
 * `since` limite aux textes publiés depuis cette date (résumé hebdomadaire).
 */
export async function loadPriorities(db: SupabaseClient, opts: { orgId?: string; since?: string } = {}): Promise<Priorities> {
  let q = db.from("impact_analyses").select(SELECT)
    .in("level", ["critique", "eleve", "modere"]).neq("match_level", "non_etablie").neq("status", "ecartee").not("score", "is", null);
  if (opts.orgId) q = q.eq("organization_id", opts.orgId);
  if (opts.since) q = q.gte("external_events.published_at", opts.since);
  const { data, error } = await q.order("score", { ascending: false }).limit(60);
  if (error) throw new Error(error.message);
  return buildPriorities((data ?? []) as unknown as Row[]);
}

/** « avant le 15 nov. » si l'entrée en vigueur est à venir, « en vigueur depuis le … » sinon. */
export function deadlineLabel(effectiveAt: string | null, now = new Date()): string | null {
  if (!effectiveAt) return null;
  const d = new Date(`${effectiveAt}T00:00:00Z`);
  const txt = d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: d.getUTCFullYear() !== now.getUTCFullYear() ? "numeric" : undefined, timeZone: "UTC" });
  return d.getTime() >= now.getTime() - 86_400_000 ? `Entrée en vigueur le ${txt}` : `En vigueur depuis le ${txt}`;
}
