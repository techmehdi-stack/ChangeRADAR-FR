import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sourceAllowed } from "@/lib/sources/registry";
import { BODACC_URL, natureOf, procedureArticles, procedureLabel, sirenOf, type BodaccProcedure } from "./procedures";

const RECHERCHE_URL = "https://recherche-entreprises.api.gouv.fr/search";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Annonces de procédures collectives publiées depuis `since` (par pages de 100, au plus `max`). */
async function fetchProcedures(since: string, max: number): Promise<BodaccProcedure[]> {
  const out: BodaccProcedure[] = [];
  for (let offset = 0; offset < max; offset += 100) {
    const params = new URLSearchParams({
      where: `familleavis="collective" and dateparution>=date'${since}'`,
      select: "id,dateparution,registre,commercant,ville,numerodepartement,jugement,url_complete",
      order_by: "dateparution desc", limit: "100", offset: String(offset),
    });
    const res = await fetch(`${BODACC_URL}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
    if (!res.ok) throw new Error(`BODACC : HTTP ${res.status}`);
    const json = (await res.json()) as { results?: BodaccProcedure[] };
    out.push(...(json.results ?? []));
    if ((json.results?.length ?? 0) < 100) break;
  }
  return out;
}

/**
 * Tâche « procedures » : jugements des `days` derniers jours retenus (ouvertures, liquidations, plans de cession),
 * code NAF de chaque entreprise (cache company_naf, annuaire public interrogé au plus `maxLookups` fois, 7 requêtes
 * par seconde au plus), puis enregistrement dans l'actualité du secteur correspondant. Les SIREN non encore consultés
 * le seront au passage suivant (le cache se remplit de jour en jour).
 */
export async function collectSectorProcedures(db: SupabaseClient, days = 7, maxLookups = 450, budgetMs = 200_000) {
  if (!sourceAllowed("bodacc").allowed) return { skipped: "BODACC non autorisé" };
  const started = Date.now();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const records = (await fetchProcedures(since, 10_000)).filter((r) => procedureLabel(natureOf(r)) && sirenOf(r));
  const sirens = [...new Set(records.map(sirenOf).filter((s): s is string => !!s))];

  const naf = new Map<string, string | null>();
  for (let i = 0; i < sirens.length; i += 500) {
    const { data } = await db.from("company_naf").select("siren, naf").in("siren", sirens.slice(i, i + 500));
    for (const r of data ?? []) naf.set(r.siren as string, (r.naf as string | null) ?? null);
  }
  let lookups = 0;
  let stopped: string | null = null;
  for (const siren of sirens) {
    if (naf.has(siren)) continue;
    if (lookups >= maxLookups || Date.now() - started > budgetMs) break;
    const res = await fetch(`${RECHERCHE_URL}?q=${siren}&per_page=1`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    lookups += 1;
    if (res.status === 429) { stopped = "annuaire : limite de débit atteinte, suite au prochain passage"; break; }
    if (!res.ok) continue;
    const hit = ((await res.json()) as { results?: Array<{ siren: string; nom_complet?: string; activite_principale?: string | null }> }).results?.find((c) => c.siren === siren);
    naf.set(siren, hit?.activite_principale ?? null);
    await db.from("company_naf").upsert({ siren, naf: hit?.activite_principale ?? null, name: hit?.nom_complet ?? null, fetched_at: new Date().toISOString() });
    await sleep(150);
  }

  const articles = procedureArticles(records, naf);
  if (articles.length) {
    const { error } = await db.from("press_articles").upsert(articles, { onConflict: "material_id,url", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return { notices: records.length, companies: sirens.length, known: [...naf.keys()].length, lookups, saved: articles.length, remaining: sirens.filter((s) => !naf.has(s)).length, ...(stopped ? { stopped } : {}) };
}
