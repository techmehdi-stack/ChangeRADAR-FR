import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAutoProfile, type AutoProfile } from "@/lib/company/auto-profile";
import { evaluateObligations, type ObligationResult } from "@/lib/obligations/catalog";
import { matchMaterials, type MaterialView } from "@/lib/prices/store";
import { SOURCE_LABEL, loadAllMaterials } from "@/lib/public-pages";
import { showsMaterials } from "@/lib/sector-profile";
import { analyzeEvent } from "@/lib/scoring/engine";
import { toEventInput } from "@/lib/scoring/store";
import { reportContext, pickConcerned, type ConcernedText } from "@/lib/free-report-core";

/**
 * Rapport gratuit par SIREN (17/11/2026) : ce que ShiftScope remonterait pour une entreprise, sans compte.
 * Tout vient de données publiques : fiche Sirene et Géorisques (profil), textes officiels des 30 derniers jours passés
 * dans le même moteur de rapprochement que l'application, prix officiels des matières du secteur, obligations selon
 * l'effectif. Rien n'est enregistré : le rapport est recalculé à chaque visite.
 */
export const REPORT_DAYS = 30;

export type FreeReport = {
  profile: AutoProfile;
  scanned: number;
  concerned: ConcernedText[];
  materials: MaterialView[];
  obligations: ObligationResult[];
};

type Row = Parameters<typeof toEventInput>[0] & { source_url: string };

async function recentOfficialTexts(days: number): Promise<Row[]> {
  const db = createAdminClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const rows: Row[] = [];
  for (let from = 0; from < 10_000; from += 1000) {
    const { data, error } = await db.from("external_events")
      .select("id, title, summary, description, category, sectors, countries, severity, confidence, published_at, effective_at, metadata, source_id, themes, source_url")
      .gte("published_at", since).in("source_id", Object.keys(SOURCE_LABEL))
      .order("published_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export async function buildFreeReport(siren: string): Promise<FreeReport> {
  const profile = await fetchAutoProfile(siren);
  const ctx = reportContext(profile);
  const [rows, materials] = await Promise.all([
    recentOfficialTexts(REPORT_DAYS),
    // Prix lus dans le cache des pages /prix (gardé 6 h), filtrés sur les matières du secteur.
    showsMaterials(profile.industry)
      ? loadAllMaterials().then((all) => { const ids = new Set(matchMaterials([], profile.industry).map((m) => m.material.id)); return all.filter((v) => ids.has(v.material.id)); })
      : Promise.resolve([]),
  ]);
  const now = new Date();
  const analysed = rows.map((r) => ({ row: r, analysis: analyzeEvent(toEventInput(r), ctx, now) }));
  const concerned = pickConcerned(analysed.map(({ row, analysis }) => ({
    id: row.id, title: row.title, published_at: row.published_at, source_id: row.source_id, source_url: row.source_url, analysis,
  })), profile.industry);
  const obligations = evaluateObligations({
    employeeCount: profile.employee_count, industry: profile.industry, icpe: profile.icpe,
    icpeSites: profile.icpe_sites, egapro: profile.egapro, bilanGes: profile.bilan_ges,
  }).filter((o) => o.status !== "non_concerne");
  return {
    profile,
    scanned: rows.length,
    concerned,
    // Les plus fortes variations sur 3 mois d'abord : ce sont elles qui pèsent sur les achats.
    materials: materials.filter((m) => m.series?.lastValue != null)
      .sort((a, b) => Math.abs(b.variation.pct3 ?? 0) - Math.abs(a.variation.pct3 ?? 0)).slice(0, 6),
    obligations,
  };
}
