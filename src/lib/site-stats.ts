import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { MATERIALS } from "@/lib/prices/catalog";
import { SOURCES } from "@/lib/sources/registry";

/**
 * Chiffres du bandeau de la page d'accueil : comptés dans la base au moment du calcul, jamais estimés ni arrondis à la
 * hausse. Un compteur illisible (base indisponible) ou nul est retiré plutôt qu'affiché faux.
 */
export type SiteStat = { value: number; label: string; href?: string };

/** Sources officielles françaises et européennes (hors États-Unis), comme sur les pages publiques de veille. */
export const OFFICIAL_TEXT_SOURCES = ["legifrance", "kali", "eurlex", "bofip"] as const;
export const STATS_WINDOW_DAYS = 30;

/** Assemble les chiffres affichés (fonction pure, testée) : un compteur absent ou nul est retiré. */
export function buildStats(c: { texts: number | null; press: number | null; materials: number; sources: number }): SiteStat[] {
  const out: SiteStat[] = [];
  if (c.texts) out.push({ value: c.texts, label: `textes officiels publiés ces ${STATS_WINDOW_DAYS} derniers jours, lus et classés`, href: "/veille-reglementaire" });
  if (c.press) out.push({ value: c.press, label: `articles de presse et communiqués triés en ${STATS_WINDOW_DAYS} jours` });
  if (c.materials) out.push({ value: c.materials, label: "matières premières suivies avec les indices officiels", href: "/prix" });
  if (c.sources) out.push({ value: c.sources, label: "sources de données publiques, licence vérifiée et citée", href: "/sources-donnees" });
  return out;
}

async function computeSiteStats(now = new Date()): Promise<{ stats: SiteStat[]; at: string }> {
  const since = new Date(now.getTime() - STATS_WINDOW_DAYS * 86_400_000);
  const head = { count: "exact" as const, head: true };
  let texts: number | null = null;
  let press: number | null = null;
  try {
    const db = createAdminClient();
    const [t, p] = await Promise.all([
      db.from("external_events").select("id", head).in("source_id", [...OFFICIAL_TEXT_SOURCES]).gte("published_at", since.toISOString().slice(0, 10)),
      db.from("press_articles").select("id", head).gte("seen_at", since.toISOString()),
    ]);
    texts = t.error ? null : t.count;
    press = p.error ? null : p.count;
  } catch (e) {
    console.error("[chiffres] lecture impossible :", (e as Error).message);
  }
  return { stats: buildStats({ texts, press, materials: MATERIALS.length, sources: SOURCES.filter((x) => x.commercialUse === "autorise").length }), at: now.toISOString() };
}

/** Chiffres mis en cache 6 heures : deux comptages au plus par période, quel que soit le nombre de visites. */
export const loadSiteStats = unstable_cache(() => computeSiteStats(), ["chiffres-accueil"], { revalidate: 21_600 });
