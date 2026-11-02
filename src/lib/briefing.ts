import type { SupabaseClient } from "@supabase/supabase-js";
import type { Priorities } from "@/lib/priorities";
import { ALERT_PCT, loadMaterialViews, matchMaterials, purchaseTermsOf } from "@/lib/prices/store";

/**
 * « Mon briefing » : les points importants de tous les modules réunis en une liste (réglementation, fournisseurs,
 * concurrents et clients, prix des matières), pour que le client n'ait pas à faire le tour des pages.
 */
export type BriefingKind = "reglementation" | "fournisseur" | "entreprise" | "matiere";
export type BriefingItem = { kind: BriefingKind; title: string; detail: string | null; href: string; score: number; date: string | null };

export const BRIEFING_KIND: Record<BriefingKind, { label: string; color: "blue" | "amber" | "gray" | "green" }> = {
  reglementation: { label: "Réglementation", color: "blue" },
  fournisseur: { label: "Fournisseur", color: "amber" },
  entreprise: { label: "Concurrent ou client", color: "gray" },
  matiere: { label: "Prix d'une matière", color: "green" },
};

/** Score d'un signal d'entreprise suivie sans importance calculée, d'après sa gravité. */
export const SEVERITY_SCORE: Record<string, number> = { critique: 80, important: 60, info: 30 };
/** Score d'une variation de prix sur 3 mois : 10 % (seuil d'alerte) vaut 60, 30 % et plus vaut 100. */
export const priceScore = (pct: number) => Math.min(100, Math.round(40 + Math.abs(pct) * 2));

/**
 * Sélection du briefing (fonction pure, testée) : les plus importants d'abord, au plus `perKind` par module pour qu'un
 * seul module ne masque pas les autres (2 pour la réglementation, détaillée juste en dessous sur le tableau de bord),
 * à partir d'un score minimal ; les plus récents départagent.
 */
export function selectBriefing(items: BriefingItem[], max = 6, perKind = 3, minScore = 50, caps: Partial<Record<BriefingKind, number>> = { reglementation: 2 }): BriefingItem[] {
  const sorted = items.filter((i) => i.score >= minScore).sort((a, b) => b.score - a.score || (b.date ?? "").localeCompare(a.date ?? ""));
  const count: Partial<Record<BriefingKind, number>> = {};
  const out: BriefingItem[] = [];
  for (const i of sorted) {
    if ((count[i.kind] ?? 0) >= (caps[i.kind] ?? perKind)) continue;
    count[i.kind] = (count[i.kind] ?? 0) + 1;
    out.push(i);
    if (out.length >= max) break;
  }
  return out;
}

const monthOf = (period: string) => new Date(`${period.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;

export async function loadBriefing(db: SupabaseClient, priorities: Priorities, days = 7): Promise<{ items: BriefingItem[]; considered: number }> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const since14 = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  const [news, signals, org, terms] = await Promise.all([
    db.from("supplier_news").select("supplier_id, importance, created_at, suppliers(name), news_articles(title, published_at)").neq("user_status", "ecarte").gte("created_at", since).order("importance", { ascending: false }).limit(20),
    db.from("company_signals").select("title, severity, importance, event_date, watched_companies(name, role)").gte("event_date", since14).order("event_date", { ascending: false }).limit(50),
    db.from("organizations").select("industry").single(),
    purchaseTermsOf(db),
  ]);
  const materials = await loadMaterialViews(db, matchMaterials(terms, org.data?.industry ?? null));

  const items: BriefingItem[] = [
    ...priorities.now.map((p) => ({ kind: "reglementation" as const, title: p.title, detail: p.why || null, href: `/radar/${p.eventId}`, score: p.score, date: p.publishedAt ?? p.effectiveAt })),
    ...(news.data ?? []).map((n) => {
      const s = n.suppliers as unknown as { name: string } | null;
      const a = n.news_articles as unknown as { title: string; published_at: string | null } | null;
      return { kind: "fournisseur" as const, title: a?.title ?? "Actualité", detail: s?.name ?? null, href: `/fournisseurs/veille/${n.supplier_id}`, score: n.importance ?? 0, date: a?.published_at ?? n.created_at };
    }),
    ...(signals.data ?? []).map((g) => {
      const c = g.watched_companies as unknown as { name: string; role: string } | null;
      return { kind: "entreprise" as const, title: g.title, detail: c ? `${c.name} (${c.role})` : null, href: "/concurrents", score: g.importance ?? SEVERITY_SCORE[g.severity] ?? 0, date: g.event_date };
    }),
    ...materials
      .filter((m) => m.variation.pct3 != null && Math.abs(m.variation.pct3) >= ALERT_PCT && !m.series?.stopped)
      .map((m) => ({
        kind: "matiere" as const,
        title: `${m.material.label} : ${pct(m.variation.pct3!)} en 3 mois`,
        // Relevé mensuel : le mois figure dans le détail, la date du jour n'aurait pas de sens.
        detail: [m.series?.lastPeriod && `relevé de ${monthOf(m.series.lastPeriod)}`, m.variation.pct12 != null && `${pct(m.variation.pct12)} sur un an`, m.reason].filter(Boolean).join(" · "),
        href: "/matieres",
        score: priceScore(m.variation.pct3!),
        date: null,
      })),
  ];
  return { items: selectBriefing(items), considered: items.length };
}
